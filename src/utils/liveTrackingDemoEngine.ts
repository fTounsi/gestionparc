import { Vehicle, AlertNotification } from '../types/fleet';

export type LiveDemoMode = 'off' | 'osrm_roads' | 'device_gps' | 'guided_story';

export interface MoroccanRoadCorridor {
  id: string;
  nameFr: string;
  nameAr: string;
  originName: string;
  destinationName: string;
  start: [number, number]; // [lat, lng]
  end: [number, number];   // [lat, lng]
  fallbackWaypoints: [number, number][];
}

// High-precision real Moroccan highway coordinates (A1, A3, A5, Casa Ring Road)
export const MOROCCAN_ROAD_CORRIDORS: MoroccanRoadCorridor[] = [
  {
    id: 'a1-casa-rabat',
    nameFr: 'Autoroute A1 : Port de Casablanca → Mohammedia → Rabat',
    nameAr: 'الطريق السيار A1 : ميناء الدار البيضاء ← المحمدية ← الرباط',
    originName: 'Port de Casablanca',
    destinationName: 'Rabat Hay Riad (A1)',
    start: [33.6012, -7.6194],
    end: [33.9692, -6.8712],
    fallbackWaypoints: [
      [33.6012, -7.6194],
      [33.6038, -7.5985],
      [33.6085, -7.5720],
      [33.6142, -7.5480],
      [33.6235, -7.5210],
      [33.6355, -7.4925],
      [33.6490, -7.4630],
      [33.6645, -7.4310],
      [33.6815, -7.3940],
      [33.6960, -7.3650], // Mohammedia A1 Interchange
      [33.7190, -7.3210],
      [33.7450, -7.2690],
      [33.7720, -7.2110],
      [33.7945, -7.1580], // Bouznika Toll
      [33.8290, -7.0920],
      [33.8610, -7.0310], // Skhirat
      [33.9010, -6.9680],
      [33.9380, -6.9150],
      [33.9692, -6.8712],
    ],
  },
  {
    id: 'casa-nouaceur-hub',
    nameFr: 'Axe Logistique A3/N11 : Casablanca Ain Sebaâ → Sidi Maarouf → Aéroport Nouaceur',
    nameAr: 'المحور اللوجستي : عين السبع ← سيدي معروف ← مطار النواصر',
    originName: 'Zone Industrielle Ain Sebaâ',
    destinationName: 'Hub Logistique Nouaceur',
    start: [33.6080, -7.5360],
    end: [33.3745, -7.5810],
    fallbackWaypoints: [
      [33.6080, -7.5360],
      [33.5910, -7.5590],
      [33.5735, -7.5840],
      [33.5560, -7.6090],
      [33.5390, -7.6290],
      [33.5210, -7.6410], // Sidi Maarouf
      [33.4920, -7.6380],
      [33.4610, -7.6240], // Bouskoura
      [33.4280, -7.6080],
      [33.3990, -7.5920],
      [33.3745, -7.5810],
    ],
  },
  {
    id: 'a5-tanger-kenitra',
    nameFr: 'Autoroute A5 : Port Tanger Med → Larache → Kénitra Atlantique',
    nameAr: 'الطريق السيار A5 : طنجة المتوسط ← العرائش ← القنيطرة',
    originName: 'Complexe Tanger Med',
    destinationName: 'Zone Franche Kénitra',
    start: [35.8845, -5.5030],
    end: [34.2610, -6.5802],
    fallbackWaypoints: [
      [35.8845, -5.5030],
      [35.7820, -5.6640],
      [35.6710, -5.8140],
      [35.5120, -5.9410],
      [35.3410, -6.0480],
      [35.1820, -6.1420],
      [34.9450, -6.2410],
      [34.6820, -6.3640],
      [34.4510, -6.4820],
      [34.2610, -6.5802],
    ],
  },
  {
    id: 'a7-marrakech-agadir',
    nameFr: 'Autoroute A3/A7 : Marrakech Guéliz → Chichaoua → Agadir Ait Melloul',
    nameAr: 'الطريق السيار A7 : مراكش ← شيشاوة ← أكادير',
    originName: 'Dépôt Marrakech',
    destinationName: 'Plateforme Agadir',
    start: [31.6340, -8.0120],
    end: [30.4278, -9.5981],
    fallbackWaypoints: [
      [31.6340, -8.0120],
      [31.5920, -8.2410],
      [31.5480, -8.5240],
      [31.4910, -8.7610],
      [31.2140, -9.0120],
      [30.9240, -9.2140],
      [30.6510, -9.4120],
      [30.4278, -9.5981],
    ],
  },
];

