/**
 * FlotteMaestro Telemetry & Operational Fleet Logic
 * Centralized pure math & decision functions for:
 * - Odometer maintenance tracking & predictive thresholds
 * - Geofence point-in-polygon & radius containment
 * - Driver RSE duty compliance & eco-scoring
 * - Tracker hardware health & tamper evaluation
 */

export interface OdometerEvaluation {
  remainingKm: number;
  status: 'ok' | 'approaching' | 'overdue';
  percentageElapsed: number;
  formattedMessageFr: string;
  formattedMessageAr: string;
}

/**
 * Evaluates vehicle odometer against scheduled maintenance threshold.
 * e.g. 10,000 km oil change intervals with 1,000 km pre-alert threshold.
 */
export function evaluateOdometerMaintenance(
  currentOdometerKm: number,
  lastServiceOdometerKm: number,
  nextDueOdometerKm: number,
  alertThresholdKm: number = 1000
): OdometerEvaluation {
  const remainingKm = nextDueOdometerKm - currentOdometerKm;
  const totalInterval = Math.max(1, nextDueOdometerKm - lastServiceOdometerKm);
  const elapsed = currentOdometerKm - lastServiceOdometerKm;
  const percentageElapsed = Math.min(100, Math.max(0, Math.round((elapsed / totalInterval) * 100)));

  let status: 'ok' | 'approaching' | 'overdue' = 'ok';

  if (remainingKm <= 0) {
    status = 'overdue';
  } else if (remainingKm <= alertThresholdKm) {
    status = 'approaching';
  }

  const formattedMessageFr = 
    status === 'overdue'
      ? `Échéance dépassée de ${Math.abs(remainingKm).toLocaleString('fr-FR')} km. Entretien immédiat requis !`
      : status === 'approaching'
      ? `Échéance imminente : reste ${remainingKm.toLocaleString('fr-FR')} km avant le seuil d'intervention.`
      : `En règle : ${remainingKm.toLocaleString('fr-FR')} km restants avant le prochain entretien.`;

  const formattedMessageAr = 
    status === 'overdue'
      ? `تجاوز الاستحقاق بـ ${Math.abs(remainingKm).toLocaleString('ar-MA')} كم. صيانة فورية مطلوبة!`
      : status === 'approaching'
      ? `اقتراب الموعد: متبقي ${remainingKm.toLocaleString('ar-MA')} كم قبل بلوغ حد الصيانة.`
      : `الحالة سليمة: متبقي ${remainingKm.toLocaleString('ar-MA')} كم حتى الصيانة القادمة.`;

  return {
    remainingKm,
    status,
    percentageElapsed,
    formattedMessageFr,
    formattedMessageAr
  };
}

/**
 * Calculates next due odometer upon service confirmation (Auto-renew)
 */
export function advanceOdometerInterval(
  currentOdometerKm: number,
  intervalKm: number
): { lastServiceKm: number; nextDueKm: number } {
  return {
    lastServiceKm: currentOdometerKm,
    nextDueKm: currentOdometerKm + Math.max(100, intervalKm)
  };
}

/**
 * Haversine formula to compute great-circle distance between two GPS coordinates in meters.
 */
export function calculateGpsDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Checks whether a GPS coordinate is inside a circular geofence.
 */
export function isPointInCircle(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  radiusMeters: number
): boolean {
  const distance = calculateGpsDistanceMeters(lat, lng, centerLat, centerLng);
  return distance <= radiusMeters;
}

/**
 * Ray-casting algorithm to test whether a coordinate is inside a 2D polygon.
 * Coordinates are [lat, lng].
 */
export function isPointInPolygon(
  pointLat: number,
  pointLng: number,
  polygon: [number, number][]
): boolean {
  if (polygon.length < 3) return false;

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];

    const intersect =
      yi > pointLng !== yj > pointLng &&
      pointLat < ((xj - xi) * (pointLng - yi)) / (yj - yi) + xi;

    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Evaluates whether a vehicle has breached a geofence based on rule type:
 * - 'must_stay_inside': breach if vehicle is OUTSIDE zone (or outside all selected cities/regions)
 * - 'forbidden_to_enter': breach if vehicle is INSIDE zone (or inside any selected city/region)
 * - 'monitored_all': triggers on transitions or speeding
 */
