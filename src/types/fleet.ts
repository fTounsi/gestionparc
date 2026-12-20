export type UserRole = 'admin' | 'manager' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  assignedVehicleIds: string[];
  avatar?: string;
  phone?: string;
}

export type VehicleType = 'truck' | 'sedan' | 'suv' | 'van' | 'pickup' | 'machinery';
export type VehicleStatus = 'active' | 'maintenance' | 'stopped' | 'idle' | 'offline';

export interface Vehicle {
  id: string;
  plate: string; // "12345 | أ | 1" or Moroccan standard
  plateCode: string; // "12345-A-1" as shown in the screenshot
  brand: string;
  model: string;
  year: number;
  type: VehicleType;
  department: string;
  division?: string;
  fleetGroup?: string;
  status: VehicleStatus; // active (moving), idle, stopped, offline
  trackerId?: string;
  assignedManagerId?: string;
  assignedViewerIds: string[];
  assignedDriver?: {
    name: string;
    cin: string;
    phone: string;
    avatar?: string;
  };
  fuelLevelPct: number;
  speedKmH: number;
  latitude: number;
  longitude: number;
  headingDeg: number;
  lastUpdate: string;
  odometerKm: number;
  ignition: boolean;
  batteryLevelPct: number;
  batteryVoltage: number;
  todayDistanceKm: number;
  currentLocationName: string;
  immobilizerActive: boolean; // Remote engine cut-off
  ecoScore?: number;
  tempCelsius?: number; // for reefer trucks
}

export type TrackerProtocol = 'Teltonika TCP' | 'GT06 / Concox' | 'Queclink' | 'Ruptela';
export type TrackerStatus = 'online' | 'offline' | 'standby';

export interface Tracker {
  id: string;
  imei: string;
  model: string;
  protocol: TrackerProtocol;
  simNumber: string;
  simOperator: 'Maroc Telecom' | 'Orange Maroc' | 'inwi';
  status: TrackerStatus;
  batteryPct: number;
  satellites: number;
  lastPing: string;
  vehicleId?: string;
  firmwareVersion: string;
}

export type AlertType = 'overspeed' | 'geofence_exit' | 'geofence_entry' | 'off_hours' | 'prolonged_stop' | 'power_cut' | 'immobilizer_engaged' | 'maintenance_due' | 'rse_fatigue';
export type AlertSeverity = 'critical' | 'warning' | 'info';

export interface AlertNotification {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  vehicleId: string;
  vehiclePlate: string;
  title: string;
  titleAr: string;
  message: string;
  messageAr: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  acknowledged: boolean;
  speed?: number;
  threshold?: string;
}

export type GeofenceRuleType = 'must_stay_inside' | 'forbidden_to_enter' | 'monitored_all';

export type GeofenceScopeType = 'city' | 'region' | 'custom';

export interface GeoJSONPolygonGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][]; // RFC 7946 [lng, lat] rings
}

export interface GeoJSONGeofenceFeature {
  type: 'Feature';
  properties: {
    id: string;
    name: string;
    nameAr?: string;
    scopeType: GeofenceScopeType;
    adminLevel: 'city' | 'region' | 'custom';
    regionName?: string;
    speedLimitKmH?: number;
    ruleType?: GeofenceRuleType;
  };
  geometry: GeoJSONPolygonGeometry;
}

export interface GeofenceZone {
  id: string;
  name: string;
  nameAr: string;
  type: 'allowed' | 'restricted' | 'depot';
  color: string;
  coordinates: [number, number][]; // [lat, lng] array for Leaflet polygon
  multiPolygons?: [number, number][][]; // Multiple city/region polygons when multi-selecting cities or regions
  geoJsonFeature?: GeoJSONGeofenceFeature; // RFC 7946 GeoJSON Feature mapped from selected Moroccan city/region
  description: string;
  descriptionAr: string;
  center?: [number, number]; // [lat, lng]
  radiusMeters?: number; // For circle geofences
  shapeType?: 'circle' | 'polygon';
  scopeType?: GeofenceScopeType; // 'city' | 'region' | 'custom'
  selectedCities?: string[]; // IDs or names of selected Moroccan cities
  selectedRegions?: string[]; // IDs or names of selected Moroccan regions
  speedLimitKmH?: number;
  assignedVehicleIds?: string[]; // IDs of vehicles affected by this geofence
  ruleType?: GeofenceRuleType; // 'must_stay_inside' (cannot leave) | 'forbidden_to_enter' (no-go zone) | 'monitored_all'
  notifyOnExit?: boolean;
  notifyOnEntry?: boolean;
  notifyOnSpeeding?: boolean;
  active?: boolean;
  city?: string;
}