/**
 * Computes true compass heading (0..360 deg) from point A to point B.
 */
export function computeBearingDeg(from: [number, number], to: [number, number]): number {
  const lat1 = (from[0] * Math.PI) / 180;
  const lat2 = (to[0] * Math.PI) / 180;
  const dLng = ((to[1] - from[1]) * Math.PI) / 180;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((brng + 360) % 360);
}

/**
 * Computes Haversine distance in kilometers between two [lat, lng] coordinates.
 */
export function computeDistanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h =
    s1 * s1 +
    Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Densifies a polyline so each step is smooth on the map.
 */
export function densifyWaypoints(points: [number, number][], segmentsPerEdge = 4): [number, number][] {
  if (points.length < 2) return points;
  const result: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [lat1, lng1] = points[i];
    const [lat2, lng2] = points[i + 1];
    for (let s = 0; s < segmentsPerEdge; s++) {
      const t = s / segmentsPerEdge;
      result.push([
        Number((lat1 + (lat2 - lat1) * t).toFixed(5)),
        Number((lng1 + (lng2 - lng1) * t).toFixed(5)),
      ]);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

/**
 * Fetches real road-snapped geometry from the free public OSRM Routing API
 * (`router.project-osrm.org`) with automatic fallback to high-precision Moroccan highway waypoints.
 */
export async function fetchOsrmMoroccanRoute(
  corridor: MoroccanRoadCorridor
): Promise<{ waypoints: [number, number][]; source: 'osrm_live_api' | 'moroccan_corridor_cache' }> {
  const [startLat, startLng] = corridor.start;
  const [endLat, endLng] = corridor.end;
  const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const json = await response.json();
      const coords: [number, number][] | undefined = json?.routes?.[0]?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 6) {
        // OSRM returns [lng, lat], convert to Leaflet [lat, lng]
        const latLngs: [number, number][] = coords.map((c) => [
          Number(c[1].toFixed(5)),
          Number(c[0].toFixed(5)),
        ]);
        return {
          waypoints: latLngs,
          source: 'osrm_live_api',
        };
      }
    }
  } catch {
    // Fallback below if offline or rate-limited
  }

  return {
    waypoints: densifyWaypoints(corridor.fallbackWaypoints, 5),
    source: 'moroccan_corridor_cache',
  };
}

export interface GuidedStoryStage {
  stageIndex: 1 | 2 | 3 | 4;
  titleFr: string;
  titleAr: string;
  descriptionFr: string;
  descriptionAr: string;
  speedKmH: number;
  locationName: string;
  triggersAlert?: 'geofence_exit' | 'overspeed';
}

