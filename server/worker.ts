import 'dotenv/config';
import { Worker, Job } from 'bullmq';
import { fleetDb } from './db';
import {
  MaintenanceJobData,
  QUEUE_NAMES,
  TraccarCommandJobData,
  fleetQueues,
} from './queues';
import { createRedisConnection, REALTIME_CHANNEL } from './redis';
import { IngestedTelemetryInput, processTelemetryPacket } from './telemetryEngine';
import { sendTraccarEngineCommand } from './traccarClient';
import type { RealtimeEvent } from './realtime';

async function bootstrapWorker(): Promise<void> {
  const redisUrl = (process.env.REDIS_URL || '').trim();
  if (!redisUrl) {
    console.error('[Worker] REDIS_URL is required to run flattemaestro-worker.');
    process.exit(1);
  }

  await fleetDb.init();
  fleetQueues.init();

  const workerConnTelemetry = createRedisConnection('worker-telemetry')!;
  const workerConnCommands = createRedisConnection('worker-commands')!;
  const workerConnMaintenance = createRedisConnection('worker-maintenance')!;
  const publisher = createRedisConnection('worker-pubsub')!;

  const publishRealtimeEvent = async (event: RealtimeEvent) => {
    try {
      await publisher.publish(REALTIME_CHANNEL, JSON.stringify(event));
    } catch (err) {
      console.warn('[Worker] Failed to publish realtime event:', err);
    }
  };

  // Register repeatable maintenance schedule once (idempotent via job scheduler ID)
  await fleetQueues.scheduleRepeatableMaintenanceJobs().catch((err) => {
    console.warn('[Worker] Could not schedule repeatable CNDP job yet:', err);
  });

  const telemetryWorker = new Worker<IngestedTelemetryInput>(
    QUEUE_NAMES.TELEMETRY_INGEST,
    async (job: Job<IngestedTelemetryInput>) => {
      const result = await processTelemetryPacket(job.data);
      if (result.vehicle) {
        await publishRealtimeEvent({ type: 'vehicle:updated', payload: result.vehicle });
      }
      for (const alert of result.generatedAlerts) {
        await publishRealtimeEvent({ type: 'alert:created', payload: alert });
      }
      return {
        vehicleId: result.vehicle?.id || null,
        alertsGenerated: result.generatedAlerts.length,
      };
    },
    {
      connection: workerConnTelemetry,
      concurrency: Number(process.env.WORKER_TELEMETRY_CONCURRENCY || 10),
    }
  );

  const commandWorker = new Worker<TraccarCommandJobData>(
    QUEUE_NAMES.TRACCAR_COMMANDS,
    async (job: Job<TraccarCommandJobData>) => {
      const { vehicleId, traccarDeviceId, commandType, actorUserId, actorEmail, actorRole } =
        job.data;
      const result = await sendTraccarEngineCommand(traccarDeviceId, commandType);
      if (!result.sent) {
        throw new Error(result.detail || `Failed to send ${commandType} to device ${traccarDeviceId}`);
      }

      await fleetDb.appendAuditLog({
        actorUserId,
        actorEmail,
        actorRole,
        action:
          commandType === 'engineStop'
            ? 'TRACCAR_COMMAND_ENGINE_STOP_SENT'
            : 'TRACCAR_COMMAND_ENGINE_RESUME_SENT',
        resourceType: 'vehicle',
        resourceId: vehicleId,
        metadata: { traccarDeviceId, jobId: job.id },
      });

      return { sent: true };
    },
    {
      connection: workerConnCommands,
      concurrency: 5,
    }
  );

  const maintenanceWorker = new Worker<MaintenanceJobData>(
    QUEUE_NAMES.MAINTENANCE_JOBS,
    async (job: Job<MaintenanceJobData>) => {
      if (job.data.task === 'cndp_retention_purge') {
        const purgedCount = await fleetDb.purgeExpiredTelemetryCNDP();
        await fleetDb.appendAuditLog({
          action: 'CNDP_RETENTION_PURGE_SCHEDULED',
          resourceType: 'telemetry_points',
          metadata: { purgedCount, jobId: job.id },
        });
        return { purgedCount };
      }
      return { skipped: true };
    },
    {
      connection: workerConnMaintenance,
      concurrency: 1,
    }
  );

  for (const [name, worker] of [
    ['telemetry', telemetryWorker],
    ['commands', commandWorker],
    ['maintenance', maintenanceWorker],
  ] as const) {
    worker.on('failed', (job, err) => {
      console.error(`[Worker:${name}] Job ${job?.id} failed:`, err.message);
    });
  }

  console.log(
    `[FlotteMaestro Worker] Started (storage=${fleetDb.getStorageMode()}, queues=bullmq)`
  );

  const shutdown = async () => {
    console.log('[FlotteMaestro Worker] Shutting down gracefully...');
    await Promise.allSettled([
      telemetryWorker.close(),
      commandWorker.close(),
      maintenanceWorker.close(),
      fleetQueues.close(),
      publisher.quit(),
      workerConnTelemetry.quit(),
      workerConnCommands.quit(),
      workerConnMaintenance.quit(),
    ]);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrapWorker().catch((err) => {
  console.error('Fatal worker startup error:', err);
  process.exit(1);
});
