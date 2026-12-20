import 'dotenv/config';
import { fleetDb } from './db';

async function runSeed(): Promise<void> {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) {
    console.error(
      '[Seed] DATABASE_URL is required. Example: DATABASE_URL=postgres://flottemaestro:<password>@localhost:5432/flottemaestro_db npm run db:seed'
    );
    process.exit(1);
  }

  const forceReseed = process.argv.includes('--force');

  await fleetDb.init();
  const result = await fleetDb.ensurePostgresSchemaAndSeed(forceReseed);

  if (result.seeded) {
    console.log(
      `[Seed] Database seeded successfully (${fleetDb.getAllVehicles().length} vehicles, ${fleetDb.getDrivers().length} drivers, ${fleetDb.getTrackers().length} trackers, ${fleetDb.getGeofences().length} geofences, ${fleetDb.getFuelRefills().length} fuel refills, ${fleetDb.getFuelIncidents().length} fuel incidents).`
    );
  } else {
    console.log(
      '[Seed] Database already contains data. Pass --force to truncate and reseed test records.'
    );
  }

  await fleetDb.close();
}

runSeed().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await fleetDb.close().catch(() => undefined);
  process.exit(1);
});
