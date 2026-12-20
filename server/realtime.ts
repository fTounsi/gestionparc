import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { AlertNotification, Driver, DriverAward, GeofenceZone, Tracker, User, Vehicle } from '../src/types/fleet';
import { verifyAuthToken } from './auth';
import { fleetDb, sanitizeUser } from './db';
import { createRedisConnection, REALTIME_CHANNEL, WS_TICKET_PREFIX } from './redis';

interface AuthenticatedClient {
  ws: WebSocket;
  user: User;
}

export type RealtimeEvent =
  | { type: 'fleet:snapshot'; payload: { vehicles: Vehicle[]; alerts: AlertNotification[]; drivers: Driver[]; driverAwards: DriverAward[] } }
  | { type: 'vehicle:updated'; payload: Vehicle }
  | { type: 'vehicle:deleted'; payload: { vehicleId: string } }
  | { type: 'tracker:synced'; payload: { trackers: Tracker[]; vehicles: Vehicle[] } }
  | { type: 'driver:updated'; payload: { drivers: Driver[]; vehicles?: Vehicle[] } }
  | { type: 'geofence:synced'; payload: { geofences: GeofenceZone[] } }
  | { type: 'alert:created'; payload: AlertNotification }
  | { type: 'alert:updated'; payload: AlertNotification }
  | { type: 'award:updated'; payload: { driverAwards: DriverAward[] } };

