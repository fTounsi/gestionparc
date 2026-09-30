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

export type AlertType = 'overspeed' | 'geofence_exit' | 'geofence_entry' | 'off_hours' | 'prolonged_stop' | 'power_cut' | 'immobilizer_engaged';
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

export interface GeofenceZone {
  id: string;
  name: string;
  nameAr: string;
  type: 'allowed' | 'restricted' | 'depot';
  color: string;
  coordinates: [number, number][]; // [lat, lng] array
  description: string;
  descriptionAr: string;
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

export type ActiveSidebarTab = 
  | 'dashboard'
  | 'map' 
  | 'trips' 
  | 'trackers' 
  | 'geofences' 
  | 'alerts' 
  | 'reports' 
  | 'fuel' 
  | 'eta' 
  | 'maintenance' 
  | 'organization' 
  | 'users' 
  | 'docs';

export type TopNavMode = 'portal' | 'mobile' | 'simulator' | 'api' | 'login_preview';

export type ViewLayoutMode = 'split' | 'table' | 'map';
