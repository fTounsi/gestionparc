import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import {
  User,
  Vehicle,
  Tracker,
  AlertNotification,
  AlertRulesConfig,
  FuelIncidentRecord,
  FuelRefillRecord,
  GeofenceZone,
  Driver,
  DriverAward,
} from '../src/types/fleet';
import {
  mockUsers,
  mockVehicles,
  mockTrackers,
  mockGeofences,
  mockAlerts,
  mockDrivers,
} from '../src/data/initialData';
import {
  normalizeVehiclesWithDivisions,
  normalizeDriversWithAssignments,
  syncDriversAndVehiclesAssignment,
  getDriverAssignedVehicleIds,
} from '../src/utils/fleetOrganization';

export interface StoredUser extends User {
  passwordHash?: string;
}

export interface TelemetryPointRecord {
  id: string;
  vehicleId: string;
  traccarDeviceId?: number;
  latitude: number;
  longitude: number;
  speedKmH: number;
  headingDeg: number;
  ignition: boolean;
  fuelLevelPct?: number;
  batteryVoltage?: number;
  recordedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface EtaShareRecord {
  id: string;
  token: string;
  vehicleId: string;
  customerName: string;
  destinationAddress: string;
  orderReference: string;
  etaMinutes: number;
  expiresAt: string;
  pinHash?: string;
  status: 'active' | 'expired' | 'revoked';
  viewsCount: number;
  createdBy: string;
  createdAt: string;
}

export interface PersistedFleetState {
  users: StoredUser[];
  vehicles: Vehicle[];
  trackers: Tracker[];
  geofences: GeofenceZone[];
  alerts: AlertNotification[];
  alertRules: AlertRulesConfig;
  fuelRefills: FuelRefillRecord[];
  fuelIncidents: FuelIncidentRecord[];
  drivers: Driver[];
  driverAwards: DriverAward[];
  telemetryPoints: TelemetryPointRecord[];
  etaLinks: EtaShareRecord[];
  auditLogs: AuditLogRecord[];
}

export const DEFAULT_ALERT_RULES: AlertRulesConfig = {
  speedThreshold: 100,
  serviceHourStart: '07:30',
  serviceHourEnd: '18:30',
  idleStopLimitMin: 30,
};

function buildSampleTelemetryCorridor(vehicles: Vehicle[]): TelemetryPointRecord[] {
  const now = Date.now();
  const points: TelemetryPointRecord[] = [];
  const sampleTargets = vehicles.slice(0, 4);

  // Generate 6 historical points per active truck along the Casablanca–Mohammedia–Rabat corridor
  for (const veh of sampleTargets) {
    for (let i = 5; i >= 0; i--) {
      const offsetMin = i * 20;
      const latOffset = i * 0.0085;
      const lngOffset = i * 0.0062;
      points.push({
        id: `seed-pt-${veh.id}-${i}`,
        vehicleId: veh.id,
        latitude: Number((veh.latitude - latOffset).toFixed(5)),
        longitude: Number((veh.longitude - lngOffset).toFixed(5)),
        speedKmH: i === 0 ? veh.speedKmH : Math.max(42, Math.min(96, 68 + (i % 3) * 8)),
        headingDeg: veh.headingDeg || 45,
        ignition: true,
        fuelLevelPct: Math.min(100, Number((veh.fuelLevelPct + i * 0.8).toFixed(1))),
        batteryVoltage: veh.batteryVoltage || 24.2,
        recordedAt: new Date(now - offsetMin * 60 * 1000).toISOString(),
      });
    }
  }
  return points;
}

export function createSeedState(): PersistedFleetState {
  const normalizedVehicles = normalizeVehiclesWithDivisions(mockVehicles);
  const normalizedDrivers = normalizeDriversWithAssignments(mockDrivers, normalizedVehicles);
  const topDriver = normalizedDrivers[0];

  const driverAwards: DriverAward[] = topDriver
    ? [
        {
          id: 'awd-seed-2026-11',
          monthKey: '2026-11',
          monthLabel: 'Novembre 2026',
          driverId: topDriver.id,
          driverName: topDriver.name,
          department: topDriver.department,
          division: topDriver.division || 'Division Principale',
          compositeScore: 94.5,
          ecoScore: topDriver.ecoScore,
          fuelEfficiencyL100km: topDriver.fuelEfficiencyL100km,
          violationsCount: 0,
          totalDistanceKm: 4120,
          awardedBy: 'Karim Bennani',
          awardedAt: '2026-12-01',
          note: 'Performance exemplaire sur l’axe Casablanca – Tanger Med.',
        },
      ]
    : [];

  return {
    users: mockUsers.map((u) => ({ ...u })),
    vehicles: normalizedVehicles,
    trackers: mockTrackers.map((t) => ({ ...t })),
    geofences: mockGeofences.map((g) => ({ ...g })),
    alerts: mockAlerts.map((a) => ({ ...a })),
    alertRules: { ...DEFAULT_ALERT_RULES },
    fuelRefills: [
      {
        id: 'ref-1',
        vehicleId: 'veh-1',
        vehiclePlate: '12345-A-1',
        driverName: 'Abdelilah Moussaoui',
        stationName: 'Afriquia - Zenata Autoroute',
        litersAdded: 180,
        unitPriceMad: 13.85,
        totalCostMad: 2493,
        date: '20/12/2026 07:45',
        receiptNumber: 'AFR-98412',
        fuelType: 'Gasoil 10ppm',
      },
      {
        id: 'ref-2',
        vehicleId: 'veh-2',
        vehiclePlate: '90123-A-1',
        driverName: 'Mohamed Lemrabet',
        stationName: 'TotalEnergies - Échangeur Mohammedia',
        litersAdded: 210,
        unitPriceMad: 13.9,
        totalCostMad: 2919,
        date: '19/12/2026 18:20',
        receiptNumber: 'TOT-22019',
        fuelType: 'Gasoil 10ppm',
      },
      {
        id: 'ref-3',
        vehicleId: 'veh-3',
        vehiclePlate: '88776-B-6',
        driverName: 'Yassine Belkacem',
        stationName: 'Shell - Zone Industrielle Bouskoura',
        litersAdded: 150,
        unitPriceMad: 13.82,
        totalCostMad: 2073,
        date: '19/12/2026 11:30',
        receiptNumber: 'SH-44918',
        fuelType: 'Gasoil 10ppm',
      },
      {
        id: 'ref-4',
        vehicleId: 'veh-4',
        vehiclePlate: '54321-A-1',
        driverName: 'Mustapha El Amrani',
        stationName: 'Winxo - Rocade Sud Casablanca',
        litersAdded: 95,
        unitPriceMad: 13.78,
        totalCostMad: 1309.1,
        date: '18/12/2026 09:10',
        receiptNumber: 'WNX-77821',
        fuelType: 'Gasoil 10ppm',
      },
    ],
    fuelIncidents: [
      {
        id: 'inc-1',
        vehiclePlate: '88776-B-6',
        driverName: 'Yassine Belkacem',
        dropLiters: 48,
        time: 'Hier à 02:45',
        location: 'Stationnement non surveillé - Ain Harrouda',
        status: 'critical',
      },
      {
        id: 'inc-2',
        vehiclePlate: '90123-A-1',
        driverName: 'Mohamed Lemrabet',
        dropLiters: 22,
        time: 'Il y a 3 jours',
        location: 'Aire de repos Berrechid A3',
        status: 'investigated',
      },
    ],
    drivers: normalizedDrivers,
    driverAwards,
    telemetryPoints: buildSampleTelemetryCorridor(normalizedVehicles),
    etaLinks: [
      {
        id: 'eta-1',
        token: 'live_tk_98124891024',
        vehicleId: 'veh-1',
        customerName: 'Centrale Danone Maroc',
        destinationAddress: 'Plateforme Logistique Had Soualem',
        orderReference: 'CMD-2026-8841',
        etaMinutes: 28,
        expiresAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
        status: 'active',
        viewsCount: 14,
        createdBy: 'user-karim',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'eta-2',
        token: 'live_tk_48920194012',
        vehicleId: 'veh-2',
        customerName: 'Marjane Holding - Hub Bouskoura',
        destinationAddress: 'Parc Industriel CFCIM, Bouskoura',
        orderReference: 'CMD-2026-8842',
        etaMinutes: 42,
        expiresAt: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
        status: 'active',
        viewsCount: 7,
        createdBy: 'user-rachid',
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [
      {
        id: 'aud-seed-1',
        actorEmail: 'system@flottemaestro.ma',
        actorRole: 'admin',
        action: 'DB_SEED_INITIALIZED',
        resourceType: 'system',
        metadata: { vehicles: normalizedVehicles.length, drivers: normalizedDrivers.length },
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export function sanitizeUser(user: StoredUser): User {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

class FleetDatabase {
  private pool: Pool | null = null;
  private state: PersistedFleetState = createSeedState();
  private mode: 'postgres' | 'memory' = 'memory';

  async init(): Promise<void> {
    const dbUrl = process.env.DATABASE_URL?.trim();
    const isProd = process.env.NODE_ENV === 'production';

    if (isProd && !dbUrl) {
      throw new Error(
        'DATABASE_URL environment variable is required in production mode (local file storage is disabled).'
      );
    }

    if (dbUrl) {
      this.pool = new Pool({ connectionString: dbUrl });
      await this.pool.query('SELECT 1');
      this.mode = 'postgres';
      await this.ensurePostgresSchemaAndSeed();
      return;
    }

    // Non-production preview without external PostgreSQL: ephemeral in-memory seed (no local disk writes)
    this.mode = 'memory';
    this.state = createSeedState();
  }

  getStorageMode(): 'postgres' | 'memory' {
    return this.mode;
  }

  async ensurePostgresSchemaAndSeed(forceReseed = false): Promise<{ seeded: boolean }> {
    if (!this.pool) return { seeded: false };

    const schemaPath = path.resolve(process.cwd(), 'src', 'db', 'schema.sql');
    const schemaSql = await fs.readFile(schemaPath, 'utf8');
    await this.pool.query(schemaSql);

    const { rows } = await this.pool.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM users');
    const isEmpty = Number(rows[0]?.cnt || 0) === 0;

    if (isEmpty || forceReseed) {
      const seed = createSeedState();
      await this.replaceAllPostgres(seed);
      return { seeded: true };
    }

    await this.loadFromPostgres();
    return { seeded: false };
  }

  private async loadFromPostgres(): Promise<void> {
    if (!this.pool) return;
    const [
      usersRes,
      vehiclesRes,
      trackersRes,
      driversRes,
      awardsRes,
      geofencesRes,
      alertsRes,
      alertRulesRes,
      fuelRefillsRes,
      fuelIncidentsRes,
      etaRes,
      auditRes,
    ] = await Promise.all([
      this.pool.query('SELECT * FROM users ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM vehicles ORDER BY id ASC'),
      this.pool.query('SELECT * FROM trackers ORDER BY id ASC'),
      this.pool.query('SELECT * FROM drivers ORDER BY ranking ASC'),
      this.pool.query('SELECT * FROM driver_awards ORDER BY created_at DESC'),
      this.pool.query('SELECT * FROM geofence_zones ORDER BY created_at DESC'),
      this.pool.query('SELECT * FROM alerts ORDER BY created_at DESC LIMIT 200'),
      this.pool.query(`SELECT * FROM alert_rules WHERE id = 'default' LIMIT 1`),
      this.pool.query('SELECT * FROM fuel_refills ORDER BY created_at DESC LIMIT 200'),
      this.pool.query('SELECT * FROM fuel_incidents ORDER BY created_at DESC LIMIT 200'),
      this.pool.query('SELECT * FROM eta_share_links ORDER BY created_at DESC LIMIT 100'),
      this.pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200'),
    ]);

    const vehicles: Vehicle[] = vehiclesRes.rows.map((r) => ({
      id: r.id,
      plate: r.plate,
      plateCode: r.plate_code,
      brand: r.brand,
      model: r.model,
      year: Number(r.year),
      type: r.type,
      department: r.department,
      division: r.division || undefined,
      fleetGroup: r.fleet_group || undefined,
      status: r.status,
      trackerId: r.tracker_id || undefined,
      assignedManagerId: r.assigned_manager_id || undefined,
      assignedViewerIds: Array.isArray(r.assigned_viewer_ids) ? r.assigned_viewer_ids : [],
      assignedDriver: r.assigned_driver || undefined,
      fuelLevelPct: Number(r.fuel_level_pct),
      speedKmH: Number(r.speed_kmh),
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      headingDeg: Number(r.heading_deg),
      lastUpdate: r.last_update,
      odometerKm: Number(r.odometer_km),
      ignition: Boolean(r.ignition),
      batteryLevelPct: Number(r.battery_level_pct),
      batteryVoltage: Number(r.battery_voltage),
      todayDistanceKm: Number(r.today_distance_km),
      currentLocationName: r.current_location_name,
      immobilizerActive: Boolean(r.immobilizer_active),
      ecoScore: r.eco_score != null ? Number(r.eco_score) : undefined,
      tempCelsius: r.temp_celsius != null ? Number(r.temp_celsius) : undefined,
    }));

    const drivers: Driver[] = driversRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      cin: r.cin,
      phone: r.phone,
      licenseNumber: r.license_number,
      licenseCategory: r.license_category,
      licenseExpiry: r.license_expiry,
      medicalCheckupDate: r.medical_checkup_date,
      status: r.status,
      department: r.department,
      division: r.division || undefined,
      assignedVehicleId: r.assigned_vehicle_id || undefined,
      assignedVehicleIds: Array.isArray(r.assigned_vehicle_ids) ? r.assigned_vehicle_ids : [],
      avatar: r.avatar || undefined,
      ecoScore: Number(r.eco_score),
      safetyScore: Number(r.safety_score),
      fuelEfficiencyL100km: Number(r.fuel_efficiency_l100km),
      harshBrakingCount: Number(r.harsh_braking_count),
      rapidAccelCount: Number(r.rapid_accel_count),
      speedingIncidentsCount: Number(r.speeding_incidents_count),
      totalDistanceKm: Number(r.total_distance_km),
      ranking: Number(r.ranking),
      drivingHoursTodayMinutes: Number(r.driving_hours_today_minutes),
      maxDailyHoursMinutes: Number(r.max_daily_hours_minutes),
      weeklyDrivingHoursMinutes: Number(r.weekly_driving_hours_minutes),
      maxWeeklyHoursMinutes: Number(r.max_weekly_hours_minutes),
      currentShiftStartedAt: r.current_shift_started_at,
      continuousDrivingMinutes: Number(r.continuous_driving_minutes),
      restHoursTodayMinutes: Number(r.rest_hours_today_minutes),
      nightDrivingMinutes: Number(r.night_driving_minutes),
      complianceStatus: r.compliance_status,
    }));

    const ruleRow = alertRulesRes.rows[0];
    const alertRules: AlertRulesConfig = ruleRow
      ? {
          speedThreshold: Number(ruleRow.speed_threshold_kmh),
          serviceHourStart: String(ruleRow.service_hour_start),
          serviceHourEnd: String(ruleRow.service_hour_end),
          idleStopLimitMin: Number(ruleRow.idle_stop_limit_min),
        }
      : { ...DEFAULT_ALERT_RULES };

    this.state = {
      users: usersRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        role: r.role,
        department: r.department,
        assignedVehicleIds: Array.isArray(r.assigned_vehicle_ids) ? r.assigned_vehicle_ids : [],
        avatar: r.avatar || undefined,
        phone: r.phone || undefined,
        passwordHash: r.password_hash || undefined,
      })),
      vehicles: normalizeVehiclesWithDivisions(vehicles),
      trackers: trackersRes.rows.map((r) => ({
        id: r.id,
        imei: r.imei,
        model: r.model,
        protocol: r.protocol,
        simNumber: r.sim_number,
        simOperator: r.sim_operator,
        status: r.status,
        batteryPct: Number(r.battery_pct),
        satellites: Number(r.satellites),
        lastPing: r.last_ping,
        vehicleId: r.vehicle_id || undefined,
        firmwareVersion: r.firmware_version,
      })),
      drivers: normalizeDriversWithAssignments(drivers, vehicles),
      driverAwards: awardsRes.rows.map((r) => ({
        id: r.id,
        monthKey: r.month_key,
        monthLabel: r.month_label,
        driverId: r.driver_id,
        driverName: r.driver_name,
        department: r.department,
        division: r.division,
        compositeScore: Number(r.composite_score),
        ecoScore: Number(r.eco_score),
        fuelEfficiencyL100km: Number(r.fuel_efficiency_l100km),
        violationsCount: Number(r.violations_count),
        totalDistanceKm: Number(r.total_distance_km),
        awardedBy: r.awarded_by,
        awardedAt: r.awarded_at,
        note: r.note || undefined,
      })),
      geofences: geofencesRes.rows.map((r) => r.payload as GeofenceZone),
      alerts: alertsRes.rows.map((r) => ({
        id: r.id,
        type: r.type,
        severity: r.severity,
        vehicleId: r.vehicle_id,
        vehiclePlate: r.vehicle_plate,
        title: r.title,
        titleAr: r.title_ar,
        message: r.message,
        messageAr: r.message_ar,
        timestamp: r.timestamp_label,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
        acknowledged: Boolean(r.acknowledged),
        speed: r.speed != null ? Number(r.speed) : undefined,
        threshold: r.threshold || undefined,
      })),
      alertRules,
      fuelRefills: fuelRefillsRes.rows.map((r) => ({
        id: r.id,
        vehicleId: r.vehicle_id,
        vehiclePlate: r.vehicle_plate,
        driverName: r.driver_name,
        stationName: r.station_name,
        litersAdded: Number(r.liters_added),
        unitPriceMad: Number(r.unit_price_mad),
        totalCostMad: Number(r.total_cost_mad),
        date: r.refill_date,
        receiptNumber: r.receipt_number,
        fuelType: r.fuel_type,
      })),
      fuelIncidents: fuelIncidentsRes.rows.map((r) => ({
        id: r.id,
        vehiclePlate: r.vehicle_plate,
        driverName: r.driver_name,
        dropLiters: Number(r.drop_liters),
        time: r.incident_time,
        location: r.location,
        status: r.status,
      })),
      telemetryPoints: [],
      etaLinks: etaRes.rows.map((r) => ({
        id: r.id,
        token: r.token,
        vehicleId: r.vehicle_id,
        customerName: r.customer_name,
        destinationAddress: r.destination_address,
        orderReference: r.order_reference,
        etaMinutes: Number(r.eta_minutes),
        expiresAt: new Date(r.expires_at).toISOString(),
        pinHash: r.pin_hash || undefined,
        status: r.status,
        viewsCount: Number(r.views_count),
        createdBy: r.created_by,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      auditLogs: auditRes.rows.map((r) => ({
        id: String(r.id),
        actorUserId: r.actor_user_id || undefined,
        actorEmail: r.actor_email || undefined,
        actorRole: r.actor_role || undefined,
        action: r.action,
        resourceType: r.resource_type,
        resourceId: r.resource_id || undefined,
        metadata: r.metadata || {},
        createdAt: new Date(r.created_at).toISOString(),
      })),
    };
  }

  private async replaceAllPostgres(seed: PersistedFleetState): Promise<void> {
    if (!this.pool) return;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'TRUNCATE TABLE driver_vehicle_assignments, driver_awards, telemetry_points, alerts, alert_rules, fuel_refills, fuel_incidents, geofence_zones, vehicles, trackers, drivers, users, eta_share_links, divisions, departments RESTART IDENTITY CASCADE'
      );

      // Populate normalized departments & divisions catalogs
      const uniqueDepts = new Set<string>();
      const uniqueDivisions = new Set<string>();
      for (const v of seed.vehicles) {
        if (v.department) uniqueDepts.add(v.department);
        if (v.department && v.division) uniqueDivisions.add(`${v.department}||${v.division}`);
      }
      for (const dept of uniqueDepts) {
        const deptId = `dept-${dept.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
        await client.query(
          `INSERT INTO departments (id, name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`,
          [deptId, dept]
        );
      }
      for (const combo of uniqueDivisions) {
        const [deptName, divName] = combo.split('||');
        const divId = `div-${combo.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
        await client.query(
          `INSERT INTO divisions (id, department_name, name) VALUES ($1, $2, $3) ON CONFLICT (department_name, name) DO NOTHING`,
          [divId, deptName, divName]
        );
      }

      for (const u of seed.users) {
        await client.query(
          `INSERT INTO users (id, name, email, role, department, assigned_vehicle_ids, avatar, phone, password_hash)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)`,
          [
            u.id,
            u.name,
            u.email,
            u.role,
            u.department,
            JSON.stringify(u.assignedVehicleIds || []),
            u.avatar || null,
            u.phone || null,
            u.passwordHash || null,
          ]
        );
      }

      for (const t of seed.trackers) {
        await client.query(
          `INSERT INTO trackers (id, imei, model, protocol, sim_number, sim_operator, status, battery_pct, satellites, last_ping, vehicle_id, firmware_version)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            t.id,
            t.imei,
            t.model,
            t.protocol,
            t.simNumber,
            t.simOperator,
            t.status,
            t.batteryPct,
            t.satellites,
            t.lastPing,
            t.vehicleId || null,
            t.firmwareVersion,
          ]
        );
      }

      for (const v of seed.vehicles) {
        await client.query(
          `INSERT INTO vehicles (
             id, plate, plate_code, brand, model, year, type, department, division, fleet_group,
             status, tracker_id, assigned_manager_id, assigned_viewer_ids, assigned_driver,
             fuel_level_pct, speed_kmh, latitude, longitude, heading_deg, last_update,
             odometer_km, ignition, battery_level_pct, battery_voltage, today_distance_km,
             current_location_name, immobilizer_active, eco_score, temp_celsius
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
             $11, $12, $13, $14::jsonb, $15::jsonb,
             $16, $17, $18, $19, $20, $21,
             $22, $23, $24, $25, $26,
             $27, $28, $29, $30
           )`,
          [
            v.id,
            v.plate,
            v.plateCode,
            v.brand,
            v.model,
            v.year,
            v.type,
            v.department,
            v.division || null,
            v.fleetGroup || null,
            v.status,
            v.trackerId || null,
            v.assignedManagerId || null,
            JSON.stringify(v.assignedViewerIds || []),
            v.assignedDriver ? JSON.stringify(v.assignedDriver) : null,
            v.fuelLevelPct,
            v.speedKmH,
            v.latitude,
            v.longitude,
            v.headingDeg,
            v.lastUpdate,
            v.odometerKm,
            v.ignition,
            v.batteryLevelPct,
            v.batteryVoltage,
            v.todayDistanceKm,
            v.currentLocationName,
            v.immobilizerActive,
            v.ecoScore ?? null,
            v.tempCelsius ?? null,
          ]
        );
      }

      for (const d of seed.drivers) {
        const ids = getDriverAssignedVehicleIds(d);
        await client.query(
          `INSERT INTO drivers (
             id, name, cin, phone, license_number, license_category, license_expiry,
             medical_checkup_date, status, department, division, assigned_vehicle_id,
             assigned_vehicle_ids, avatar, eco_score, safety_score, fuel_efficiency_l100km,
             harsh_braking_count, rapid_accel_count, speeding_incidents_count,
             total_distance_km, ranking, driving_hours_today_minutes, max_daily_hours_minutes,
             weekly_driving_hours_minutes, max_weekly_hours_minutes, current_shift_started_at,
             continuous_driving_minutes, rest_hours_today_minutes, night_driving_minutes, compliance_status
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7,
             $8, $9, $10, $11, $12,
             $13::jsonb, $14, $15, $16, $17,
             $18, $19, $20,
             $21, $22, $23, $24,
             $25, $26, $27,
             $28, $29, $30, $31
           )`,
          [
            d.id,
            d.name,
            d.cin,
            d.phone,
            d.licenseNumber,
            d.licenseCategory,
            d.licenseExpiry,
            d.medicalCheckupDate,
            d.status,
            d.department,
            d.division || null,
            d.assignedVehicleId || null,
            JSON.stringify(ids),
            d.avatar || null,
            d.ecoScore,
            d.safetyScore,
            d.fuelEfficiencyL100km,
            d.harshBrakingCount,
            d.rapidAccelCount,
            d.speedingIncidentsCount,
            d.totalDistanceKm,
            d.ranking,
            d.drivingHoursTodayMinutes,
            d.maxDailyHoursMinutes,
            d.weeklyDrivingHoursMinutes,
            d.maxWeeklyHoursMinutes,
            d.currentShiftStartedAt,
            d.continuousDrivingMinutes,
            d.restHoursTodayMinutes,
            d.nightDrivingMinutes,
            d.complianceStatus,
          ]
        );

        for (const vid of ids) {
          if (seed.vehicles.some((v) => v.id === vid)) {
            await client.query(
              `INSERT INTO driver_vehicle_assignments (driver_id, vehicle_id, is_active)
               VALUES ($1, $2, $3)
               ON CONFLICT (driver_id, vehicle_id) DO UPDATE SET is_active = EXCLUDED.is_active`,
              [d.id, vid, d.assignedVehicleId === vid]
            );
          }
        }
      }

      for (const award of seed.driverAwards) {
        await client.query(
          `INSERT INTO driver_awards (
             id, month_key, month_label, driver_id, driver_name, department, division,
             composite_score, eco_score, fuel_efficiency_l100km, violations_count, total_distance_km,
             awarded_by, awarded_at, note
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            award.id,
            award.monthKey,
            award.monthLabel,
            award.driverId,
            award.driverName,
            award.department,
            award.division,
            award.compositeScore,
            award.ecoScore,
            award.fuelEfficiencyL100km,
            award.violationsCount,
            award.totalDistanceKm,
            award.awardedBy,
            award.awardedAt,
            award.note || null,
          ]
        );
      }

      for (const g of seed.geofences) {
        await client.query(
          `INSERT INTO geofence_zones (id, name, name_ar, type, color, payload, active)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
          [g.id, g.name, g.nameAr, g.type, g.color, JSON.stringify(g), g.active ?? true]
        );
      }

      for (const a of seed.alerts) {
        await client.query(
          `INSERT INTO alerts (
             id, type, severity, vehicle_id, vehicle_plate, title, title_ar, message, message_ar,
             timestamp_label, latitude, longitude, acknowledged, speed, threshold
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            a.id,
            a.type,
            a.severity,
            a.vehicleId,
            a.vehiclePlate,
            a.title,
            a.titleAr,
            a.message,
            a.messageAr,
            a.timestamp,
            a.latitude,
            a.longitude,
            a.acknowledged,
            a.speed ?? null,
            a.threshold ?? null,
          ]
        );
      }

      await client.query(
        `INSERT INTO alert_rules (id, speed_threshold_kmh, service_hour_start, service_hour_end, idle_stop_limit_min)
         VALUES ('default', $1, $2, $3, $4)`,
        [
          seed.alertRules.speedThreshold,
          seed.alertRules.serviceHourStart,
          seed.alertRules.serviceHourEnd,
          seed.alertRules.idleStopLimitMin,
        ]
      );

      for (const refill of seed.fuelRefills) {
        await client.query(
          `INSERT INTO fuel_refills (
             id, vehicle_id, vehicle_plate, driver_name, station_name,
             liters_added, unit_price_mad, total_cost_mad, refill_date, receipt_number, fuel_type
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            refill.id,
            refill.vehicleId,
            refill.vehiclePlate,
            refill.driverName,
            refill.stationName,
            refill.litersAdded,
            refill.unitPriceMad,
            refill.totalCostMad,
            refill.date,
            refill.receiptNumber,
            refill.fuelType,
          ]
        );
      }

      for (const inc of seed.fuelIncidents) {
        await client.query(
          `INSERT INTO fuel_incidents (id, vehicle_plate, driver_name, drop_liters, incident_time, location, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [inc.id, inc.vehiclePlate, inc.driverName, inc.dropLiters, inc.time, inc.location, inc.status]
        );
      }

      for (const pt of seed.telemetryPoints) {
        await client.query(
          `INSERT INTO telemetry_points (
             vehicle_id, traccar_device_id, latitude, longitude, speed_kmh, heading_deg,
             ignition, fuel_level_pct, battery_voltage, geom, recorded_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, ST_SetSRID(ST_MakePoint($4, $3), 4326), $10)`,
          [
            pt.vehicleId,
            pt.traccarDeviceId ?? null,
            pt.latitude,
            pt.longitude,
            pt.speedKmH,
            pt.headingDeg,
            pt.ignition,
            pt.fuelLevelPct ?? null,
            pt.batteryVoltage ?? null,
            pt.recordedAt,
          ]
        );
      }

      for (const eta of seed.etaLinks) {
        await client.query(
          `INSERT INTO eta_share_links (
             id, token, vehicle_id, customer_name, destination_address, order_reference,
             eta_minutes, expires_at, pin_hash, status, views_count, created_by
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            eta.id,
            eta.token,
            eta.vehicleId,
            eta.customerName,
            eta.destinationAddress,
            eta.orderReference,
            eta.etaMinutes,
            eta.expiresAt,
            eta.pinHash || null,
            eta.status,
            eta.viewsCount,
            eta.createdBy,
          ]
        );
      }

      for (const log of seed.auditLogs) {
        await client.query(
          `INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, resource_type, resource_id, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
          [
            log.actorUserId || null,
            log.actorEmail || null,
            log.actorRole || null,
            log.action,
            log.resourceType,
            log.resourceId || null,
            JSON.stringify(log.metadata || {}),
          ]
        );
      }

      await client.query('COMMIT');
      this.state = seed;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  getUsers(): StoredUser[] {
    return this.state.users;
  }

  getPublicUsers(): User[] {
    return this.state.users.map(sanitizeUser);
  }

  findUserByEmail(email: string): StoredUser | undefined {
    return this.state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  findUserById(id: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  hasAnyUserPassword(): boolean {
    return this.state.users.some((u) => Boolean(u.passwordHash));
  }

  async setUserPasswordHash(userId: string, passwordHash: string): Promise<void> {
    this.state.users = this.state.users.map((u) =>
      u.id === userId ? { ...u, passwordHash } : u
    );
    if (this.pool) {
      await this.pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
        passwordHash,
        userId,
      ]);
    }
  }

  async addUser(newUser: StoredUser): Promise<User> {
    this.state.users = [...this.state.users, newUser];
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO users (id, name, email, role, department, assigned_vehicle_ids, avatar, phone, password_hash)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)`,
        [
          newUser.id,
          newUser.name,
          newUser.email,
          newUser.role,
          newUser.department,
          JSON.stringify(newUser.assignedVehicleIds || []),
          newUser.avatar || null,
          newUser.phone || null,
          newUser.passwordHash || null,
        ]
      );
    }
    return sanitizeUser(newUser);
  }

  getVehiclesForUser(user: User): Vehicle[] {
    if (user.role === 'admin') return this.state.vehicles;
    const allowedIds = new Set(user.assignedVehicleIds || []);
    return this.state.vehicles.filter(
      (v) =>
        allowedIds.has(v.id) ||
        v.assignedManagerId === user.id ||
        (v.assignedViewerIds || []).includes(user.id)
    );
  }

  getAllVehicles(): Vehicle[] {
    return this.state.vehicles;
  }

  getTrackers(): Tracker[] {
    return this.state.trackers;
  }

  getGeofences(): GeofenceZone[] {
    return this.state.geofences;
  }

  getAlertsForUser(user: User): AlertNotification[] {
    if (user.role === 'admin') return this.state.alerts;
    const visibleVehIds = new Set(this.getVehiclesForUser(user).map((v) => v.id));
    return this.state.alerts.filter((a) => visibleVehIds.has(a.vehicleId));
  }

  getAlertRules(): AlertRulesConfig {
    return this.state.alertRules;
  }

  async saveAlertRules(rules: AlertRulesConfig, actorUserId: string): Promise<AlertRulesConfig> {
    this.state.alertRules = {
      speedThreshold: Number(rules.speedThreshold) || 100,
      serviceHourStart: rules.serviceHourStart || '07:30',
      serviceHourEnd: rules.serviceHourEnd || '18:30',
      idleStopLimitMin: Number(rules.idleStopLimitMin) || 30,
    };
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO alert_rules (id, speed_threshold_kmh, service_hour_start, service_hour_end, idle_stop_limit_min, updated_by, updated_at)
         VALUES ('default', $1, $2, $3, $4, $5, NOW())
         ON CONFLICT (id) DO UPDATE SET
           speed_threshold_kmh = EXCLUDED.speed_threshold_kmh,
           service_hour_start = EXCLUDED.service_hour_start,
           service_hour_end = EXCLUDED.service_hour_end,
           idle_stop_limit_min = EXCLUDED.idle_stop_limit_min,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()`,
        [
          this.state.alertRules.speedThreshold,
          this.state.alertRules.serviceHourStart,
          this.state.alertRules.serviceHourEnd,
          this.state.alertRules.idleStopLimitMin,
          actorUserId,
        ]
      );
    }
    return this.state.alertRules;
  }

  getFuelRefills(): FuelRefillRecord[] {
    return this.state.fuelRefills;
  }

  async addFuelRefill(record: FuelRefillRecord): Promise<FuelRefillRecord> {
    this.state.fuelRefills = [record, ...this.state.fuelRefills];
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO fuel_refills (
           id, vehicle_id, vehicle_plate, driver_name, station_name,
           liters_added, unit_price_mad, total_cost_mad, refill_date, receipt_number, fuel_type
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          record.id,
          record.vehicleId,
          record.vehiclePlate,
          record.driverName,
          record.stationName,
          record.litersAdded,
          record.unitPriceMad,
          record.totalCostMad,
          record.date,
          record.receiptNumber,
          record.fuelType,
        ]
      );
    }
    return record;
  }

  getFuelIncidents(): FuelIncidentRecord[] {
    return this.state.fuelIncidents;
  }

  async addFuelIncident(record: FuelIncidentRecord): Promise<FuelIncidentRecord> {
    this.state.fuelIncidents = [record, ...this.state.fuelIncidents];
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO fuel_incidents (id, vehicle_plate, driver_name, drop_liters, incident_time, location, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          record.id,
          record.vehiclePlate,
          record.driverName,
          record.dropLiters,
          record.time,
          record.location,
          record.status,
        ]
      );
    }
    return record;
  }

  async resolveFuelIncident(id: string): Promise<FuelIncidentRecord | undefined> {
    let target: FuelIncidentRecord | undefined;
    this.state.fuelIncidents = this.state.fuelIncidents.map((inc) => {
      if (inc.id === id) {
        target = { ...inc, status: 'investigated' };
        return target;
      }
      return inc;
    });
    if (this.pool && target) {
      await this.pool.query(
        `UPDATE fuel_incidents SET status = 'investigated' WHERE id = $1`,
        [id]
      );
    }
    return target;
  }

  getDrivers(): Driver[] {
    return this.state.drivers;
  }

  getDriverAwards(): DriverAward[] {
    return this.state.driverAwards;
  }

  getEtaLinks(): EtaShareRecord[] {
    return this.state.etaLinks;
  }

  getAuditLogs(): AuditLogRecord[] {
    return this.state.auditLogs;
  }

  async saveVehicle(v: Vehicle, isNew: boolean): Promise<Vehicle> {
    if (isNew) {
      this.state.vehicles = [v, ...this.state.vehicles];
    } else {
      this.state.vehicles = this.state.vehicles.map((item) => (item.id === v.id ? v : item));
    }
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO vehicles (
           id, plate, plate_code, brand, model, year, type, department, division, fleet_group,
           status, tracker_id, assigned_manager_id, assigned_viewer_ids, assigned_driver,
           fuel_level_pct, speed_kmh, latitude, longitude, heading_deg, last_update,
           odometer_km, ignition, battery_level_pct, battery_voltage, today_distance_km,
           current_location_name, immobilizer_active, eco_score, temp_celsius
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
           $11, $12, $13, $14::jsonb, $15::jsonb,
           $16, $17, $18, $19, $20, $21,
           $22, $23, $24, $25, $26,
           $27, $28, $29, $30
         )
         ON CONFLICT (id) DO UPDATE SET
           plate = EXCLUDED.plate,
           plate_code = EXCLUDED.plate_code,
           brand = EXCLUDED.brand,
           model = EXCLUDED.model,
           year = EXCLUDED.year,
           type = EXCLUDED.type,
           department = EXCLUDED.department,
           division = EXCLUDED.division,
           status = EXCLUDED.status,
           tracker_id = EXCLUDED.tracker_id,
           assigned_manager_id = EXCLUDED.assigned_manager_id,
           assigned_viewer_ids = EXCLUDED.assigned_viewer_ids,
           assigned_driver = EXCLUDED.assigned_driver,
           fuel_level_pct = EXCLUDED.fuel_level_pct,
           speed_kmh = EXCLUDED.speed_kmh,
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude,
           heading_deg = EXCLUDED.heading_deg,
           last_update = EXCLUDED.last_update,
           odometer_km = EXCLUDED.odometer_km,
           ignition = EXCLUDED.ignition,
           battery_level_pct = EXCLUDED.battery_level_pct,
           battery_voltage = EXCLUDED.battery_voltage,
           today_distance_km = EXCLUDED.today_distance_km,
           current_location_name = EXCLUDED.current_location_name,
           immobilizer_active = EXCLUDED.immobilizer_active,
           eco_score = EXCLUDED.eco_score,
           temp_celsius = EXCLUDED.temp_celsius,
           updated_at = NOW()`,
        [
          v.id,
          v.plate,
          v.plateCode,
          v.brand,
          v.model,
          v.year,
          v.type,
          v.department,
          v.division || null,
          v.fleetGroup || null,
          v.status,
          v.trackerId || null,
          v.assignedManagerId || null,
          JSON.stringify(v.assignedViewerIds || []),
          v.assignedDriver ? JSON.stringify(v.assignedDriver) : null,
          v.fuelLevelPct,
          v.speedKmH,
          v.latitude,
          v.longitude,
          v.headingDeg,
          v.lastUpdate,
          v.odometerKm,
          v.ignition,
          v.batteryLevelPct,
          v.batteryVoltage,
          v.todayDistanceKm,
          v.currentLocationName,
          v.immobilizerActive,
          v.ecoScore ?? null,
          v.tempCelsius ?? null,
        ]
      );
    }
    return v;
  }

  async deleteVehicle(vehicleId: string): Promise<void> {
    this.state.vehicles = this.state.vehicles.filter((v) => v.id !== vehicleId);
    this.state.trackers = this.state.trackers.map((t) =>
      t.vehicleId === vehicleId ? { ...t, vehicleId: undefined } : t
    );
    this.state.drivers = this.state.drivers.map((d) => {
      const ids = getDriverAssignedVehicleIds(d).filter((id) => id !== vehicleId);
      return {
        ...d,
        assignedVehicleIds: ids,
        assignedVehicleId: d.assignedVehicleId === vehicleId ? ids[0] : d.assignedVehicleId,
      };
    });

    if (this.pool) {
      await this.pool.query('DELETE FROM vehicles WHERE id = $1', [vehicleId]);
      await this.pool.query('UPDATE trackers SET vehicle_id = NULL WHERE vehicle_id = $1', [vehicleId]);
    }
  }

  async saveTracker(t: Tracker, isNew: boolean): Promise<Tracker> {
    if (isNew) {
      this.state.trackers = [t, ...this.state.trackers];
    } else {
      this.state.trackers = this.state.trackers.map((item) => (item.id === t.id ? t : item));
    }
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO trackers (id, imei, model, protocol, sim_number, sim_operator, status, battery_pct, satellites, last_ping, vehicle_id, firmware_version)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO UPDATE SET
           imei = EXCLUDED.imei,
           model = EXCLUDED.model,
           protocol = EXCLUDED.protocol,
           sim_number = EXCLUDED.sim_number,
           sim_operator = EXCLUDED.sim_operator,
           status = EXCLUDED.status,
           battery_pct = EXCLUDED.battery_pct,
           satellites = EXCLUDED.satellites,
           last_ping = EXCLUDED.last_ping,
           vehicle_id = EXCLUDED.vehicle_id,
           firmware_version = EXCLUDED.firmware_version`,
        [
          t.id,
          t.imei,
          t.model,
          t.protocol,
          t.simNumber,
          t.simOperator,
          t.status,
          t.batteryPct,
          t.satellites,
          t.lastPing,
          t.vehicleId || null,
          t.firmwareVersion,
        ]
      );
    }
    return t;
  }

  async deleteTracker(trackerId: string): Promise<void> {
    this.state.trackers = this.state.trackers.filter((t) => t.id !== trackerId);
    this.state.vehicles = this.state.vehicles.map((v) =>
      v.trackerId === trackerId ? { ...v, trackerId: undefined } : v
    );
    if (this.pool) {
      await this.pool.query('DELETE FROM trackers WHERE id = $1', [trackerId]);
      await this.pool.query('UPDATE vehicles SET tracker_id = NULL WHERE tracker_id = $1', [trackerId]);
    }
  }

  async bindTracker(trackerId: string, vehicleId: string): Promise<{ vehicles: Vehicle[]; trackers: Tracker[] }> {
    this.state.vehicles = this.state.vehicles.map((v) => {
      if (v.id === vehicleId) return { ...v, trackerId };
      if (v.trackerId === trackerId) return { ...v, trackerId: undefined };
      return v;
    });
    this.state.trackers = this.state.trackers.map((t) => {
      if (t.id === trackerId) return { ...t, vehicleId };
      if (t.vehicleId === vehicleId) return { ...t, vehicleId: undefined };
      return t;
    });

    if (this.pool) {
      await this.pool.query('UPDATE vehicles SET tracker_id = NULL WHERE tracker_id = $1', [trackerId]);
      await this.pool.query('UPDATE vehicles SET tracker_id = $1 WHERE id = $2', [trackerId, vehicleId]);
      await this.pool.query('UPDATE trackers SET vehicle_id = NULL WHERE vehicle_id = $1', [vehicleId]);
      await this.pool.query('UPDATE trackers SET vehicle_id = $1 WHERE id = $2', [vehicleId, trackerId]);
    }

    return { vehicles: this.state.vehicles, trackers: this.state.trackers };
  }

  async unbindTracker(targetId: string, isVehicleId = false): Promise<{ vehicles: Vehicle[]; trackers: Tracker[] }> {
    const targetVehicleId = isVehicleId
      ? targetId
      : this.state.trackers.find((t) => t.id === targetId)?.vehicleId ||
        this.state.vehicles.find((v) => v.trackerId === targetId)?.id;
    const targetTrackerId = isVehicleId
      ? this.state.vehicles.find((v) => v.id === targetId)?.trackerId
      : targetId;

    this.state.vehicles = this.state.vehicles.map((v) =>
      v.id === targetVehicleId || (targetTrackerId && v.trackerId === targetTrackerId)
        ? { ...v, trackerId: undefined }
        : v
    );
    this.state.trackers = this.state.trackers.map((t) =>
      t.id === targetTrackerId || (targetVehicleId && t.vehicleId === targetVehicleId)
        ? { ...t, vehicleId: undefined }
        : t
    );

    if (this.pool) {
      if (targetVehicleId) {
        await this.pool.query('UPDATE vehicles SET tracker_id = NULL WHERE id = $1', [targetVehicleId]);
        await this.pool.query('UPDATE trackers SET vehicle_id = NULL WHERE vehicle_id = $1', [targetVehicleId]);
      }
      if (targetTrackerId) {
        await this.pool.query('UPDATE trackers SET vehicle_id = NULL WHERE id = $1', [targetTrackerId]);
        await this.pool.query('UPDATE vehicles SET tracker_id = NULL WHERE tracker_id = $1', [targetTrackerId]);
      }
    }

    return { vehicles: this.state.vehicles, trackers: this.state.trackers };
  }

  async saveDriver(driver: Driver, isNew: boolean): Promise<Driver> {
    const normalized = normalizeDriversWithAssignments([driver], this.state.vehicles)[0];
    if (isNew) {
      this.state.drivers = [normalized, ...this.state.drivers];
    } else {
      this.state.drivers = this.state.drivers.map((d) => (d.id === normalized.id ? normalized : d));
    }

    if (this.pool) {
      await this.pool.query(
        `INSERT INTO drivers (
           id, name, cin, phone, license_number, license_category, license_expiry,
           medical_checkup_date, status, department, division, assigned_vehicle_id,
           assigned_vehicle_ids, avatar, eco_score, safety_score, fuel_efficiency_l100km,
           harsh_braking_count, rapid_accel_count, speeding_incidents_count,
           total_distance_km, ranking, driving_hours_today_minutes, max_daily_hours_minutes,
           weekly_driving_hours_minutes, max_weekly_hours_minutes, current_shift_started_at,
           continuous_driving_minutes, rest_hours_today_minutes, night_driving_minutes, compliance_status
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12,
           $13::jsonb, $14, $15, $16, $17,
           $18, $19, $20,
           $21, $22, $23, $24,
           $25, $26, $27,
           $28, $29, $30, $31
         )
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           cin = EXCLUDED.cin,
           phone = EXCLUDED.phone,
           license_number = EXCLUDED.license_number,
           license_category = EXCLUDED.license_category,
           license_expiry = EXCLUDED.license_expiry,
           medical_checkup_date = EXCLUDED.medical_checkup_date,
           status = EXCLUDED.status,
           department = EXCLUDED.department,
           division = EXCLUDED.division,
           assigned_vehicle_id = EXCLUDED.assigned_vehicle_id,
           assigned_vehicle_ids = EXCLUDED.assigned_vehicle_ids,
           updated_at = NOW()`,
        [
          normalized.id,
          normalized.name,
          normalized.cin,
          normalized.phone,
          normalized.licenseNumber,
          normalized.licenseCategory,
          normalized.licenseExpiry,
          normalized.medicalCheckupDate,
          normalized.status,
          normalized.department,
          normalized.division || null,
          normalized.assignedVehicleId || null,
          JSON.stringify(getDriverAssignedVehicleIds(normalized)),
          normalized.avatar || null,
          normalized.ecoScore,
          normalized.safetyScore,
          normalized.fuelEfficiencyL100km,
          normalized.harshBrakingCount,
          normalized.rapidAccelCount,
          normalized.speedingIncidentsCount,
          normalized.totalDistanceKm,
          normalized.ranking,
          normalized.drivingHoursTodayMinutes,
          normalized.maxDailyHoursMinutes,
          normalized.weeklyDrivingHoursMinutes,
          normalized.maxWeeklyHoursMinutes,
          normalized.currentShiftStartedAt,
          normalized.continuousDrivingMinutes,
          normalized.restHoursTodayMinutes,
          normalized.nightDrivingMinutes,
          normalized.complianceStatus,
        ]
      );
    }
    return normalized;
  }

  async assignDriverVehicles(
    driverId: string,
    vehicleIds: string[],
    activeVehicleId?: string
  ): Promise<{ drivers: Driver[]; vehicles: Vehicle[] }> {
    const synced = syncDriversAndVehiclesAssignment(
      this.state.drivers,
      this.state.vehicles,
      driverId,
      vehicleIds,
      activeVehicleId
    );
    this.state.drivers = synced.drivers;
    this.state.vehicles = synced.vehicles;

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        for (const d of synced.drivers) {
          const ids = getDriverAssignedVehicleIds(d);
          await client.query(
            `UPDATE drivers SET assigned_vehicle_id = $1, assigned_vehicle_ids = $2::jsonb, updated_at = NOW() WHERE id = $3`,
            [d.assignedVehicleId || null, JSON.stringify(ids), d.id]
          );
          await client.query('DELETE FROM driver_vehicle_assignments WHERE driver_id = $1', [d.id]);
          for (const vid of ids) {
            await client.query(
              `INSERT INTO driver_vehicle_assignments (driver_id, vehicle_id, is_active)
               VALUES ($1, $2, $3)
               ON CONFLICT (driver_id, vehicle_id) DO UPDATE SET is_active = EXCLUDED.is_active`,
              [d.id, vid, d.assignedVehicleId === vid]
            );
          }
        }
        for (const v of synced.vehicles) {
          await client.query(
            `UPDATE vehicles SET assigned_driver = $1::jsonb, updated_at = NOW() WHERE id = $2`,
            [v.assignedDriver ? JSON.stringify(v.assignedDriver) : null, v.id]
          );
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
    return synced;
  }

  async saveAward(award: DriverAward): Promise<DriverAward[]> {
    const filtered = this.state.driverAwards.filter((item) => item.monthKey !== award.monthKey);
    this.state.driverAwards = [award, ...filtered];

    if (this.pool) {
      await this.pool.query(
        `INSERT INTO driver_awards (
           id, month_key, month_label, driver_id, driver_name, department, division,
           composite_score, eco_score, fuel_efficiency_l100km, violations_count, total_distance_km,
           awarded_by, awarded_at, note
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         ON CONFLICT (month_key) DO UPDATE SET
           id = EXCLUDED.id,
           driver_id = EXCLUDED.driver_id,
           driver_name = EXCLUDED.driver_name,
           department = EXCLUDED.department,
           division = EXCLUDED.division,
           composite_score = EXCLUDED.composite_score,
           eco_score = EXCLUDED.eco_score,
           fuel_efficiency_l100km = EXCLUDED.fuel_efficiency_l100km,
           violations_count = EXCLUDED.violations_count,
           total_distance_km = EXCLUDED.total_distance_km,
           awarded_by = EXCLUDED.awarded_by,
           awarded_at = EXCLUDED.awarded_at,
           note = EXCLUDED.note`,
        [
          award.id,
          award.monthKey,
          award.monthLabel,
          award.driverId,
          award.driverName,
          award.department,
          award.division,
          award.compositeScore,
          award.ecoScore,
          award.fuelEfficiencyL100km,
          award.violationsCount,
          award.totalDistanceKm,
          award.awardedBy,
          award.awardedAt,
          award.note || null,
        ]
      );
    }
    return this.state.driverAwards;
  }

  async saveGeofence(zone: GeofenceZone, isNew: boolean): Promise<GeofenceZone> {
    if (isNew) {
      this.state.geofences = [zone, ...this.state.geofences];
    } else {
      this.state.geofences = this.state.geofences.map((z) => (z.id === zone.id ? zone : z));
    }
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO geofence_zones (id, name, name_ar, type, color, payload, active)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           name_ar = EXCLUDED.name_ar,
           type = EXCLUDED.type,
           color = EXCLUDED.color,
           payload = EXCLUDED.payload,
           active = EXCLUDED.active`,
        [zone.id, zone.name, zone.nameAr, zone.type, zone.color, JSON.stringify(zone), zone.active ?? true]
      );
    }
    return zone;
  }

  async deleteGeofence(id: string): Promise<void> {
    this.state.geofences = this.state.geofences.filter((z) => z.id !== id);
    if (this.pool) {
      await this.pool.query('DELETE FROM geofence_zones WHERE id = $1', [id]);
    }
  }

  async addAlert(alert: AlertNotification): Promise<AlertNotification> {
    if (this.state.alerts.some((a) => a.id === alert.id)) {
      return alert;
    }
    this.state.alerts = [alert, ...this.state.alerts].slice(0, 250);
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO alerts (
           id, type, severity, vehicle_id, vehicle_plate, title, title_ar, message, message_ar,
           timestamp_label, latitude, longitude, acknowledged, speed, threshold
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         ON CONFLICT (id) DO NOTHING`,
        [
          alert.id,
          alert.type,
          alert.severity,
          alert.vehicleId,
          alert.vehiclePlate,
          alert.title,
          alert.titleAr,
          alert.message,
          alert.messageAr,
          alert.timestamp,
          alert.latitude,
          alert.longitude,
          alert.acknowledged,
          alert.speed ?? null,
          alert.threshold ?? null,
        ]
      );
    }
    return alert;
  }

  async acknowledgeAlert(alertId: string, actorUserId: string): Promise<AlertNotification | undefined> {
    let target: AlertNotification | undefined;
    this.state.alerts = this.state.alerts.map((a) => {
      if (a.id === alertId) {
        target = { ...a, acknowledged: true };
        return target;
      }
      return a;
    });
    if (this.pool && target) {
      await this.pool.query(
        'UPDATE alerts SET acknowledged = TRUE, acknowledged_by = $1 WHERE id = $2',
        [actorUserId, alertId]
      );
    }
    return target;
  }

  async recordTelemetryPoint(point: TelemetryPointRecord): Promise<void> {
    this.state.telemetryPoints = [point, ...this.state.telemetryPoints].slice(0, 1000);
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO telemetry_points (
           vehicle_id, traccar_device_id, latitude, longitude, speed_kmh, heading_deg,
           ignition, fuel_level_pct, battery_voltage, geom, recorded_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, ST_SetSRID(ST_MakePoint($4, $3), 4326), $10)`,
        [
          point.vehicleId,
          point.traccarDeviceId ?? null,
          point.latitude,
          point.longitude,
          point.speedKmH,
          point.headingDeg,
          point.ignition,
          point.fuelLevelPct ?? null,
          point.batteryVoltage ?? null,
          point.recordedAt,
        ]
      );
    }
  }

  async createEtaLink(link: EtaShareRecord): Promise<EtaShareRecord> {
    this.state.etaLinks = [link, ...this.state.etaLinks];
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO eta_share_links (
           id, token, vehicle_id, customer_name, destination_address, order_reference,
           eta_minutes, expires_at, pin_hash, status, views_count, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          link.id,
          link.token,
          link.vehicleId,
          link.customerName,
          link.destinationAddress,
          link.orderReference,
          link.etaMinutes,
          link.expiresAt,
          link.pinHash || null,
          link.status,
          link.viewsCount,
          link.createdBy,
        ]
      );
    }
    return link;
  }

  async findEtaByToken(token: string): Promise<EtaShareRecord | undefined> {
    return this.state.etaLinks.find((item) => item.token === token);
  }

  async incrementEtaView(token: string): Promise<void> {
    this.state.etaLinks = this.state.etaLinks.map((item) =>
      item.token === token ? { ...item, viewsCount: item.viewsCount + 1 } : item
    );
    if (this.pool) {
      await this.pool.query('UPDATE eta_share_links SET views_count = views_count + 1 WHERE token = $1', [token]);
    }
  }

  async appendAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>): Promise<void> {
    const record: AuditLogRecord = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    this.state.auditLogs = [record, ...this.state.auditLogs].slice(0, 500);
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          record.actorUserId || null,
          record.actorEmail || null,
          record.actorRole || null,
          record.action,
          record.resourceType,
          record.resourceId || null,
          JSON.stringify(record.metadata || {}),
        ]
      );
    }
  }

  async purgeExpiredTelemetryCNDP(): Promise<number> {
    const sixMonthsAgo = Date.now() - 180 * 24 * 60 * 60 * 1000;
    const before = this.state.telemetryPoints.length;
    this.state.telemetryPoints = this.state.telemetryPoints.filter(
      (p) => new Date(p.recordedAt).getTime() >= sixMonthsAgo
    );
    const removedMemory = before - this.state.telemetryPoints.length;

    if (this.pool) {
      const res = await this.pool.query(
        `DELETE FROM telemetry_points WHERE recorded_at < NOW() - INTERVAL '6 months'`
      );
      return res.rowCount || 0;
    }
    return removedMemory;
  }

  async resetDemoData(): Promise<PersistedFleetState> {
    const existingHashes = new Map(this.state.users.map((u) => [u.id, u.passwordHash]));
    const seed = createSeedState();
    seed.users = seed.users.map((u) => ({ ...u, passwordHash: existingHashes.get(u.id) }));

    if (this.pool) {
      await this.replaceAllPostgres(seed);
    } else {
      this.state = seed;
    }
    return this.state;
  }

  async close(): Promise<void> {
    await this.pool?.end();
  }
}

export const fleetDb = new FleetDatabase();
