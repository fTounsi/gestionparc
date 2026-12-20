import {
  AlertNotification,
  AlertRulesConfig,
  Driver,
  DriverAward,
  FuelIncidentRecord,
  FuelRefillRecord,
  GeofenceZone,
  Tracker,
  User,
  Vehicle,
} from '../types/fleet';

// Hold Bearer token strictly in JS memory (never localStorage/sessionStorage)
let inMemoryBearerToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryBearerToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

export interface AuthProfileHint {
  id: string;
  name: string;
  email: string;
  role: User['role'];
  department: string;
}

export interface AuthStatusResponse {
  initialized: boolean;
  hasEnvPasscode: boolean;
  profiles: AuthProfileHint[];
}

export interface FleetHealthResponse {
  ok: boolean;
  storageMode: 'postgres' | 'memory';
  traccar: {
    configured: boolean;
    reachable: boolean;
    url?: string;
    deviceCount?: number;
    error?: string;
  };
  queue?: {
    mode: 'bullmq' | 'inline';
    redisConfigured: boolean;
    redisConnected: boolean;
    waiting?: {
      telemetryIngest: number;
      traccarCommands: number;
      maintenanceJobs: number;
    };
  };
  realtime?: {
    pubSubEnabled: boolean;
  };
  timestamp: string;
}

export interface FleetStateResponse {
  user: User;
  users: User[];
  vehicles: Vehicle[];
  trackers: Tracker[];
  geofences: GeofenceZone[];
  alerts: AlertNotification[];
  alertRules: AlertRulesConfig;
  fuelRefills: FuelRefillRecord[];
  fuelIncidents: FuelIncidentRecord[];
  drivers: Driver[];
  driverAwards: DriverAward[];
  storageMode: 'postgres' | 'memory';
  traccar: FleetHealthResponse['traccar'];
}