export function evaluateGeofenceBreach(
  vehicleLat: number,
  vehicleLng: number,
  shapeType: 'circle' | 'polygon',
  center?: [number, number],
  radiusMeters?: number,
  polygon?: [number, number][],
  ruleType: 'must_stay_inside' | 'forbidden_to_enter' | 'monitored_all' = 'must_stay_inside',
  speedKmH: number = 0,
  speedLimitKmH?: number,
  multiPolygons?: [number, number][][]
): { isBreach: boolean; breachReason?: 'unauthorized_exit' | 'unauthorized_entry' | 'overspeed'; isInside: boolean } {
  let isInside = false;

  if (multiPolygons && multiPolygons.length > 0) {
    isInside = multiPolygons.some((poly) => poly.length >= 3 && isPointInPolygon(vehicleLat, vehicleLng, poly));
  } else if (shapeType === 'circle' && center && radiusMeters) {
    isInside = isPointInCircle(vehicleLat, vehicleLng, center[0], center[1], radiusMeters);
  } else if (polygon && polygon.length >= 3) {
    isInside = isPointInPolygon(vehicleLat, vehicleLng, polygon);
  }

  // Check overspeed within zone if limit is configured
  if (isInside && speedLimitKmH && speedLimitKmH > 0 && speedKmH > speedLimitKmH) {
    return { isBreach: true, breachReason: 'overspeed', isInside };
  }

  if (ruleType === 'must_stay_inside' && !isInside) {
    return { isBreach: true, breachReason: 'unauthorized_exit', isInside };
  }

  if (ruleType === 'forbidden_to_enter' && isInside) {
    return { isBreach: true, breachReason: 'unauthorized_entry', isInside };
  }

  return { isBreach: false, isInside };
}

/**
 * Evaluates driver RSE (Réglementation Sociale Européenne / Marocaine) duty compliance:
 * - Maximum continuous driving: 4 hours 30 min (270 min) without break.
 * - Daily driving limit: 9 hours (540 min).
 */
export function evaluateDriverRseCompliance(
  continuousDrivingMinutes: number,
  dailyDrivingMinutes: number
): {
  isFatigued: boolean;
  status: 'compliant' | 'warning' | 'violation';
  remainingContinuousMinutes: number;
  remainingDailyMinutes: number;
  recommendationFr: string;
  recommendationAr: string;
} {
  const MAX_CONTINUOUS_MIN = 270; // 4h30
  const WARN_CONTINUOUS_MIN = 240; // 4h00
  const MAX_DAILY_MIN = 540; // 9h00

  const remainingContinuous = Math.max(0, MAX_CONTINUOUS_MIN - continuousDrivingMinutes);
  const remainingDaily = Math.max(0, MAX_DAILY_MIN - dailyDrivingMinutes);

  if (continuousDrivingMinutes >= MAX_CONTINUOUS_MIN || dailyDrivingMinutes >= MAX_DAILY_MIN) {
    return {
      isFatigued: true,
      status: 'violation',
      remainingContinuousMinutes: 0,
      remainingDailyMinutes: remainingDaily,
      recommendationFr: 'Arrêt obligatoire immédiat : pause de 45 minutes requise par la sécurité routière.',
      recommendationAr: 'توقف إجباري فوري: استراحة 45 دقيقة مطلوبة بموجب قانون السلامة الطرقية.'
    };
  }

  if (continuousDrivingMinutes >= WARN_CONTINUOUS_MIN || dailyDrivingMinutes >= (MAX_DAILY_MIN - 45)) {
    return {
      isFatigued: false,
      status: 'warning',
      remainingContinuousMinutes: remainingContinuous,
      remainingDailyMinutes: remainingDaily,
      recommendationFr: `Alerte préventive : il reste ${remainingContinuous} min avant la coupure obligatoire.`,
      recommendationAr: `إنذار وقائي: متبقي ${remainingContinuous} دقيقة قبل وجوب التوقف الإجباري.`
    };
  }

  return {
    isFatigued: false,
    status: 'compliant',
    remainingContinuousMinutes: remainingContinuous,
    remainingDailyMinutes: remainingDaily,
    recommendationFr: 'Conduite conforme aux normes de repos et de vigilance.',
    recommendationAr: 'القيادة مطابقة لمعايير الراحة واليقظة القانونية.'
  };
}

/**
 * Calculates eco-driving score (0 to 100) based on driving events:
 * Penalties for harsh brakes, harsh accelerations, and excessive idling.
 */
export function calculateEcoDrivingScore(
  totalKm: number,
  harshBrakesCount: number,
  harshAccelsCount: number,
  idleMinutes: number
): number {
  if (totalKm <= 0) return 90;

  // Events normalized per 100 km
  const factor = 100 / totalKm;
  const brakesPer100Km = harshBrakesCount * factor;
  const accelsPer100Km = harshAccelsCount * factor;
  const idlePer100Km = (idleMinutes / 60) * factor;

  let score = 100;
  score -= Math.min(35, brakesPer100Km * 4);
  score -= Math.min(30, accelsPer100Km * 3.5);
  score -= Math.min(25, idlePer100Km * 5);

  return Math.max(10, Math.min(100, Math.round(score)));
}