export const GUIDED_STORY_STAGES: GuidedStoryStage[] = [
  {
    stageIndex: 1,
    titleFr: 'Étape 1/4 : Départ Dépôt Port de Casablanca & Prise de Service',
    titleAr: 'المرحلة 1/4 : الانطلاق من مستودع ميناء الدار البيضاء',
    descriptionFr:
      'Le tracteur routier quitte le terminal portuaire via la rocade côtière avec télé-relève GPS active (62 km/h).',
    descriptionAr: 'انطلاق الشاحنة من المحطة المينائية عبر الطريق السريع مع تفعيل التتبع الفوري (62 كم/س).',
    speedKmH: 62,
    locationName: 'Rocade Port de Casablanca (A1)',
  },
  {
    stageIndex: 2,
    titleFr: 'Étape 2/4 : Franchissement Périmètre Géofence Grand Casablanca (Zenata)',
    titleAr: 'المرحلة 2/4 : تجاوز حدود النطاق الجغرافي للدار البيضاء (زناتة)',
    descriptionFr:
      'Franchissement du polygone géofencé à échangeur Zenata → Déclenchement automatique d’une alerte "Sortie de zone".',
    descriptionAr: 'عبور حدود النطاق الجغرافي عند بدال زناتة ← إطلاق تنبيه تلقائي بالخروج من المنطقة.',
    speedKmH: 88,
    locationName: 'Échangeur A1 Zenata / Ain Harrouda',
    triggersAlert: 'geofence_exit',
  },
  {
    stageIndex: 3,
    titleFr: 'Étape 3/4 : Incident Critique — Excès de Vitesse sur Autoroute A1 (128 km/h)',
    titleAr: 'المرحلة 3/4 : حادث حرج — تجاوز السرعة المسموحة على الطريق السيار A1 (128 كم/س)',
    descriptionFr:
      'Dépassement du seuil poids lourds (128 km/h vs 90 km/h max) à Mohammedia → Alerte Critique + Notification Mobile & Rapport.',
    descriptionAr: 'تجاوز السرعة القصوى للشاحنات (128 كم/س مقابل 90 كم/س) بالمحمدية ← تنبيه حرج فوري.',
    speedKmH: 128,
    locationName: 'Autoroute A1 PK-28 Mohammedia Est',
    triggersAlert: 'overspeed',
  },
  {
    stageIndex: 4,
    titleFr: 'Étape 4/4 : Régulation Vitesse (84 km/h) & Traçabilité Audit CSV/PDF',
    titleAr: 'المرحلة 4/4 : استقرار السرعة (84 كم/س) وتوثيق السجل للتصدير CSV/PDF',
    descriptionFr:
      'Ralentissement sécurisé vers Bouznika (84 km/h). Tous les événements sont horodatés dans l’onglet Rapports & Mobile.',
    descriptionAr: 'عودة السرعة إلى المستوى الآمن نحو بوزنيقة (84 كم/س) مع تسجيل كافة الأحداث في التقارير.',
    speedKmH: 84,
    locationName: 'Autoroute A1 Axe Mohammedia - Bouznika',
  },
];

export function createScenarioAlert(
  type: 'geofence_exit' | 'overspeed',
  vehicle: Vehicle
): AlertNotification {
  const nowStr = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  if (type === 'geofence_exit') {
    return {
      id: `alt-demo-geo-${Date.now()}`,
      type: 'geofence_exit',
      severity: 'warning',
      vehicleId: vehicle.id,
      vehiclePlate: vehicle.plate,
      title: `SORTIE DE GÉOFENCE DÉTECTÉE : ${vehicle.plate} (Périmètre Casablanca)`,
      titleAr: `خروج من النطاق الجغرافي المحدد: ${vehicle.plate} (الدار البيضاء)`,
      message: `Le véhicule ${vehicle.plate} (${vehicle.brand} ${vehicle.model}) a franchi la limite nord du polygone Grand Casablanca sur l'A1 (Zenata) à ${nowStr}.`,
      messageAr: `المركبة ${vehicle.plate} غادرت حدود النطاق الجغرافي للدار البيضاء عبر الطريق السيار A1 (زناتة).`,
      timestamp: nowStr,
      latitude: vehicle.latitude,
      longitude: vehicle.longitude,
      acknowledged: false,
      speed: vehicle.speedKmH,
    };
  }

  return {
    id: `alt-demo-spd-${Date.now()}`,
    type: 'overspeed',
    severity: 'critical',
    vehicleId: vehicle.id,
    vehiclePlate: vehicle.plate,
    title: `EXCÈS DE VITESSE CRITIQUE SUR A1 : ${vehicle.plate} (128 km/h)`,
    titleAr: `تجاوز خطير للسرعة على الطريق السيار A1 : ${vehicle.plate} (128 كم/س)`,
    message: `Vitesse mesurée à 128 km/h (Seuil autorisé : 90 km/h) sur l'Autoroute A1 Mohammedia Est à ${nowStr}. Conducteur : ${vehicle.assignedDriver?.name || 'Assigné'}.`,
    messageAr: `تم رصد سرعة 128 كم/س (الحد المسموح: 90 كم/س) على الطريق السيار A1 المحمدية.`,
    timestamp: nowStr,
    latitude: vehicle.latitude,
    longitude: vehicle.longitude,
    acknowledged: false,
    speed: 128,
    threshold: '90 km/h',
  };
}