export interface TripPoint {
  lat: number;
  lng: number;
  speed: number;
  time: string;
  ignition: boolean;
}

export interface TripHistory {
  id: string;
  vehicleId: string;
  date: string;
  startAddress: string;
  endAddress: string;
  distanceKm: number;
  durationMinutes: number;
  maxSpeedKmH: number;
  averageSpeedKmH: number;
  stopsCount: number;
  fuelConsumedLiters: number;
  points: TripPoint[];
}

export interface Driver {
  id: string;
  name: string;
  cin: string;
  phone: string;
  licenseNumber: string;
  licenseCategory: string; // e.g. "B, C, EC"
  licenseExpiry: string; // "2027-11-15"
  medicalCheckupDate: string; // "2026-08-20"
  status: 'driving' | 'rest' | 'on_break' | 'off_duty';
  department: string;
  division?: string;
  assignedVehicleId?: string; // Primary / currently active vehicle
  assignedVehicleIds?: string[]; // 1-to-many dedicated vehicles assigned to this chauffeur
  avatar?: string;
  
  // Performance metrics
  ecoScore: number; // 0 - 100
  safetyScore: number; // 0 - 100
  fuelEfficiencyL100km: number; // e.g. 26.4 L/100km
  harshBrakingCount: number; // count in last 30 days
  rapidAccelCount: number;
  speedingIncidentsCount: number;
  totalDistanceKm: number;
  ranking: number; // Fleet safety ranking e.g. 1st, 2nd, etc.
  
  // Hours of operation (temps de travail et conduite)
  drivingHoursTodayMinutes: number; // e.g. 275 mins (4h 35m)
  maxDailyHoursMinutes: number; // 540 mins (9h legal max)
  weeklyDrivingHoursMinutes: number; // e.g. 1920 mins (32h / 44h max)
  maxWeeklyHoursMinutes: number; // 2640 mins (44h)
  currentShiftStartedAt: string; // "07:30"
  continuousDrivingMinutes: number; // continuous without 45min break (e.g. 180 min)
  restHoursTodayMinutes: number; // e.g. 60 mins break today
  nightDrivingMinutes: number; // driving between 22h-06h
  complianceStatus: 'compliant' | 'break_needed' | 'exceeded';
}

export interface DriverAward {
  id: string;
  monthKey: string; // e.g. "2026-12"
  monthLabel: string; // e.g. "Décembre 2026"
  driverId: string;
  driverName: string;
  department: string;
  division: string;
  compositeScore: number;
  ecoScore: number;
  fuelEfficiencyL100km: number;
  violationsCount: number;
  totalDistanceKm: number;
  awardedBy: string;
  awardedAt: string;
  note?: string;
}

export type ActiveSidebarTab = 
  | 'dashboard'
  | 'map' 
  | 'vehicles'
  | 'trips' 
  | 'trackers' 
  | 'geofences' 
  | 'alerts' 
  | 'reports' 
  | 'fuel' 
  | 'eta' 
  | 'maintenance' 
  | 'drivers'
  | 'organization' 
  | 'users' 
  | 'docs';

export type TopNavMode = 'portal' | 'mobile' | 'simulator' | 'api' | 'login_preview';

export type ViewLayoutMode = 'split' | 'table' | 'map';

export interface AlertRulesConfig {
  speedThreshold: number;
  serviceHourStart: string;
  serviceHourEnd: string;
  idleStopLimitMin: number;
}

export interface FuelRefillRecord {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  driverName: string;
  stationName: string;
  litersAdded: number;
  unitPriceMad: number;
  totalCostMad: number;
  date: string;
  receiptNumber: string;
  fuelType: string;
}

export interface FuelIncidentRecord {
  id: string;
  vehiclePlate: string;
  driverName: string;
  dropLiters: number;
  time: string;
  location: string;
  status: 'critical' | 'investigated' | 'flagged';
}

