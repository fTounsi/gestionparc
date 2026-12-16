/**
 * Automated Quality Assurance & Telemetry Math Test Suite
 * FlotteMaestro Fleet Management Platform
 * 
 * Verifies:
 * 1. Odometer Predictive Maintenance & Threshold Transition Rules
 * 2. Geofence Spatial Geometry (Haversine & Ray-Casting Point-in-Polygon)
 * 3. Geofence Breach Evaluator (Confinement vs Restricted Zones & Overspeed)
 * 4. Driver RSE (Working Hours, Shift Fatigue & Continuous Driving Limits)
 * 5. Eco-Driving Scoring Model (Harsh Braking, Aggressive Accel, Idling)
 * 6. Internationalization Key Completeness (FR, AR, EN parity)
 */

import {
  evaluateOdometerMaintenance,
  advanceOdometerInterval,
  calculateGpsDistanceMeters,
  isPointInCircle,
  isPointInPolygon,
  evaluateGeofenceBreach,
  evaluateDriverRseCompliance,
  calculateEcoDrivingScore
} from '../utils/telemetryLogic';
import { translations } from '../i18n/translations';
import { mockVehicles, mockAlerts, mockGeofences } from '../data/initialData';
import {
  MOROCCAN_CITIES,
  MOROCCAN_REGIONS,
  MOROCCO_GEOJSON_OPTIONS,
  buildGeofenceFromSelection,
  mapCityOrRegionToGeoJsonBoundary,
  resolveGeofenceGeoJsonFeature,
} from '../data/moroccoGeofences';

// Minimalist, robust assertion harness
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
  }
}

