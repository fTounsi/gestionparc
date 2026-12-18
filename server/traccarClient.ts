export interface TraccarDevicePayload {
  id: number;
  name: string;
  uniqueId: string;
  status?: string;
}

export interface TraccarPositionPayload {
  id?: number;
  deviceId: number;
  protocol?: string;
  fixTime?: string;
  deviceTime?: string;
  latitude: number;
  longitude: number;
  speed?: number; // knots in Traccar raw JSON
  course?: number;
  attributes?: Record<string, unknown>;
}

export interface TraccarStatusInfo {
  configured: boolean;
  reachable: boolean;
  url?: string;
  deviceCount?: number;
  error?: string;
}

function getTraccarBaseUrl(): string {
  return (process.env.TRACCAR_URL || '').trim().replace(/\/+$/, '');
}

function getAuthHeader(): Record<string, string> {
  const token = process.env.TRACCAR_API_TOKEN?.trim();
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  const user = process.env.TRACCAR_USER?.trim();
  const pass = process.env.TRACCAR_PASSWORD?.trim();
  if (user && pass) {
    const encoded = Buffer.from(`${user}:${pass}`).toString('base64');
    return { Authorization: `Basic ${encoded}` };
  }
  return {};
}

export function isTraccarConfigured(): boolean {
  return Boolean(getTraccarBaseUrl());
}

export async function getTraccarHealth(): Promise<TraccarStatusInfo> {
  const baseUrl = getTraccarBaseUrl();
  if (!baseUrl) {
    return { configured: false, reachable: false };
  }

  try {
    const res = await fetch(`${baseUrl}/api/devices`, {
      headers: {
        Accept: 'application/json',
        ...getAuthHeader(),
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return {
        configured: true,
        reachable: false,
        url: baseUrl,
        error: `HTTP ${res.status}`,
      };
    }
    const devices = (await res.json()) as TraccarDevicePayload[];
    return {
      configured: true,
      reachable: true,
      url: baseUrl,
      deviceCount: Array.isArray(devices) ? devices.length : 0,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      url: baseUrl,
      error: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}

export async function syncDeviceWithTraccar(params: {
  name: string;
  uniqueId: string;
}): Promise<TraccarDevicePayload | null> {
  const baseUrl = getTraccarBaseUrl();
  if (!baseUrl) return null;

  try {
    const lookupRes = await fetch(
      `${baseUrl}/api/devices?uniqueId=${encodeURIComponent(params.uniqueId)}`,
      {
        headers: {
          Accept: 'application/json',
          ...getAuthHeader(),
        },
        signal: AbortSignal.timeout(5000),
      }
    );

    if (lookupRes.ok) {
      const existing = (await lookupRes.json()) as TraccarDevicePayload[];
      if (Array.isArray(existing) && existing.length > 0) {
        return existing[0];
      }
    }

    const createRes = await fetch(`${baseUrl}/api/devices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({
        name: params.name,
        uniqueId: params.uniqueId,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!createRes.ok) return null;
    return (await createRes.json()) as TraccarDevicePayload;
  } catch {
    return null;
  }
}

export async function sendTraccarEngineCommand(
  traccarDeviceId: number,
  type: 'engineStop' | 'engineResume'
): Promise<{ sent: boolean; detail?: string }> {
  const baseUrl = getTraccarBaseUrl();
  if (!baseUrl) {
    return { sent: false, detail: 'Traccar URL not configured' };
  }

  try {
    const res = await fetch(`${baseUrl}/api/commands/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({
        deviceId: traccarDeviceId,
        type,
        attributes: {},
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return { sent: false, detail: `Traccar returned HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      detail: err instanceof Error ? err.message : 'Command dispatch error',
    };
  }
}

export async function fetchTraccarPositions(
  traccarDeviceId: number,
  fromIso: string,
  toIso: string
): Promise<TraccarPositionPayload[]> {
  const baseUrl = getTraccarBaseUrl();
  if (!baseUrl) return [];

  try {
    const url = `${baseUrl}/api/positions?deviceId=${encodeURIComponent(
      String(traccarDeviceId)
    )}&from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...getAuthHeader(),
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as TraccarPositionPayload[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