const WS_TICKET_TTL_SECONDS = 30;

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<AuthenticatedClient>();
  private pub = createRedisConnection('realtime-pub');
  private sub = createRedisConnection('realtime-sub');
  private ticketRedis = createRedisConnection('ws-tickets');
  private memoryTickets = new Map<string, { userId: string; expiresAt: number }>();

  isPubSubEnabled(): boolean {
    return Boolean(this.pub && this.sub && this.sub.status === 'ready');
  }

  async issueWsTicket(userId: string): Promise<{ ticket: string; expiresInSeconds: number }> {
    const ticket = crypto.randomBytes(24).toString('base64url');
    if (this.ticketRedis && this.ticketRedis.status === 'ready') {
      await this.ticketRedis.set(
        `${WS_TICKET_PREFIX}${ticket}`,
        userId,
        'EX',
        WS_TICKET_TTL_SECONDS
      );
    } else {
      const now = Date.now();
      for (const [key, entry] of this.memoryTickets.entries()) {
        if (entry.expiresAt <= now) this.memoryTickets.delete(key);
      }
      this.memoryTickets.set(ticket, {
        userId,
        expiresAt: now + WS_TICKET_TTL_SECONDS * 1000,
      });
    }
    return { ticket, expiresInSeconds: WS_TICKET_TTL_SECONDS };
  }

  private async consumeWsTicket(ticket: string): Promise<string | null> {
    if (!ticket) return null;
    if (this.ticketRedis && this.ticketRedis.status === 'ready') {
      const key = `${WS_TICKET_PREFIX}${ticket}`;
      const userId = await this.ticketRedis.getdel(key);
      return userId || null;
    }

    const entry = this.memoryTickets.get(ticket);
    if (!entry) return null;
    this.memoryTickets.delete(ticket);
    if (entry.expiresAt <= Date.now()) return null;
    return entry.userId;
  }

  async attach(server: HttpServer): Promise<void> {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    if (this.sub) {
      await this.sub.subscribe(REALTIME_CHANNEL).catch((err) => {
        console.warn('[RealtimeHub] Could not subscribe to Redis channel:', err);
      });
      this.sub.on('message', (channel, raw) => {
        if (channel !== REALTIME_CHANNEL) return;
        try {
          const event = JSON.parse(raw) as RealtimeEvent;
          this.dispatchLocal(event);
        } catch {
          // ignore malformed pub/sub message
        }
      });
    }

    this.wss.on('connection', async (ws, req) => {
      try {
        const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
        const ticket = url.searchParams.get('ticket') || '';
        const fallbackToken = url.searchParams.get('token') || '';

        let userId: string | null = null;
        if (ticket) {
          userId = await this.consumeWsTicket(ticket);
        } else if (fallbackToken) {
          // Backwards compatibility only; clients should use single-use tickets via POST /api/auth/ws-ticket
          const payload = verifyAuthToken(fallbackToken);
          userId = payload?.sub || null;
        }

        if (!userId) {
          ws.close(4401, 'Unauthorized');
          return;
        }

        const storedUser = fleetDb.findUserById(userId);
        if (!storedUser) {
          ws.close(4401, 'User not found');
          return;
        }

        const client: AuthenticatedClient = {
          ws,
          user: sanitizeUser(storedUser),
        };
        this.clients.add(client);

        // Send initial role-scoped snapshot
        this.sendToClient(client, {
          type: 'fleet:snapshot',
          payload: {
            vehicles: fleetDb.getVehiclesForUser(client.user),
            alerts: fleetDb.getAlertsForUser(client.user),
            drivers: fleetDb.getDrivers(),
            driverAwards: fleetDb.getDriverAwards(),
          },
        });

        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(String(raw)) as { type?: string };
            if (msg.type === 'ping') {
              ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
            } else if (msg.type === 'sync:request') {
              const latestUser = fleetDb.findUserById(client.user.id);
              if (latestUser) client.user = sanitizeUser(latestUser);
              this.sendToClient(client, {
                type: 'fleet:snapshot',
                payload: {
                  vehicles: fleetDb.getVehiclesForUser(client.user),
                  alerts: fleetDb.getAlertsForUser(client.user),
                  drivers: fleetDb.getDrivers(),
                  driverAwards: fleetDb.getDriverAwards(),
                },
              });
            }
          } catch {
            // ignore malformed client messages
          }
        });

        ws.on('close', () => {
          this.clients.delete(client);
        });
      } catch {
        ws.close(4400, 'Invalid request');
      }
    });
  }

  private sendToClient(client: AuthenticatedClient, event: RealtimeEvent): void {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(event));
    }
  }

  private dispatchLocal(event: RealtimeEvent): void {
    if (event.type === 'vehicle:updated') {
      const vehicle = event.payload;
      for (const client of this.clients) {
        const canSee =
          client.user.role === 'admin' ||
          (client.user.assignedVehicleIds || []).includes(vehicle.id) ||
          vehicle.assignedManagerId === client.user.id ||
          (vehicle.assignedViewerIds || []).includes(client.user.id);
        if (canSee) {
          this.sendToClient(client, event);
        }
      }
      return;
    }

    if (event.type === 'alert:created' || event.type === 'alert:updated') {
      const alert = event.payload;
      for (const client of this.clients) {
        const visibleVehicleIds = new Set(
          fleetDb.getVehiclesForUser(client.user).map((v) => v.id)
        );
        if (client.user.role === 'admin' || visibleVehicleIds.has(alert.vehicleId)) {
          this.sendToClient(client, event);
        }
      }
      return;
    }

    for (const client of this.clients) {
      if (event.type === 'fleet:snapshot') {
        this.sendToClient(client, {
          type: 'fleet:snapshot',
          payload: {
            vehicles: fleetDb.getVehiclesForUser(client.user),
            alerts: fleetDb.getAlertsForUser(client.user),
            drivers: fleetDb.getDrivers(),
            driverAwards: fleetDb.getDriverAwards(),
          },
        });
      } else {
        this.sendToClient(client, event);
      }
    }
  }

  private emit(event: RealtimeEvent): void {
    if (this.pub && this.pub.status === 'ready') {
      this.pub.publish(REALTIME_CHANNEL, JSON.stringify(event)).catch((err) => {
        console.warn('[RealtimeHub] Redis publish failed, falling back to local dispatch:', err);
        this.dispatchLocal(event);
      });
      return;
    }
    this.dispatchLocal(event);
  }

  broadcastVehicleUpdate(vehicle: Vehicle): void {
    this.emit({ type: 'vehicle:updated', payload: vehicle });
  }

  broadcastAlert(alert: AlertNotification, isUpdate = false): void {
    this.emit({
      type: isUpdate ? 'alert:updated' : 'alert:created',
      payload: alert,
    });
  }

  broadcastAll(event: RealtimeEvent): void {
    this.emit(event);
  }

  async close(): Promise<void> {
    this.wss?.close();
    await Promise.allSettled([
      this.pub?.quit(),
      this.sub?.quit(),
      this.ticketRedis?.quit(),
    ]);
  }
}

export const realtimeHub = new RealtimeHub();
