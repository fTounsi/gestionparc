import Redis from 'ioredis';

export const REALTIME_CHANNEL = 'flottemaestro:realtime';
export const WS_TICKET_PREFIX = 'flottemaestro:ws-ticket:';

export function getRedisUrl(): string {
  return (process.env.REDIS_URL || '').trim();
}

export function isRedisConfigured(): boolean {
  return Boolean(getRedisUrl());
}

/**
 * Creates a new Redis connection suitable for BullMQ workers/queues or Pub/Sub.
 * Returns null when REDIS_URL is not configured (standalone preview mode).
 */
export function createRedisConnection(label: string): Redis | null {
  const url = getRedisUrl();
  if (!url) return null;

  const client = new Redis(url, {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: true,
    lazyConnect: false,
    retryStrategy(times) {
      return Math.min(times * 250, 5000);
    },
  });

  client.on('error', (err) => {
    console.warn(`[Redis:${label}] Connection error:`, err.message);
  });

  return client;
}
