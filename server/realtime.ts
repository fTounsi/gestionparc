import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { AlertNotification, Driver, DriverAward, GeofenceZone, Tracker, User, Vehicle } from '../src/types/fleet';
import { verifyAuthToken } from './auth';
import { fleetDb, sanitizeUser } from './db';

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

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<AuthenticatedClient>();

  attach(server: HttpServer): void {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws, req) => {
      try {
        const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
        const token = url.searchParams.get('token') || '';
        const payload = verifyAuthToken(token);
        if (!payload) {
          ws.close(4401, 'Unauthorized');
          return;
        }
        const storedUser = fleetDb.findUserById(payload.sub);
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

  broadcastVehicleUpdate(vehicle: Vehicle): void {
    for (const client of this.clients) {
      const canSee =
        client.user.role === 'admin' ||
        (client.user.assignedVehicleIds || []).includes(vehicle.id) ||
        vehicle.assignedManagerId === client.user.id ||
        (vehicle.assignedViewerIds || []).includes(client.user.id);
      if (canSee) {
        this.sendToClient(client, { type: 'vehicle:updated', payload: vehicle });
      }
    }
  }

  broadcastAlert(alert: AlertNotification, isUpdate = false): void {
    for (const client of this.clients) {
      const visibleVehicleIds = new Set(
        fleetDb.getVehiclesForUser(client.user).map((v) => v.id)
      );
      if (client.user.role === 'admin' || visibleVehicleIds.has(alert.vehicleId)) {
        this.sendToClient(client, {
          type: isUpdate ? 'alert:updated' : 'alert:created',
          payload: alert,
        });
      }
    }
  }

  broadcastAll(event: RealtimeEvent): void {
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
}

export const realtimeHub = new RealtimeHub();