export type FleetSocketEvent =
  | {
      type: 'fleet:snapshot';
      payload: {
        vehicles: Vehicle[];
        alerts: AlertNotification[];
        drivers: Driver[];
        driverAwards: DriverAward[];
      };
    }
  | { type: 'vehicle:updated'; payload: Vehicle }
  | { type: 'vehicle:deleted'; payload: { vehicleId: string } }
  | { type: 'tracker:synced'; payload: { trackers: Tracker[]; vehicles: Vehicle[] } }
  | { type: 'driver:updated'; payload: { drivers: Driver[]; vehicles?: Vehicle[] } }
  | { type: 'geofence:synced'; payload: { geofences: GeofenceZone[] } }
  | { type: 'alert:created'; payload: AlertNotification }
  | { type: 'alert:updated'; payload: AlertNotification }
  | { type: 'award:updated'; payload: { driverAwards: DriverAward[] } };

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const response = await fetch(path, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getHealth(): Promise<FleetHealthResponse> {
    return apiRequest<FleetHealthResponse>('/api/health');
  },

  getAuthStatus(): Promise<AuthStatusResponse> {
    return apiRequest<AuthStatusResponse>('/api/auth/status');
  },

  async bootstrapAdmin(email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res;
  },

  async switchRolePreview(userId: string): Promise<{ token: string; user: User }> {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/switch-role', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    setAuthToken(res.token);
    return res;
  },

  issueWsTicket(): Promise<{ ticket: string; expiresInSeconds: number }> {
    return apiRequest<{ ticket: string; expiresInSeconds: number }>('/api/auth/ws-ticket', {
      method: 'POST',
    });
  },

  logout(): void {
    setAuthToken(null);
  },

  getFleetState(): Promise<FleetStateResponse> {
    return apiRequest<FleetStateResponse>('/api/fleet/state');
  },

  resetDemoData(): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/api/fleet/reset', { method: 'POST' });
  },

  createVehicle(data: Partial<Vehicle>): Promise<{ vehicle: Vehicle }> {
    return apiRequest<{ vehicle: Vehicle }>('/api/vehicles', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateVehicle(id: string, data: Partial<Vehicle>): Promise<{ vehicle: Vehicle }> {
    return apiRequest<{ vehicle: Vehicle }>(`/api/vehicles/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteVehicle(id: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/api/vehicles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  toggleImmobilizer(vehicleId: string, active?: boolean): Promise<{ vehicle: Vehicle; alert?: AlertNotification }> {
    return apiRequest<{ vehicle: Vehicle; alert?: AlertNotification }>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/immobilizer`,
      {
        method: 'POST',
        body: JSON.stringify(typeof active === 'boolean' ? { active } : {}),
      }
    );
  },

  createTracker(data: Omit<Tracker, 'id'>): Promise<{ tracker: Tracker; trackers: Tracker[]; vehicles: Vehicle[] }> {
    return apiRequest<{ tracker: Tracker; trackers: Tracker[]; vehicles: Vehicle[] }>('/api/trackers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateTracker(tracker: Tracker): Promise<{ tracker: Tracker; trackers: Tracker[]; vehicles: Vehicle[] }> {
    return apiRequest<{ tracker: Tracker; trackers: Tracker[]; vehicles: Vehicle[] }>(
      `/api/trackers/${encodeURIComponent(tracker.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(tracker),
      }
    );
  },

  deleteTracker(trackerId: string): Promise<{ ok: boolean; trackers: Tracker[]; vehicles: Vehicle[] }> {
    return apiRequest<{ ok: boolean; trackers: Tracker[]; vehicles: Vehicle[] }>(
      `/api/trackers/${encodeURIComponent(trackerId)}`,
      { method: 'DELETE' }
    );
  },

  bindTracker(trackerId: string, vehicleId: string): Promise<{ trackers: Tracker[]; vehicles: Vehicle[] }> {
    return apiRequest<{ trackers: Tracker[]; vehicles: Vehicle[] }>(
      `/api/trackers/${encodeURIComponent(trackerId)}/bind`,
      {
        method: 'POST',
        body: JSON.stringify({ vehicleId }),
      }
    );
  },

  unbindTracker(targetId: string, isVehicleId = false): Promise<{ trackers: Tracker[]; vehicles: Vehicle[] }> {
    return apiRequest<{ trackers: Tracker[]; vehicles: Vehicle[] }>('/api/trackers/unbind', {
      method: 'POST',
      body: JSON.stringify({ targetId, isVehicleId }),
    });
  },

  createDriver(driver: Driver): Promise<{ driver: Driver; drivers: Driver[] }> {
    return apiRequest<{ driver: Driver; drivers: Driver[] }>('/api/drivers', {
      method: 'POST',
      body: JSON.stringify(driver),
    });
  },

  updateDriver(driver: Driver): Promise<{ driver: Driver; drivers: Driver[] }> {
    return apiRequest<{ driver: Driver; drivers: Driver[] }>(`/api/drivers/${encodeURIComponent(driver.id)}`, {
      method: 'PUT',
      body: JSON.stringify(driver),
    });
  },

  assignDriverVehicles(
    driverId: string,
    vehicleIds: string[],
    activeVehicleId?: string
  ): Promise<{ drivers: Driver[]; vehicles: Vehicle[] }> {
    return apiRequest<{ drivers: Driver[]; vehicles: Vehicle[] }>(
      `/api/drivers/${encodeURIComponent(driverId)}/vehicles`,
      {
        method: 'PUT',
        body: JSON.stringify({ vehicleIds, activeVehicleId }),
      }
    );
  },

  saveAward(award: DriverAward): Promise<{ driverAwards: DriverAward[] }> {
    return apiRequest<{ driverAwards: DriverAward[] }>('/api/awards', {
      method: 'POST',
      body: JSON.stringify(award),
    });
  },

  createGeofence(zone: GeofenceZone): Promise<{ geofence: GeofenceZone; geofences: GeofenceZone[] }> {
    return apiRequest<{ geofence: GeofenceZone; geofences: GeofenceZone[] }>('/api/geofences', {
      method: 'POST',
      body: JSON.stringify(zone),
    });
  },

  updateGeofence(zone: GeofenceZone): Promise<{ geofence: GeofenceZone; geofences: GeofenceZone[] }> {
    return apiRequest<{ geofence: GeofenceZone; geofences: GeofenceZone[] }>(
      `/api/geofences/${encodeURIComponent(zone.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(zone),
      }
    );
  },

  deleteGeofence(id: string): Promise<{ ok: boolean; geofences: GeofenceZone[] }> {
    return apiRequest<{ ok: boolean; geofences: GeofenceZone[] }>(
      `/api/geofences/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  createAlert(alert: AlertNotification): Promise<{ alert: AlertNotification }> {
    return apiRequest<{ alert: AlertNotification }>('/api/alerts', {
      method: 'POST',
      body: JSON.stringify(alert),
    });
  },

  acknowledgeAlert(alertId: string): Promise<{ alert?: AlertNotification }> {
    return apiRequest<{ alert?: AlertNotification }>(
      `/api/alerts/${encodeURIComponent(alertId)}/acknowledge`,
      { method: 'POST' }
    );
  },

  saveAlertRules(rules: AlertRulesConfig): Promise<{ alertRules: AlertRulesConfig }> {
    return apiRequest<{ alertRules: AlertRulesConfig }>('/api/alert-rules', {
      method: 'PUT',
      body: JSON.stringify(rules),
    });
  },

  addFuelRefill(
    refill: FuelRefillRecord
  ): Promise<{ refill: FuelRefillRecord; fuelRefills: FuelRefillRecord[] }> {
    return apiRequest<{ refill: FuelRefillRecord; fuelRefills: FuelRefillRecord[] }>(
      '/api/fuel/refills',
      {
        method: 'POST',
        body: JSON.stringify(refill),
      }
    );
  },

  addFuelIncident(
    incident: FuelIncidentRecord
  ): Promise<{ incident: FuelIncidentRecord; fuelIncidents: FuelIncidentRecord[] }> {
    return apiRequest<{ incident: FuelIncidentRecord; fuelIncidents: FuelIncidentRecord[] }>(
      '/api/fuel/incidents',
      {
        method: 'POST',
        body: JSON.stringify(incident),
      }
    );
  },

  resolveFuelIncident(
    id: string
  ): Promise<{ incident: FuelIncidentRecord; fuelIncidents: FuelIncidentRecord[] }> {
    return apiRequest<{ incident: FuelIncidentRecord; fuelIncidents: FuelIncidentRecord[] }>(
      `/api/fuel/incidents/${encodeURIComponent(id)}/resolve`,
      { method: 'POST' }
    );
  },

  injectSimulatorPacket(
    vehicleId: string,
    speedDelta: number,
    fuelDelta: number
  ): Promise<{ vehicle?: Vehicle; generatedAlerts: AlertNotification[] }> {
    return apiRequest<{ vehicle?: Vehicle; generatedAlerts: AlertNotification[] }>(
      '/api/simulator/packet',
      {
        method: 'POST',
        body: JSON.stringify({ vehicleId, speedDelta, fuelDelta }),
      }
    );
  },

  createUser(user: User & { password?: string }): Promise<{ user: User }> {
    return apiRequest<{ user: User }>('/api/users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
  },

  connectFleetSocket(
    onEvent: (event: FleetSocketEvent) => void,
    onConnectionChange?: (connected: boolean) => void
  ): () => void {
    let closedByClient = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      const token = getAuthToken();
      if (!token || closedByClient) return;

      let wsUrl: string;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      try {
        const { ticket } = await apiClient.issueWsTicket();
        if (closedByClient || !getAuthToken()) return;
        wsUrl = `${protocol}//${window.location.host}/ws?ticket=${encodeURIComponent(ticket)}`;
      } catch {
        if (!closedByClient && getAuthToken()) {
          reconnectTimer = setTimeout(() => {
            void connect();
          }, 3000);
        }
        return;
      }

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        onConnectionChange?.(true);
        ws?.send(JSON.stringify({ type: 'sync:request' }));
      };

      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(String(msg.data)) as FleetSocketEvent | { type: string };
          if (parsed && parsed.type && parsed.type !== 'pong') {
            onEvent(parsed as FleetSocketEvent);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        onConnectionChange?.(false);
        if (!closedByClient && getAuthToken()) {
          reconnectTimer = setTimeout(() => {
            void connect();
          }, 3000);
        }
      };
    };

    void connect();

    return () => {
      closedByClient = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  },
};
