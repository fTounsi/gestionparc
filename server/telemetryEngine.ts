import { AlertNotification, Vehicle } from '../src/types/fleet';
import { evaluateGeofenceBreach } from '../src/utils/telemetryLogic';
import { fleetDb } from './db';

export interface IngestedTelemetryInput {
  vehicleId?: string;
  uniqueId?: string; // Tracker IMEI from Traccar forward
  traccarDeviceId?: number;
  latitude?: number;
  longitude?: number;
  speedKmH?: number;
  speedKnots?: number;
  headingDeg?: number;
  ignition?: boolean;
  fuelLevelPct?: number;
  batteryVoltage?: number;
  locationName?: string;
  eventType?: string;
}

export interface IngestProcessResult {
  vehicle?: Vehicle;
  generatedAlerts: AlertNotification[];
}

export async function processTelemetryPacket(
  input: IngestedTelemetryInput
): Promise<IngestProcessResult> {
  const vehicles = fleetDb.getAllVehicles();
  const trackers = fleetDb.getTrackers();

  let targetVehicle: Vehicle | undefined;
  if (input.vehicleId) {
    targetVehicle = vehicles.find((v) => v.id === input.vehicleId);
  }
  if (!targetVehicle && input.uniqueId) {
    const matchedTracker = trackers.find((t) => t.imei === input.uniqueId);
    if (matchedTracker?.vehicleId) {
      targetVehicle = vehicles.find((v) => v.id === matchedTracker.vehicleId);
    }
  }
  if (!targetVehicle && input.traccarDeviceId != null) {
    const matchedTracker = trackers.find(
      (t) => Number(t.id.replace(/\D/g, '')) === input.traccarDeviceId
    );
    if (matchedTracker?.vehicleId) {
      targetVehicle = vehicles.find((v) => v.id === matchedTracker.vehicleId);
    }
  }

  if (!targetVehicle) {
    return { generatedAlerts: [] };
  }

  const nextSpeed =
    input.speedKmH != null
      ? Math.max(0, Math.round(input.speedKmH))
      : input.speedKnots != null
      ? Math.max(0, Math.round(input.speedKnots * 1.852))
      : targetVehicle.speedKmH;

  const nextLat =
    typeof input.latitude === 'number' && Number.isFinite(input.latitude)
      ? Number(input.latitude.toFixed(5))
      : targetVehicle.latitude;
  const nextLng =
    typeof input.longitude === 'number' && Number.isFinite(input.longitude)
      ? Number(input.longitude.toFixed(5))
      : targetVehicle.longitude;

  const nextFuel =
    typeof input.fuelLevelPct === 'number' && Number.isFinite(input.fuelLevelPct)
      ? Math.max(0, Math.min(100, Number(input.fuelLevelPct.toFixed(1))))
      : targetVehicle.fuelLevelPct;

  const nextIgnition =
    typeof input.ignition === 'boolean'
      ? input.ignition
      : nextSpeed > 3
      ? true
      : targetVehicle.ignition;

  const nextStatus: Vehicle['status'] = targetVehicle.immobilizerActive
    ? 'stopped'
    : nextSpeed > 5
    ? 'active'
    : nextIgnition
    ? 'idle'
    : 'stopped';

  const fuelDropPct = targetVehicle.fuelLevelPct - nextFuel;

  const updatedVehicle: Vehicle = {
    ...targetVehicle,
    latitude: nextLat,
    longitude: nextLng,
    speedKmH: nextSpeed,
    headingDeg: input.headingDeg ?? targetVehicle.headingDeg,
    fuelLevelPct: nextFuel,
    ignition: nextIgnition,
    batteryVoltage: input.batteryVoltage ?? targetVehicle.batteryVoltage,
    currentLocationName: input.locationName || targetVehicle.currentLocationName,
    status: nextStatus,
    lastUpdate: 'Just now',
  };

  await fleetDb.saveVehicle(updatedVehicle, false);
  await fleetDb.recordTelemetryPoint({
    id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    vehicleId: updatedVehicle.id,
    traccarDeviceId: input.traccarDeviceId,
    latitude: updatedVehicle.latitude,
    longitude: updatedVehicle.longitude,
    speedKmH: updatedVehicle.speedKmH,
    headingDeg: updatedVehicle.headingDeg,
    ignition: updatedVehicle.ignition,
    fuelLevelPct: updatedVehicle.fuelLevelPct,
    batteryVoltage: updatedVehicle.batteryVoltage,
    recordedAt: new Date().toISOString(),
  });

  const generatedAlerts: AlertNotification[] = [];

  // 1. Stationary Fuel Siphoning Detection
  if (fuelDropPct >= 10 && updatedVehicle.speedKmH <= 3) {
    const fuelAlert: AlertNotification = {
      id: `alt-fuel-${Date.now()}`,
      type: 'power_cut',
      severity: 'critical',
      vehicleId: updatedVehicle.id,
      vehiclePlate: updatedVehicle.plate,
      title: `SIPHONNAGE CARBURANT DÉTECTÉ (-${Math.round(fuelDropPct)}% à l'arrêt)`,
      titleAr: `إنذار سحب وقود مشبوه (-${Math.round(fuelDropPct)}% أثناء التوقف)`,
      message: `Chute brutale de niveau relevée sur ${updatedVehicle.plate} (${updatedVehicle.currentLocationName}).`,
      messageAr: `هبوط مفاجئ في مستوى خزان الوقود للمركبة ${updatedVehicle.plate}.`,
      timestamp: "À l'instant",
      latitude: updatedVehicle.latitude,
      longitude: updatedVehicle.longitude,
      acknowledged: false,
      speed: updatedVehicle.speedKmH,
    };
    await fleetDb.addAlert(fuelAlert);
    generatedAlerts.push(fuelAlert);
  }

  // 2. Speeding Detection (> 100 km/h)
  if (updatedVehicle.speedKmH > 100) {
    const speedAlert: AlertNotification = {
      id: `alt-spd-${Date.now()}`,
      type: 'overspeed',
      severity: 'warning',
      vehicleId: updatedVehicle.id,
      vehiclePlate: updatedVehicle.plate,
      title: `EXCÈS DE VITESSE : ${updatedVehicle.speedKmH} km/h (${updatedVehicle.plate})`,
      titleAr: `تجاوز السرعة المسموحة : ${updatedVehicle.speedKmH} كم/س`,
      message: `Le véhicule ${updatedVehicle.plate} circule à ${updatedVehicle.speedKmH} km/h (seuil 100 km/h).`,
      messageAr: `المركبة ${updatedVehicle.plate} تسير بسرعة ${updatedVehicle.speedKmH} كم/س.`,
      timestamp: "À l'instant",
      latitude: updatedVehicle.latitude,
      longitude: updatedVehicle.longitude,
      acknowledged: false,
      speed: updatedVehicle.speedKmH,
      threshold: '100 km/h',
    };
    await fleetDb.addAlert(speedAlert);
    generatedAlerts.push(speedAlert);
  }

  // 3. Geofence Breach Evaluation
  const activeGeofences = fleetDb
    .getGeofences()
    .filter(
      (z) =>
        z.active !== false &&
        (!z.assignedVehicleIds?.length || z.assignedVehicleIds.includes(updatedVehicle.id))
    );

  for (const zone of activeGeofences) {
    const evaluation = evaluateGeofenceBreach(
      updatedVehicle.latitude,
      updatedVehicle.longitude,
      zone.shapeType || 'polygon',
      zone.center,
      zone.radiusMeters,
      zone.coordinates,
      zone.ruleType || 'must_stay_inside',
      updatedVehicle.speedKmH,
      zone.speedLimitKmH,
      zone.multiPolygons
    );
    if (evaluation.isBreach) {
      const geoAlert: AlertNotification = {
        id: `alt-geo-${zone.id}-${Date.now()}`,
        type:
          evaluation.breachReason === 'unauthorized_entry'
            ? 'geofence_entry'
            : evaluation.breachReason === 'overspeed'
            ? 'overspeed'
            : 'geofence_exit',
        severity: 'critical',
        vehicleId: updatedVehicle.id,
        vehiclePlate: updatedVehicle.plate,
        title: `ALERTE GÉOFENCE (${zone.name}) : ${updatedVehicle.plate}`,
        titleAr: `تنبيه النطاق الجغرافي (${zone.nameAr}) : ${updatedVehicle.plate}`,
        message: `Violation détectée sur la zone ${zone.name} (${evaluation.breachReason}).`,
        messageAr: `تم رصد مخالفة داخل النطاق الجغرافي ${zone.nameAr}.`,
        timestamp: "À l'instant",
        latitude: updatedVehicle.latitude,
        longitude: updatedVehicle.longitude,
        acknowledged: false,
        speed: updatedVehicle.speedKmH,
      };
      await fleetDb.addAlert(geoAlert);
      generatedAlerts.push(geoAlert);
      break;
    }
  }

  return { vehicle: updatedVehicle, generatedAlerts };
}