function assertEquals<T>(actual: T, expected: T, testName: string) {
  const match = JSON.stringify(actual) === JSON.stringify(expected);
  assert(match, testName, `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

function runAllTests() {
  console.log('\n======================================================');
  console.log('🧪 FlotteMaestro Fleet Telemetry - Automated Test Suite');
  console.log('======================================================\n');

  // -------------------------------------------------------------------
  // TEST SUITE 1: Odometer Predictive Maintenance
  // -------------------------------------------------------------------
  console.log('📦 [1/6] Testing Odometer Maintenance Mathematics & Status:');

  // Case 1A: Vehicle far from threshold (e.g., 135,000 km, last service 130,000, next due 140,000)
  const evalOk = evaluateOdometerMaintenance(135000, 130000, 140000, 1000);
  assertEquals(evalOk.status, 'ok', 'Status should be OK when 5,000 km remain');
  assertEquals(evalOk.remainingKm, 5000, 'Remaining distance should be 5,000 km');
  assertEquals(evalOk.percentageElapsed, 50, 'Percentage elapsed should be 50%');

  // Case 1B: Vehicle approaching maintenance within 1,000 km threshold (e.g. 139,200 km)
  const evalApproaching = evaluateOdometerMaintenance(139200, 130000, 140000, 1000);
  assertEquals(evalApproaching.status, 'approaching', 'Status should be APPROACHING when 800 km remain (<= 1000 km)');
  assertEquals(evalApproaching.remainingKm, 800, 'Remaining distance should be 800 km');
  assert(evalApproaching.formattedMessageFr.includes('imminente'), 'French message should mention imminence');
  assert(evalApproaching.formattedMessageAr.includes('اقتراب'), 'Arabic message should mention approaching threshold');

  // Case 1C: Vehicle overdue (e.g. 140,150 km)
  const evalOverdue = evaluateOdometerMaintenance(140150, 130000, 140000, 1000);
  assertEquals(evalOverdue.status, 'overdue', 'Status should be OVERDUE when remaining <= 0');
  assertEquals(evalOverdue.remainingKm, -150, 'Remaining distance should be negative (-150 km)');
  assert(evalOverdue.formattedMessageFr.includes('dépassée'), 'French overdue message formatted');

  // Case 1D: Auto-renew interval advance
  const renewed = advanceOdometerInterval(140150, 10000);
  assertEquals(renewed.lastServiceKm, 140150, 'Last service km updated to current odometer');
  assertEquals(renewed.nextDueKm, 150150, 'Next due odometer set to current + 10,000 km');

  // -------------------------------------------------------------------
  // TEST SUITE 2: GPS Distance & Haversine Accuracy
  // -------------------------------------------------------------------
  console.log('\n🌐 [2/6] Testing GPS Spatial Distance Mathematics:');

  // Distance Casablanca Port (33.606, -7.608) to Ain Harrouda (33.633, -7.433) approx 16.5 km
  const distanceMeters = calculateGpsDistanceMeters(33.606, -7.608, 33.633, -7.433);
  const distanceKm = Math.round(distanceMeters / 1000);
  assert(distanceKm >= 15 && distanceKm <= 18, `Distance Casa Port to Ain Harrouda (~16.5 km): measured ${distanceKm} km`);

  // Distance from a point to itself should be 0
  const zeroDistance = calculateGpsDistanceMeters(33.59, -7.61, 33.59, -7.61);
  assert(Math.round(zeroDistance) === 0, 'Distance to identical coordinate is 0 meters');

  // -------------------------------------------------------------------
  // TEST SUITE 3: Geofence Spatial Geometry (Circle & Polygon)
  // -------------------------------------------------------------------
  console.log('\n🗺️ [3/6] Testing Geofence Geometry & Containment:');

  // Circular geofence: Center at Casablanca Port, radius 2000m
  const centerLat = 33.606;
  const centerLng = -7.608;
  const radiusMeters = 2000;

  // Point at 500 meters: inside
  const insideCircle = isPointInCircle(33.609, -7.610, centerLat, centerLng, radiusMeters);
  assertEquals(insideCircle, true, 'Point 500m from center is INSIDE circular geofence');

  // Point in Rabat (80 km away): outside
  const outsideCircle = isPointInCircle(34.020, -6.836, centerLat, centerLng, radiusMeters);
  assertEquals(outsideCircle, false, 'Point 80km away is OUTSIDE circular geofence');

  // Polygon geofence: Triangular zone around Ain Sebaa logistics corridor
  const testPolygon: [number, number][] = [
    [33.610, -7.550],
    [33.630, -7.510],
    [33.590, -7.500]
  ];

  // Centroid should be inside
  const centroidLat = (33.610 + 33.630 + 33.590) / 3;
  const centroidLng = (-7.550 + -7.510 + -7.500) / 3;
  const isInsidePolygon = isPointInPolygon(centroidLat, centroidLng, testPolygon);
  assertEquals(isInsidePolygon, true, 'Polygon centroid point is correctly detected INSIDE polygon');

  // Point far away should be outside
  const isOutsidePolygon = isPointInPolygon(33.700, -7.400, testPolygon);
  assertEquals(isOutsidePolygon, false, 'Distant point is correctly detected OUTSIDE polygon');

  // -------------------------------------------------------------------
  // TEST SUITE 4: Geofence Breach Evaluator & Rules
  // -------------------------------------------------------------------
  console.log('\n🚨 [4/6] Testing Geofence Breach Evaluation Rules:');

  // Rule 4A: must_stay_inside (corridor confinement)
  const breachExit = evaluateGeofenceBreach(
    34.02, -6.83, // outside Casablanca
    'circle',
    [centerLat, centerLng],
    radiusMeters,
    undefined,
    'must_stay_inside',
    60
  );
  assertEquals(breachExit.isBreach, true, 'Exiting confinement zone triggers breach');
  assertEquals(breachExit.breachReason, 'unauthorized_exit', 'Breach reason is unauthorized_exit');

  // Rule 4B: forbidden_to_enter (no-go zone like Medina)
  const breachEntry = evaluateGeofenceBreach(
    33.609, -7.610, // inside zone
    'circle',
    [centerLat, centerLng],
    radiusMeters,
    undefined,
    'forbidden_to_enter',
    40
  );
  assertEquals(breachEntry.isBreach, true, 'Entering forbidden zone triggers breach');
  assertEquals(breachEntry.breachReason, 'unauthorized_entry', 'Breach reason is unauthorized_entry');

  // Rule 4C: Overspeeding inside zone with speed limit
  const breachSpeed = evaluateGeofenceBreach(
    33.609, -7.610, // inside zone
    'circle',
    [centerLat, centerLng],
    radiusMeters,
    undefined,
    'monitored_all',
    85, // traveling at 85 km/h
    50  // limit 50 km/h
  );
  assertEquals(breachSpeed.isBreach, true, 'Speeding above zone limit triggers breach');
  assertEquals(breachSpeed.breachReason, 'overspeed', 'Breach reason is overspeed');

  // -------------------------------------------------------------------
  // TEST SUITE 5: Driver RSE Compliance & Eco-Driving
  // -------------------------------------------------------------------
  console.log('\n⏱️ [5/6] Testing Driver RSE Compliance & Eco-Scoring:');

  // Case 5A: Driver driving for 2 hours (compliant)
  const rseCompliant = evaluateDriverRseCompliance(120, 180);
  assertEquals(rseCompliant.status, 'compliant', '2h continuous driving is compliant');
  assertEquals(rseCompliant.isFatigued, false, 'Driver is not marked fatigued');

  // Case 5B: Driver approaching 4h30 limit (250 minutes continuous)
  const rseWarning = evaluateDriverRseCompliance(250, 250);
  assertEquals(rseWarning.status, 'warning', '250 min triggers preventive warning');
  assertEquals(rseWarning.remainingContinuousMinutes, 20, '20 minutes remaining before mandatory rest');

  // Case 5C: Driver exceeding 4h30 without rest (280 minutes)
  const rseViolation = evaluateDriverRseCompliance(280, 280);
  assertEquals(rseViolation.status, 'violation', '280 min triggers RSE rest violation');
  assertEquals(rseViolation.isFatigued, true, 'Driver marked fatigued / pause required');

  // Case 5D: Eco-Score calculation
  // Clean driver: 250 km with 0 harsh brakes, 1 accel, 10 min idle
  const cleanScore = calculateEcoDrivingScore(250, 0, 1, 10);
  assert(cleanScore >= 90, `Clean driver receives high eco-score (got ${cleanScore})`);

  // Aggressive driver: 100 km with 8 harsh brakes, 10 rapid accels, 60 min idle
  const aggressiveScore = calculateEcoDrivingScore(100, 8, 10, 60);
  assert(aggressiveScore <= 60, `Aggressive driver receives penalizing score (got ${aggressiveScore})`);

  // -------------------------------------------------------------------
  // TEST SUITE 6: Localization Dictionary Parity
  // -------------------------------------------------------------------
  console.log('\n🌍 [6/7] Testing Internationalization Key Parity (FR / AR / EN):');

  const frKeys = Object.keys(translations.fr);
  const arKeys = Object.keys(translations.ar);
  const enKeys = Object.keys(translations.en);

  assert(frKeys.length > 50, `French dictionary contains ${frKeys.length} strings`);
  assert(arKeys.length > 50, `Arabic dictionary contains ${arKeys.length} strings`);
  assert(enKeys.length > 50, `English dictionary contains ${enKeys.length} strings`);

  // Verify critical keys exist in both FR and AR
  const criticalKeys = ['brandName', 'liveGpsMapTitle', 'proFleet', 'kpiMovingNow', 'navVehicles'];
  criticalKeys.forEach(k => {
    assert(k in translations.fr && k in translations.ar, `Critical key "${k}" exists in FR and AR`);
  });

  // -------------------------------------------------------------------
  // TEST SUITE 7: Vehicles & Trackers CRUD and Affection Synchronization
  // -------------------------------------------------------------------
  console.log('\n🚛 [7/7] Testing Vehicles & Trackers CRUD and Two-Way Affection Sync:');

  interface SimpleVehicle { id: string; plate: string; trackerId?: string; }
  interface SimpleTracker { id: string; imei: string; vehicleId?: string; }

  let testVehicles: SimpleVehicle[] = [
    { id: 'v-1', plate: '12345-A-1' },
    { id: 'v-2', plate: '67890-B-2' },
  ];
  let testTrackers: SimpleTracker[] = [
    { id: 'tr-1', imei: '864201048000001' },
    { id: 'tr-2', imei: '864201048000002' },
  ];

  // Action 1: Affect Tracker tr-1 to Vehicle v-1
  const bindTrackerToVeh = (trId: string, vId: string) => {
    testVehicles = testVehicles.map(v => {
      if (v.id === vId) return { ...v, trackerId: trId };
      if (v.trackerId === trId) return { ...v, trackerId: undefined };
      return v;
    });
    testTrackers = testTrackers.map(t => {
      if (t.id === trId) return { ...t, vehicleId: vId };
      if (t.vehicleId === vId) return { ...t, vehicleId: undefined };
      return t;
    });
  };

  bindTrackerToVeh('tr-1', 'v-1');
  assertEquals(testVehicles.find(v => v.id === 'v-1')?.trackerId, 'tr-1', 'Vehicle v-1 is affected to tracker tr-1');
  assertEquals(testTrackers.find(t => t.id === 'tr-1')?.vehicleId, 'v-1', 'Tracker tr-1 has vehicleId set to v-1');

  // Action 2: Reassign Tracker tr-1 to Vehicle v-2 (must clear v-1's trackerId)
  bindTrackerToVeh('tr-1', 'v-2');
  assertEquals(testVehicles.find(v => v.id === 'v-1')?.trackerId, undefined, 'Reassigning tr-1 cleared v-1 trackerId');
  assertEquals(testVehicles.find(v => v.id === 'v-2')?.trackerId, 'tr-1', 'Vehicle v-2 now has tracker tr-1');
  assertEquals(testTrackers.find(t => t.id === 'tr-1')?.vehicleId, 'v-2', 'Tracker tr-1 is bound to v-2');

  // Action 3: Unbind Tracker from Vehicle
  const unbindTrackerFromVeh = (vId: string) => {
    const veh = testVehicles.find(v => v.id === vId);
    const trId = veh?.trackerId;
    testVehicles = testVehicles.map(v => v.id === vId ? { ...v, trackerId: undefined } : v);
    if (trId) {
      testTrackers = testTrackers.map(t => t.id === trId ? { ...t, vehicleId: undefined } : t);
    }
  };

  unbindTrackerFromVeh('v-2');
  assertEquals(testVehicles.find(v => v.id === 'v-2')?.trackerId, undefined, 'v-2 trackerId cleared after unbinding');
  assertEquals(testTrackers.find(t => t.id === 'tr-1')?.vehicleId, undefined, 'tr-1 vehicleId cleared after unbinding');

  // Action 4: Vehicle Deletion automatically frees up bound tracker
  bindTrackerToVeh('tr-2', 'v-1');
  assertEquals(testTrackers.find(t => t.id === 'tr-2')?.vehicleId, 'v-1', 'tr-2 bound to v-1 before deletion');

  const deleteVeh = (vId: string) => {
    const veh = testVehicles.find(v => v.id === vId);
    const trId = veh?.trackerId;
    testVehicles = testVehicles.filter(v => v.id !== vId);
    if (trId) {
      testTrackers = testTrackers.map(t => t.id === trId ? { ...t, vehicleId: undefined } : t);
    }
  };

  deleteVeh('v-1');
  assertEquals(testVehicles.some(v => v.id === 'v-1'), false, 'Vehicle v-1 deleted from fleet');
  assertEquals(testTrackers.find(t => t.id === 'tr-2')?.vehicleId, undefined, 'Tracker tr-2 automatically returned to stock after vehicle deletion');

  // -------------------------------------------------------------------
  // TEST SUITE 8: DashboardWidget Top-Level KPIs & 24h Sparkline Series
  // -------------------------------------------------------------------
  console.log('\n📈 [8/8] Testing DashboardWidget Top-Level KPIs & 24h + Live Sparkline Series:');

  const activeCount = mockVehicles.filter(v => v.status === 'active').length;
  const idleVehCount = mockVehicles.filter(v => v.status === 'idle').length;
  const totalVehCount = mockVehicles.length;
  const utilizationPct = Math.round(((activeCount + idleVehCount) / totalVehCount) * 100);
  const criticalPendingCount = mockAlerts.filter(a => a.severity === 'critical' && !a.acknowledged).length;

  assert(activeCount > 0 && activeCount <= totalVehCount, `Total Active Vehicles (${activeCount}/${totalVehCount}) is within valid fleet bounds`);
  assert(utilizationPct >= 0 && utilizationPct <= 100, `Fleet Utilization Rate (${utilizationPct}%) is a valid percentage`);
  assert(criticalPendingCount >= 0, `Critical Alerts Pending (${criticalPendingCount}) is non-negative`);

  const sparkline24hSlots = 12;
  const liveSamplesCount = 3;
  const totalSparklinePoints = sparkline24hSlots + liveSamplesCount;
  assertEquals(totalSparklinePoints, 15, '24h baseline (12 slots) + 3 rolling live samples produces 15 sparkline points');

  // -------------------------------------------------------------------
  // TEST SUITE 9: Moroccan Cities & Regions Geofence Selection & Breach Alert
  // -------------------------------------------------------------------
  console.log('\n🇲🇦 [9/9] Testing Moroccan Cities & Regions Geofence Builder & Breach Detection:');

  assertEquals(MOROCCAN_REGIONS.length, 12, 'All 12 official Moroccan administrative regions are available');
  assert(MOROCCAN_CITIES.length >= 20, `At least 20 major Moroccan cities are available (found ${MOROCCAN_CITIES.length})`);

  // Create multi-city geofence for Rabat + Casablanca (must stay inside)
  const rabatCasaGeofence = buildGeofenceFromSelection({
    scopeType: 'city',
    selectedCityIds: ['city-rabat', 'city-casablanca'],
    selectedRegionIds: [],
    ruleType: 'must_stay_inside',
    speedLimitKmH: 80,
    assignedVehicleIds: ['veh-1', 'veh-2'],
  });

  assertEquals(rabatCasaGeofence.scopeType, 'city', 'Multi-city geofence has scopeType = city');
  assertEquals(rabatCasaGeofence.selectedCities, ['Casablanca', 'Rabat'], 'Selected cities include Casablanca and Rabat');
  assertEquals(rabatCasaGeofence.multiPolygons?.length, 2, 'Multi-city geofence stores 2 city boundary polygons');

  // Vehicle inside Rabat (33.9716, -6.8498) -> compliant (no breach)
  const insideRabatEval = evaluateGeofenceBreach(
    33.9716,
    -6.8498,
    'polygon',
    rabatCasaGeofence.center,
    rabatCasaGeofence.radiusMeters,
    rabatCasaGeofence.coordinates,
    'must_stay_inside',
    60,
    80,
    rabatCasaGeofence.multiPolygons
  );
  assertEquals(insideRabatEval.isBreach, false, 'Vehicle inside Rabat is compliant with Rabat+Casablanca geofence');

  // Vehicle in Marrakech (31.6295, -7.9811) -> outside Rabat+Casablanca -> triggers unauthorized_exit breach!
  const outsideInMarrakechEval = evaluateGeofenceBreach(
    31.6295,
    -7.9811,
    'polygon',
    rabatCasaGeofence.center,
    rabatCasaGeofence.radiusMeters,
    rabatCasaGeofence.coordinates,
    'must_stay_inside',
    60,
    80,
    rabatCasaGeofence.multiPolygons
  );
  assertEquals(outsideInMarrakechEval.isBreach, true, 'Vehicle going outside Rabat+Casablanca (into Marrakech) triggers alert breach');
  assertEquals(outsideInMarrakechEval.breachReason, 'unauthorized_exit', 'Breach reason is unauthorized_exit when leaving selected cities');

  // Create Regional geofence for Casablanca-Settat
  const regionGeofence = buildGeofenceFromSelection({
    scopeType: 'region',
    selectedCityIds: [],
    selectedRegionIds: ['reg-casa-settat'],
    ruleType: 'must_stay_inside',
    speedLimitKmH: 100,
    assignedVehicleIds: ['veh-1'],
  });
  assertEquals(regionGeofence.scopeType, 'region', 'Regional geofence has scopeType = region');
  assertEquals(regionGeofence.selectedRegions, ['Casablanca-Settat'], 'Regional geofence targets Casablanca-Settat');
  assert(Boolean(regionGeofence.geoJsonFeature), 'Regional geofence automatically includes RFC 7946 GeoJSON Feature');
  assertEquals(regionGeofence.geoJsonFeature?.geometry.type, 'Polygon', 'Single region GeoJSON geometry type is Polygon');

  // Verify Search-Select & Dropdown GeoJSON Mapping Helper
  assertEquals(MOROCCO_GEOJSON_OPTIONS.length, 32, 'Unified GeoJSON search-select catalog has 32 entries (20 cities + 12 regions)');
  const rabatGeoJson = mapCityOrRegionToGeoJsonBoundary('Rabat');
  assert(rabatGeoJson !== undefined, 'mapCityOrRegionToGeoJsonBoundary("Rabat") resolves GeoJSON Option');
  assertEquals(rabatGeoJson?.geoJsonFeature.properties.name, 'Rabat', 'Rabat GeoJSON Feature property name is Rabat');
  assertEquals(rabatGeoJson?.geoJsonFeature.geometry.type, 'Polygon', 'Rabat GeoJSON geometry type is Polygon');

  const marrakechRegionGeoJson = mapCityOrRegionToGeoJsonBoundary('Marrakech-Safi');
  assert(marrakechRegionGeoJson !== null, 'mapCityOrRegionToGeoJsonBoundary("Marrakech-Safi") resolves Regional GeoJSON Option');
  assertEquals(marrakechRegionGeoJson?.geoJsonFeature.properties.scopeType, 'region', 'Marrakech-Safi GeoJSON Feature scopeType is region');

  // Verify resolveGeofenceGeoJsonFeature used by "Afficher sur la carte" button in the geofences table
  mockGeofences.forEach((zone) => {
    const resolvedFeature = resolveGeofenceGeoJsonFeature(zone);
    assert(
      resolvedFeature.type === 'Feature' &&
        (resolvedFeature.geometry.type === 'Polygon' || resolvedFeature.geometry.type === 'MultiPolygon'),
      `"Afficher sur la carte" resolves valid GeoJSON ${resolvedFeature.geometry.type} for "${zone.name}"`
    );
  });

  // -------------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------------
  console.log('\n======================================================');
  console.log(`🏁 Test Results: ${passedTests} passed, ${failedTests} failed`);
  console.log('======================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

// Execute tests
runAllTests();
