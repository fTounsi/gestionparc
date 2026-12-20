import { Queue } from 'bullmq';
import { IngestedTelemetryInput } from './telemetryEngine';
import { createRedisConnection, isRedisConfigured } from './redis';

export const QUEUE_NAMES = {
  TELEMETRY_INGEST: 'telemetry-ingest',
  TRACCAR_COMMANDS: 'traccar-commands',
  MAINTENANCE_JOBS: 'maintenance-jobs',
} as const;

export interface TraccarCommandJobData {
  vehicleId: string;
  traccarDeviceId: number;
  commandType: 'engineStop' | 'engineResume';
  actorUserId?: string;
  actorEmail?: string;
  actorRole?: string;
}

export interface MaintenanceJobData {
  task: 'cndp_retention_purge';
}

export interface QueueHealthInfo {
  mode: 'bullmq' | 'inline';
  redisConfigured: boolean;
  redisConnected: boolean;
  waiting?: {
    telemetryIngest: number;
    traccarCommands: number;
    maintenanceJobs: number;
  };
}

class FleetQueueManager {
  private connection = createRedisConnection('queues');
  private telemetryQueue: Queue<IngestedTelemetryInput> | null = null;
  private commandQueue: Queue<TraccarCommandJobData> | null = null;
  private maintenanceQueue: Queue<MaintenanceJobData> | null = null;
  private initialized = false;

  init(): void {
    if (this.initialized || !this.connection) {
      this.initialized = true;
      return;
    }

    this.telemetryQueue = new Queue<IngestedTelemetryInput>(QUEUE_NAMES.TELEMETRY_INGEST, {
      connection: this.connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { count: 1000, age: 3600 },
        removeOnFail: { count: 500, age: 24 * 3600 },
      },
    });

    this.commandQueue = new Queue<TraccarCommandJobData>(QUEUE_NAMES.TRACCAR_COMMANDS, {
      connection: this.connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: { count: 500, age: 24 * 3600 },
        removeOnFail: { count: 500, age: 7 * 24 * 3600 },
      },
    });

    this.maintenanceQueue = new Queue<MaintenanceJobData>(QUEUE_NAMES.MAINTENANCE_JOBS, {
      connection: this.connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 10_000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 100 },
      },
    });

    this.initialized = true;
  }

  isEnabled(): boolean {
    return Boolean(this.telemetryQueue && this.commandQueue && this.maintenanceQueue);
  }

  async enqueueTelemetryIngest(
    input: IngestedTelemetryInput
  ): Promise<{ queued: boolean; jobId?: string }> {
    if (!this.telemetryQueue || this.connection?.status !== 'ready') {
      return { queued: false };
    }
    const job = await this.telemetryQueue.add('packet', input);
    return { queued: true, jobId: job.id };
  }

  async enqueueTraccarCommand(
    data: TraccarCommandJobData
  ): Promise<{ queued: boolean; jobId?: string }> {
    if (!this.commandQueue || this.connection?.status !== 'ready') {
      return { queued: false };
    }
    const job = await this.commandQueue.add(data.commandType, data);
    return { queued: true, jobId: job.id };
  }

  async scheduleRepeatableMaintenanceJobs(): Promise<boolean> {
    if (!this.maintenanceQueue || this.connection?.status !== 'ready') {
      return false;
    }

    await this.maintenanceQueue.upsertJobScheduler(
      'cndp-daily-retention-purge',
      { every: 24 * 60 * 60 * 1000 },
      {
        name: 'cndp_retention_purge',
        data: { task: 'cndp_retention_purge' },
      }
    );
    return true;
  }

  async getHealth(): Promise<QueueHealthInfo> {
    if (!isRedisConfigured() || !this.connection) {
      return {
        mode: 'inline',
        redisConfigured: false,
        redisConnected: false,
      };
    }

    const connected = this.connection.status === 'ready';
    if (!connected || !this.telemetryQueue || !this.commandQueue || !this.maintenanceQueue) {
      return {
        mode: 'bullmq',
        redisConfigured: true,
        redisConnected: false,
      };
    }

    try {
      const [telemetryWait, cmdWait, maintWait] = await Promise.all([
        this.telemetryQueue.getWaitingCount(),
        this.commandQueue.getWaitingCount(),
        this.maintenanceQueue.getWaitingCount(),
      ]);
      return {
        mode: 'bullmq',
        redisConfigured: true,
        redisConnected: true,
        waiting: {
          telemetryIngest: telemetryWait,
          traccarCommands: cmdWait,
          maintenanceJobs: maintWait,
        },
      };
    } catch {
      return {
        mode: 'bullmq',
        redisConfigured: true,
        redisConnected: false,
      };
    }
  }

  async close(): Promise<void> {
    await Promise.allSettled([
      this.telemetryQueue?.close(),
      this.commandQueue?.close(),
      this.maintenanceQueue?.close(),
    ]);
    await this.connection?.quit().catch(() => undefined);
  }
}

export const fleetQueues = new FleetQueueManager();
