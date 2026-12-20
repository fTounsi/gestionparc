-- FlotteMaestro Core Enterprise Schema (PostgreSQL 16 + PostGIS)
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'viewer')),
  department TEXT NOT NULL,
  assigned_vehicle_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  avatar TEXT,
  phone TEXT,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS divisions (
  id TEXT PRIMARY KEY,
  department_name TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE(department_name, name)
);

CREATE TABLE IF NOT EXISTS trackers (
  id TEXT PRIMARY KEY,
  imei TEXT UNIQUE NOT NULL,
  model TEXT NOT NULL,
  protocol TEXT NOT NULL,
  sim_number TEXT NOT NULL,
  sim_operator TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('online', 'offline', 'standby')),
  battery_pct NUMERIC(5, 2) NOT NULL DEFAULT 100,
  satellites INTEGER NOT NULL DEFAULT 0,
  last_ping TEXT NOT NULL DEFAULT 'Just now',
  vehicle_id TEXT,
  traccar_device_id INTEGER,
  firmware_version TEXT NOT NULL DEFAULT 'v1.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  plate TEXT NOT NULL,
  plate_code TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL,
  type TEXT NOT NULL,
  department TEXT NOT NULL,
  division TEXT,
  fleet_group TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'maintenance', 'stopped', 'idle', 'offline')),
  tracker_id TEXT REFERENCES trackers(id) ON DELETE SET NULL,
  traccar_device_id INTEGER,
  assigned_manager_id TEXT,
  assigned_viewer_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_driver JSONB,
  fuel_level_pct NUMERIC(5, 2) NOT NULL DEFAULT 80,
  speed_kmh NUMERIC(6, 2) NOT NULL DEFAULT 0,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  heading_deg DOUBLE PRECISION NOT NULL DEFAULT 0,
  last_update TEXT NOT NULL DEFAULT 'Just now',
  odometer_km NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ignition BOOLEAN NOT NULL DEFAULT FALSE,
  battery_level_pct NUMERIC(5, 2) NOT NULL DEFAULT 100,
  battery_voltage NUMERIC(5, 2) NOT NULL DEFAULT 24.0,
  today_distance_km NUMERIC(10, 2) NOT NULL DEFAULT 0,
  current_location_name TEXT NOT NULL DEFAULT '',
  immobilizer_active BOOLEAN NOT NULL DEFAULT FALSE,
  eco_score INTEGER DEFAULT 90,
  temp_celsius DOUBLE PRECISION,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cin TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  license_number TEXT NOT NULL,
  license_category TEXT NOT NULL,
  license_expiry TEXT NOT NULL,
  medical_checkup_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('driving', 'rest', 'on_break', 'off_duty')),
  department TEXT NOT NULL,
  division TEXT,
  assigned_vehicle_id TEXT,
  assigned_vehicle_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  avatar TEXT,
  eco_score INTEGER NOT NULL DEFAULT 85,
  safety_score INTEGER NOT NULL DEFAULT 85,
  fuel_efficiency_l100km NUMERIC(6, 2) NOT NULL DEFAULT 28.0,
  harsh_braking_count INTEGER NOT NULL DEFAULT 0,
  rapid_accel_count INTEGER NOT NULL DEFAULT 0,
  speeding_incidents_count INTEGER NOT NULL DEFAULT 0,
  total_distance_km NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ranking INTEGER NOT NULL DEFAULT 1,
  driving_hours_today_minutes INTEGER NOT NULL DEFAULT 0,
  max_daily_hours_minutes INTEGER NOT NULL DEFAULT 540,
  weekly_driving_hours_minutes INTEGER NOT NULL DEFAULT 0,
  max_weekly_hours_minutes INTEGER NOT NULL DEFAULT 2640,
  current_shift_started_at TEXT NOT NULL DEFAULT '08:00',
  continuous_driving_minutes INTEGER NOT NULL DEFAULT 0,
  rest_hours_today_minutes INTEGER NOT NULL DEFAULT 0,
  night_driving_minutes INTEGER NOT NULL DEFAULT 0,
  compliance_status TEXT NOT NULL DEFAULT 'compliant',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS driver_vehicle_assignments (
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (driver_id, vehicle_id)
);

CREATE TABLE IF NOT EXISTS driver_awards (
  id TEXT PRIMARY KEY,
  month_key TEXT UNIQUE NOT NULL,
  month_label TEXT NOT NULL,
  driver_id TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  department TEXT NOT NULL,
  division TEXT NOT NULL,
  composite_score NUMERIC(5, 2) NOT NULL,
  eco_score INTEGER NOT NULL,
  fuel_efficiency_l100km NUMERIC(6, 2) NOT NULL,
  violations_count INTEGER NOT NULL DEFAULT 0,
  total_distance_km NUMERIC(12, 2) NOT NULL,
  awarded_by TEXT NOT NULL,
  awarded_at TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS geofence_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('allowed', 'restricted', 'depot')),
  color TEXT NOT NULL,
  payload JSONB NOT NULL,
  geom GEOMETRY(Geometry, 4326),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_geofence_zones_geom ON geofence_zones USING GIST (geom);

CREATE TABLE IF NOT EXISTS telemetry_points (
  id BIGSERIAL PRIMARY KEY,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  traccar_device_id INTEGER,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 0,
  heading_deg DOUBLE PRECISION NOT NULL DEFAULT 0,
  ignition BOOLEAN NOT NULL DEFAULT FALSE,
  fuel_level_pct DOUBLE PRECISION,
  battery_voltage DOUBLE PRECISION,
  geom GEOMETRY(Point, 4326),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_telemetry_points_veh_time ON telemetry_points (vehicle_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'warning', 'info')),
  vehicle_id TEXT NOT NULL,
  vehicle_plate TEXT NOT NULL,
  title TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  message TEXT NOT NULL,
  message_ar TEXT NOT NULL,
  timestamp_label TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_by TEXT,
  speed DOUBLE PRECISION,
  threshold TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS eta_share_links (
  id TEXT PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  vehicle_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  destination_address TEXT NOT NULL,
  order_reference TEXT NOT NULL,
  eta_minutes INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  pin_hash TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'revoked')),
  views_count INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id TEXT,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS alert_rules (
  id TEXT PRIMARY KEY,
  speed_threshold_kmh INTEGER NOT NULL DEFAULT 100,
  service_hour_start TEXT NOT NULL DEFAULT '07:30',
  service_hour_end TEXT NOT NULL DEFAULT '18:30',
  idle_stop_limit_min INTEGER NOT NULL DEFAULT 30,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fuel_refills (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT NOT NULL,
  vehicle_plate TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  station_name TEXT NOT NULL,
  liters_added NUMERIC(8, 2) NOT NULL,
  unit_price_mad NUMERIC(8, 2) NOT NULL,
  total_cost_mad NUMERIC(10, 2) NOT NULL,
  refill_date TEXT NOT NULL,
  receipt_number TEXT NOT NULL,
  fuel_type TEXT NOT NULL DEFAULT 'Gasoil 10ppm',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fuel_refills_vehicle ON fuel_refills (vehicle_id, created_at DESC);

CREATE TABLE IF NOT EXISTS fuel_incidents (
  id TEXT PRIMARY KEY,
  vehicle_plate TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  drop_liters NUMERIC(8, 2) NOT NULL,
  incident_time TEXT NOT NULL,
  location TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('critical', 'investigated', 'flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

