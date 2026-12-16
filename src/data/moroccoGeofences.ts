import { GeofenceZone, GeofenceRuleType, GeoJSONGeofenceFeature } from '../types/fleet';

export interface MoroccanRegionPreset {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string;
  capital: string;
  center: [number, number];
  radiusMeters: number;
  polygon: [number, number][];
  defaultSpeedLimit: number;
  majorCities: string[];
  color: string;
}

export interface MoroccanCityPreset {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string;
  regionId: string;
  regionName: string;
  center: [number, number];
  radiusMeters: number;
  polygon: [number, number][];
  defaultSpeedLimit: number;
  plateCode: string;
}

/**
 * Helper to generate an octagonal administrative boundary polygon around a center & radius
 * or custom lat/lng span for clean, accurate rendering on Leaflet and ray-casting containment.
 */
function createBoundaryPolygon(
  center: [number, number],
  latSpan: number,
  lngSpan: number
): [number, number][] {
  const [lat, lng] = center;
  const k = 0.72;
  return [
    [Number((lat + latSpan).toFixed(5)), Number(lng.toFixed(5))],
    [Number((lat + latSpan * k).toFixed(5)), Number((lng + lngSpan * k).toFixed(5))],
    [Number(lat.toFixed(5)), Number((lng + lngSpan).toFixed(5))],
    [Number((lat - latSpan * k).toFixed(5)), Number((lng + lngSpan * k).toFixed(5))],
    [Number((lat - latSpan).toFixed(5)), Number(lng.toFixed(5))],
    [Number((lat - latSpan * k).toFixed(5)), Number((lng - lngSpan * k).toFixed(5))],
    [Number(lat.toFixed(5)), Number((lng - lngSpan).toFixed(5))],
    [Number((lat + latSpan * k).toFixed(5)), Number((lng - lngSpan * k).toFixed(5))],
    [Number((lat + latSpan).toFixed(5)), Number(lng.toFixed(5))],
  ];
}

/**
 * All 12 Official Administrative Regions of Morocco (Découpage Régional du Royaume)
 */
export const MOROCCAN_REGIONS: MoroccanRegionPreset[] = [
  {
    id: 'reg-casa-settat',
    name: 'Casablanca-Settat',
    nameAr: 'الدار البيضاء - سطات',
    nameEn: 'Casablanca-Settat',
    capital: 'Casablanca',
    center: [33.25, -7.65],
    radiusMeters: 68000,
    polygon: [
      [33.76, -7.30],
      [33.55, -7.05],
      [32.65, -7.25],
      [32.50, -8.35],
      [33.25, -8.65],
      [33.65, -7.75],
      [33.76, -7.30],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Casablanca', 'Mohammedia', 'Settat', 'El Jadida', 'Berrechid', 'Bouskoura'],
    color: '#059669',
  },
  {
    id: 'reg-rabat-sale-kenitra',
    name: 'Rabat-Salé-Kénitra',
    nameAr: 'الرباط - سلا - القنيطرة',
    nameEn: 'Rabat-Salé-Kénitra',
    capital: 'Rabat',
    center: [34.20, -6.50],
    radiusMeters: 62000,
    polygon: [
      [34.85, -6.20],
      [34.65, -5.65],
      [33.75, -5.95],
      [33.76, -7.05],
      [34.05, -6.90],
      [34.85, -6.20],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Rabat', 'Salé', 'Kénitra', 'Témara', 'Skhirat'],
    color: '#2563eb',
  },
  {
    id: 'reg-tanger-tetouan-alhoceima',
    name: 'Tanger-Tétouan-Al Hoceïma',
    nameAr: 'طنجة - تطوان - الحسيمة',
    nameEn: 'Tangier-Tetouan-Al Hoceima',
    capital: 'Tanger',
    center: [35.45, -5.40],
    radiusMeters: 72000,
    polygon: [
      [35.92, -5.95],
      [35.90, -5.25],
      [35.25, -3.85],
      [34.75, -4.55],
      [34.88, -6.15],
      [35.92, -5.95],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Tanger', 'Tétouan', 'Al Hoceïma', 'Larache', 'Chefchaouen'],
    color: '#0891b2',
  },
  {
    id: 'reg-marrakech-safi',
    name: 'Marrakech-Safi',
    nameAr: 'مراكش - آسفي',
    nameEn: 'Marrakech-Safi',
    capital: 'Marrakech',
    center: [31.65, -8.35],
    radiusMeters: 80000,
    polygon: [
      [32.45, -9.25],
      [32.35, -7.55],
      [31.20, -7.45],
      [31.05, -9.75],
      [31.55, -9.80],
      [32.45, -9.25],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Marrakech', 'Safi', 'Essaouira', 'Benguerir'],
    color: '#d97706',
  },
  {
    id: 'reg-fes-meknes',
    name: 'Fès-Meknès',
    nameAr: 'فاس - مكناس',
    nameEn: 'Fez-Meknes',
    capital: 'Fès',
    center: [33.95, -4.95],
    radiusMeters: 75000,
    polygon: [
      [34.60, -5.45],
      [34.55, -3.85],
      [33.15, -4.10],
      [33.30, -5.75],
      [34.60, -5.45],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Fès', 'Meknès', 'Taza', 'Ifrane'],
    color: '#7c3aed',
  },
  {
    id: 'reg-souss-massa',
    name: 'Souss-Massa',
    nameAr: 'سوس - ماسة',
    nameEn: 'Souss-Massa',
    capital: 'Agadir',
    center: [30.30, -9.15],
    radiusMeters: 78000,
    polygon: [
      [30.85, -9.85],
      [30.75, -7.95],
      [29.45, -8.25],
      [29.55, -10.05],
      [30.85, -9.85],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Agadir', 'Inezgane', 'Taroudant', 'Tiznit'],
    color: '#059669',
  },
  {
    id: 'reg-oriental',
    name: 'L’Oriental',
    nameAr: 'الجهة الشرقية (وجدة - الناظور)',
    nameEn: 'Oriental Region',
    capital: 'Oujda',
    center: [34.55, -2.45],
    radiusMeters: 85000,
    polygon: [
      [35.30, -3.50],
      [35.10, -1.85],
      [32.50, -1.95],
      [33.50, -3.65],
      [35.30, -3.50],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Oujda', 'Nador', 'Berkane', 'Taourirt'],
    color: '#2563eb',
  },
  {
    id: 'reg-beni-mellal-khenifra',
    name: 'Béni Mellal-Khénifra',
    nameAr: 'بني ملال - خنيفرة',
    nameEn: 'Beni Mellal-Khenifra',
    capital: 'Béni Mellal',
    center: [32.50, -6.35],
    radiusMeters: 65000,
    polygon: [
      [33.25, -6.90],
      [33.15, -5.35],
      [31.85, -5.95],
      [32.05, -7.10],
      [33.25, -6.90],
    ],
    defaultSpeedLimit: 90,
    majorCities: ['Béni Mellal', 'Khouribga', 'Khénifra', 'Fquih Ben Salah'],
    color: '#0d9488',
  },
  {
    id: 'reg-draa-tafilalet',
    name: 'Drâa-Tafilalet',
    nameAr: 'درعة - تافيلالت',
    nameEn: 'Draa-Tafilalet',
    capital: 'Errachidia',
    center: [31.40, -5.30],
    radiusMeters: 90000,
    polygon: [
      [32.45, -6.10],
      [32.35, -3.90],
      [30.10, -4.50],
      [30.35, -6.95],
      [32.45, -6.10],
    ],
    defaultSpeedLimit: 90,
    majorCities: ['Errachidia', 'Ouarzazate', 'Zagora', 'Midelt'],
    color: '#ea580c',
  },
  {
    id: 'reg-guelmim-oued-noun',
    name: 'Guelmim-Oued Noun',
    nameAr: 'كلميم - واد نون',
    nameEn: 'Guelmim-Oued Noun',
    capital: 'Guelmim',
    center: [28.75, -10.30],
    radiusMeters: 80000,
    polygon: [
      [29.45, -10.50],
      [29.25, -8.85],
      [28.05, -9.50],
      [28.15, -11.45],
      [29.45, -10.50],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Guelmim', 'Tan-Tan', 'Sidi Ifni'],
    color: '#d97706',
  },
  {
    id: 'reg-laayoune-sakia',
    name: 'Laâyoune-Sakia El Hamra',
    nameAr: 'العيون - الساقية الحمراء',
    nameEn: 'Laayoune-Sakia El Hamra',
    capital: 'Laâyoune',
    center: [26.85, -12.80],
    radiusMeters: 95000,
    polygon: [
      [27.85, -13.10],
      [27.65, -10.50],
      [25.60, -11.80],
      [25.95, -14.55],
      [27.85, -13.10],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Laâyoune', 'Boujdour', 'Smara'],
    color: '#0284c7',
  },
  {
    id: 'reg-dakhla-oued-eddahab',
    name: 'Dakhla-Oued Ed-Dahab',
    nameAr: 'الداخلة - وادي الذهب',
    nameEn: 'Dakhla-Oued Ed-Dahab',
    capital: 'Dakhla',
    center: [23.70, -15.85],
    radiusMeters: 95000,
    polygon: [
      [25.10, -14.85],
      [24.85, -13.00],
      [21.35, -15.20],
      [21.35, -17.05],
      [25.10, -14.85],
    ],
    defaultSpeedLimit: 100,
    majorCities: ['Dakhla', 'Bir Gandouz'],
    color: '#059669',
  },
];

/**
 * 20 Major Moroccan Cities with Urban/Metropolitan Boundary Polygons
 */
export const MOROCCAN_CITIES: MoroccanCityPreset[] = [
  {
    id: 'city-casablanca',
    name: 'Casablanca',
    nameAr: 'الدار البيضاء',
    nameEn: 'Casablanca',
    regionId: 'reg-casa-settat',
    regionName: 'Casablanca-Settat',
    center: [33.5731, -7.5898],
    radiusMeters: 14000,
    polygon: createBoundaryPolygon([33.5731, -7.5898], 0.11, 0.14),
    defaultSpeedLimit: 60,
    plateCode: '6',
  },
  {
    id: 'city-rabat',
    name: 'Rabat',
    nameAr: 'الرباط',
    nameEn: 'Rabat',
    regionId: 'reg-rabat-sale-kenitra',
    regionName: 'Rabat-Salé-Kénitra',
    center: [33.9716, -6.8498],
    radiusMeters: 9500,
    polygon: createBoundaryPolygon([33.9716, -6.8498], 0.08, 0.09),
    defaultSpeedLimit: 60,
    plateCode: '1',
  },
  {
    id: 'city-marrakech',
    name: 'Marrakech',
    nameAr: 'مراكش',
    nameEn: 'Marrakech',
    regionId: 'reg-marrakech-safi',
    regionName: 'Marrakech-Safi',
    center: [31.6295, -7.9811],
    radiusMeters: 11000,
    polygon: createBoundaryPolygon([31.6295, -7.9811], 0.09, 0.11),
    defaultSpeedLimit: 60,
    plateCode: '26',
  },
  {
    id: 'city-tanger',
    name: 'Tanger',
    nameAr: 'طنجة',
    nameEn: 'Tangier',
    regionId: 'reg-tanger-tetouan-alhoceima',
    regionName: 'Tanger-Tétouan-Al Hoceïma',
    center: [35.7595, -5.8340],
    radiusMeters: 11500,
    polygon: createBoundaryPolygon([35.7595, -5.8340], 0.09, 0.11),
    defaultSpeedLimit: 60,
    plateCode: '40',
  },
  {
    id: 'city-fes',
    name: 'Fès',
    nameAr: 'فاس',
    nameEn: 'Fez',
    regionId: 'reg-fes-meknes',
    regionName: 'Fès-Meknès',
    center: [34.0181, -5.0078],
    radiusMeters: 10000,
    polygon: createBoundaryPolygon([34.0181, -5.0078], 0.085, 0.10),
    defaultSpeedLimit: 60,
    plateCode: '15',
  },
  {
    id: 'city-agadir',
    name: 'Agadir',
    nameAr: 'أكادير',
    nameEn: 'Agadir',
    regionId: 'reg-souss-massa',
    regionName: 'Souss-Massa',
    center: [30.4278, -9.5981],
    radiusMeters: 10500,
    polygon: createBoundaryPolygon([30.4278, -9.5981], 0.085, 0.10),
    defaultSpeedLimit: 60,
    plateCode: '33',
  },
  {
    id: 'city-meknes',
    name: 'Meknès',
    nameAr: 'مكناس',
    nameEn: 'Meknes',
    regionId: 'reg-fes-meknes',
    regionName: 'Fès-Meknès',
    center: [33.8935, -5.5473],
    radiusMeters: 8500,
    polygon: createBoundaryPolygon([33.8935, -5.5473], 0.075, 0.085),
    defaultSpeedLimit: 60,
    plateCode: '6',
  },
  {
    id: 'city-oujda',
    name: 'Oujda',
    nameAr: 'وجدة',
    nameEn: 'Oujda',
    regionId: 'reg-oriental',
    regionName: 'L’Oriental',
    center: [34.6814, -1.9086],
    radiusMeters: 8500,
    polygon: createBoundaryPolygon([34.6814, -1.9086], 0.075, 0.085),
    defaultSpeedLimit: 60,
    plateCode: '48',
  },
  {
    id: 'city-kenitra',
    name: 'Kénitra',
    nameAr: 'القنيطرة',
    nameEn: 'Kenitra',
    regionId: 'reg-rabat-sale-kenitra',
    regionName: 'Rabat-Salé-Kénitra',
    center: [34.2610, -6.5802],
    radiusMeters: 8000,
    polygon: createBoundaryPolygon([34.2610, -6.5802], 0.07, 0.08),
    defaultSpeedLimit: 60,
    plateCode: '4',
  },
  {
    id: 'city-tetouan',
    name: 'Tétouan',
    nameAr: 'تطوان',
    nameEn: 'Tetouan',
    regionId: 'reg-tanger-tetouan-alhoceima',
    regionName: 'Tanger-Tétouan-Al Hoceïma',
    center: [35.5785, -5.3684],
    radiusMeters: 7500,
    polygon: createBoundaryPolygon([35.5785, -5.3684], 0.065, 0.075),
    defaultSpeedLimit: 60,
    plateCode: '44',
  },
  {
    id: 'city-sale',
    name: 'Salé',
    nameAr: 'سلا',
    nameEn: 'Sale',
    regionId: 'reg-rabat-sale-kenitra',
    regionName: 'Rabat-Salé-Kénitra',
    center: [34.0531, -6.7985],
    radiusMeters: 7500,
    polygon: createBoundaryPolygon([34.0531, -6.7985], 0.065, 0.075),
    defaultSpeedLimit: 60,
    plateCode: '2',
  },
  {
    id: 'city-mohammedia',
    name: 'Mohammedia',
    nameAr: 'المحمدية',
    nameEn: 'Mohammedia',
    regionId: 'reg-casa-settat',
    regionName: 'Casablanca-Settat',
    center: [33.6861, -7.3829],
    radiusMeters: 7000,
    polygon: createBoundaryPolygon([33.6861, -7.3829], 0.06, 0.075),
    defaultSpeedLimit: 60,
    plateCode: '7',
  },
  {
    id: 'city-bouskoura',
    name: 'Bouskoura / Nouaceur',
    nameAr: 'بوسكورة / النواصر',
    nameEn: 'Bouskoura / Nouaceur',
    regionId: 'reg-casa-settat',
    regionName: 'Casablanca-Settat',
    center: [33.4489, -7.6486],
    radiusMeters: 7500,
    polygon: createBoundaryPolygon([33.4489, -7.6486], 0.065, 0.08),
    defaultSpeedLimit: 60,
    plateCode: '6',
  },
  {
    id: 'city-eljadida',
    name: 'El Jadida',
    nameAr: 'الجديدة',
    nameEn: 'El Jadida',
    regionId: 'reg-casa-settat',
    regionName: 'Casablanca-Settat',
    center: [33.2316, -8.5007],
    radiusMeters: 7500,
    polygon: createBoundaryPolygon([33.2316, -8.5007], 0.065, 0.075),
    defaultSpeedLimit: 60,
    plateCode: '8',
  },
  {
    id: 'city-settat',
    name: 'Settat',
    nameAr: 'سطات',
    nameEn: 'Settat',
    regionId: 'reg-casa-settat',
    regionName: 'Casablanca-Settat',
    center: [33.0010, -7.6166],
    radiusMeters: 6500,
    polygon: createBoundaryPolygon([33.0010, -7.6166], 0.055, 0.065),
    defaultSpeedLimit: 60,
    plateCode: '9',
  },
  {
    id: 'city-benimellal',
    name: 'Béni Mellal',
    nameAr: 'بني ملال',
    nameEn: 'Beni Mellal',
    regionId: 'reg-beni-mellal-khenifra',
    regionName: 'Béni Mellal-Khénifra',
    center: [32.3373, -6.3498],
    radiusMeters: 7000,
    polygon: createBoundaryPolygon([32.3373, -6.3498], 0.06, 0.07),
    defaultSpeedLimit: 60,
    plateCode: '20',
  },
  {
    id: 'city-nador',
    name: 'Nador',
    nameAr: 'الناظور',
    nameEn: 'Nador',
    regionId: 'reg-oriental',
    regionName: 'L’Oriental',
    center: [35.1681, -2.9335],
    radiusMeters: 7500,
    polygon: createBoundaryPolygon([35.1681, -2.9335], 0.065, 0.075),
    defaultSpeedLimit: 60,
    plateCode: '50',
  },
  {
    id: 'city-safi',
    name: 'Safi',
    nameAr: 'آسفي',
    nameEn: 'Safi',
    regionId: 'reg-marrakech-safi',
    regionName: 'Marrakech-Safi',
    center: [32.2994, -9.2372],
    radiusMeters: 7500,
    polygon: createBoundaryPolygon([32.2994, -9.2372], 0.065, 0.075),
    defaultSpeedLimit: 60,
    plateCode: '28',
  },
  {
    id: 'city-laayoune',
    name: 'Laâyoune',
    nameAr: 'العيون',
    nameEn: 'Laayoune',
    regionId: 'reg-laayoune-sakia',
    regionName: 'Laâyoune-Sakia El Hamra',
    center: [27.1536, -13.2033],
    radiusMeters: 8500,
    polygon: createBoundaryPolygon([27.1536, -13.2033], 0.075, 0.085),
    defaultSpeedLimit: 60,
    plateCode: '57',
  },
  {
    id: 'city-dakhla',
    name: 'Dakhla',
    nameAr: 'الداخلة',
    nameEn: 'Dakhla',
    regionId: 'reg-dakhla-oued-eddahab',
    regionName: 'Dakhla-Oued Ed-Dahab',
    center: [23.6848, -15.9580],
    radiusMeters: 8500,
    polygon: createBoundaryPolygon([23.6848, -15.9580], 0.075, 0.085),
    defaultSpeedLimit: 60,
    plateCode: '73',
  },
];

/**
 * Builds a complete GeofenceZone from selected Moroccan cities or regions.
 */
export function buildGeofenceFromSelection(params: {
  scopeType: 'city' | 'region';
  selectedCityIds: string[];
  selectedRegionIds: string[];
  ruleType: GeofenceRuleType;
  speedLimitKmH: number;
  assignedVehicleIds: string[];
  customName?: string;
}): GeofenceZone {
  const {
    scopeType,
    selectedCityIds,
    selectedRegionIds,
    ruleType,
    speedLimitKmH,
    assignedVehicleIds,
    customName,
  } = params;

  const isRestricted = ruleType === 'forbidden_to_enter';
  const isConfinement = ruleType === 'must_stay_inside';
  const zoneType: 'allowed' | 'restricted' | 'depot' = isRestricted
    ? 'restricted'
    : isConfinement
    ? 'allowed'
    : 'depot';

  const color = isRestricted ? '#ef4444' : isConfinement ? '#059669' : '#2563eb';

  if (scopeType === 'region') {
    const regions = MOROCCAN_REGIONS.filter((r) => selectedRegionIds.includes(r.id));
    const chosen = regions.length > 0 ? regions : [MOROCCAN_REGIONS[0]];
    const namesFr = chosen.map((r) => r.name).join(' + ');
    const namesAr = chosen.map((r) => r.nameAr).join(' + ');
    const multiPolygons = chosen.map((r) => r.polygon);

    const avgLat = chosen.reduce((acc, r) => acc + r.center[0], 0) / chosen.length;
    const avgLng = chosen.reduce((acc, r) => acc + r.center[1], 0) / chosen.length;

    const rulePrefixFr = isRestricted
      ? 'Région Interdite (No-Go)'
      : isConfinement
      ? 'Région Autorisée'
      : 'Région Surveillée';

    const rulePrefixAr = isRestricted
      ? 'جهة محظورة'
      : isConfinement
      ? 'جهة مصرح بها'
      : 'جهة مراقبة';

    const geoJsonFeature = createGeoJsonFeatureFromPolygons({
      id: chosen.map((r) => r.id).join('+'),
      name: namesFr,
      nameAr: namesAr,
      scopeType: 'region',
      adminLevel: 'region',
      regionName: namesFr,
      speedLimitKmH,
      ruleType,
      polygons: multiPolygons,
    });

    return {
      id: `geo-reg-${Date.now()}`,
      name: customName?.trim() || `${rulePrefixFr} : ${namesFr}`,
      nameAr: `${rulePrefixAr} : ${namesAr}`,
      type: zoneType,
      ruleType,
      color,
      scopeType: 'region',
      selectedRegions: chosen.map((r) => r.name),
      shapeType: 'polygon',
      coordinates: chosen[0].polygon,
      multiPolygons,
      geoJsonFeature,
      center: [Number(avgLat.toFixed(5)), Number(avgLng.toFixed(5))],
      radiusMeters: chosen[0].radiusMeters,
      speedLimitKmH,
      assignedVehicleIds,
      notifyOnExit: ruleType !== 'forbidden_to_enter',
      notifyOnEntry: ruleType !== 'must_stay_inside',
      notifyOnSpeeding: true,
      active: true,
      city: namesFr,
      description: isConfinement
        ? `Alerte immédiate si un véhicule affecté quitte ou dépasse la région : ${namesFr}.`
        : isRestricted
        ? `Alerte immédiate si un véhicule affecté entre ou traverse la région interdite : ${namesFr}.`
        : `Surveillance des passages et de la vitesse (${speedLimitKmH} km/h max) dans la région : ${namesFr}.`,
      descriptionAr: isConfinement
        ? `إنذار فوري في حال مغادرة أو تجاوز المركبة لحدود جهة: ${namesAr}.`
        : isRestricted
        ? `إنذار فوري عند دخول أو عبور المركبة للجهة المحظورة: ${namesAr}.`
        : `مراقبة العبور والسرعة القصوى (${speedLimitKmH} كم/س) داخل جهة: ${namesAr}.`,
    };
  }

  // City selection mode
  const cities = MOROCCAN_CITIES.filter((c) => selectedCityIds.includes(c.id));
  const chosen = cities.length > 0 ? cities : [MOROCCAN_CITIES[0]];
  const namesFr = chosen.map((c) => c.name).join(' + ');
  const namesAr = chosen.map((c) => c.nameAr).join(' + ');
  const multiPolygons = chosen.map((c) => c.polygon);

  const avgLat = chosen.reduce((acc, c) => acc + c.center[0], 0) / chosen.length;
  const avgLng = chosen.reduce((acc, c) => acc + c.center[1], 0) / chosen.length;

  const rulePrefixFr = isRestricted
    ? 'Ville(s) Interdite(s)'
    : isConfinement
    ? 'Périmètre Ville(s)'
    : 'Contrôle Ville(s)';

  const rulePrefixAr = isRestricted
    ? 'مدن محظورة'
    : isConfinement
    ? 'نطاق المدن المسموح'
    : 'مراقبة المدن';

  const geoJsonFeature = createGeoJsonFeatureFromPolygons({
    id: chosen.map((c) => c.id).join('+'),
    name: namesFr,
    nameAr: namesAr,
    scopeType: 'city',
    adminLevel: 'city',
    regionName: chosen[0].regionName,
    speedLimitKmH,
    ruleType,
    polygons: multiPolygons,
  });

  return {
    id: `geo-city-${Date.now()}`,
    name: customName?.trim() || `${rulePrefixFr} : ${namesFr}`,
    nameAr: `${rulePrefixAr} : ${namesAr}`,
    type: zoneType,
    ruleType,
    color,
    scopeType: 'city',
    selectedCities: chosen.map((c) => c.name),
    shapeType: 'polygon',
    coordinates: chosen[0].polygon,
    multiPolygons,
    geoJsonFeature,
    center: [Number(avgLat.toFixed(5)), Number(avgLng.toFixed(5))],
    radiusMeters: chosen[0].radiusMeters,
    speedLimitKmH,
    assignedVehicleIds,
    notifyOnExit: ruleType !== 'forbidden_to_enter',
    notifyOnEntry: ruleType !== 'must_stay_inside',
    notifyOnSpeeding: true,
    active: true,
    city: namesFr,
    description: isConfinement
      ? `Alerte immédiate si le véhicule dépasse ou sort de : ${namesFr} (Vitesse max ${speedLimitKmH} km/h).`
      : isRestricted
      ? `Alerte immédiate si le véhicule entre ou traverse : ${namesFr}.`
      : `Pointage automatique des entrées/sorties pour : ${namesFr}.`,
    descriptionAr: isConfinement
      ? `تنبيه فوري إذا تجاوزت المركبة أو غادرت مدينة: ${namesAr}.`
      : isRestricted
      ? `تنبيه فوري إذا دخلت المركبة أو عبرت مدينة: ${namesAr}.`
      : `تسجيل تلقائي للدخول والخروج في مدينة: ${namesAr}.`,
  };
}

/**
 * Converts a [lat, lng][] ring into an RFC 7946 GeoJSON [lng, lat][] linear ring.
 */
export function latLngPolygonToGeoJsonRing(polygon: [number, number][]): number[][] {
  const ring = polygon.map(([lat, lng]) => [Number(lng.toFixed(5)), Number(lat.toFixed(5))]);
  if (
    ring.length > 0 &&
    (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])
  ) {
    ring.push([...ring[0]]);
  }
  return ring;
}

/**
 * Builds an RFC 7946 GeoJSON Feature<Polygon | MultiPolygon> from 1 or more [lat, lng][] polygons.
 */
export function createGeoJsonFeatureFromPolygons(params: {
  id: string;
  name: string;
  nameAr?: string;
  scopeType: 'city' | 'region' | 'custom';
  adminLevel: 'city' | 'region' | 'custom';
  regionName?: string;
  speedLimitKmH?: number;
  ruleType?: GeofenceRuleType;
  polygons: [number, number][][];
}): GeoJSONGeofenceFeature {
  const rings = params.polygons.map((poly) => latLngPolygonToGeoJsonRing(poly));

  return {
    type: 'Feature',
    properties: {
      id: params.id,
      name: params.name,
      nameAr: params.nameAr,
      scopeType: params.scopeType,
      adminLevel: params.adminLevel,
      regionName: params.regionName,
      speedLimitKmH: params.speedLimitKmH,
      ruleType: params.ruleType,
    },
    geometry:
      rings.length <= 1
        ? {
            type: 'Polygon',
            coordinates: [rings[0] || []],
          }
        : {
            type: 'MultiPolygon',
            coordinates: rings.map((r) => [r]),
          },
  };
}

export interface MoroccoGeoSearchOption {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string;
  scopeType: 'city' | 'region';
  regionName: string;
  plateCode?: string;
  defaultSpeedLimit: number;
  center: [number, number];
  radiusMeters: number;
  polygon: [number, number][];
  geoJsonFeature: GeoJSONGeofenceFeature;
}

/**
 * Unified Search-Select Catalog combining all 20 Moroccan Cities and 12 Moroccan Regions
 * with pre-mapped GeoJSON Polygon boundaries.
 */
export const MOROCCO_GEOJSON_OPTIONS: MoroccoGeoSearchOption[] = [
  ...MOROCCAN_CITIES.map((city) => ({
    id: city.id,
    name: city.name,
    nameAr: city.nameAr,
    nameEn: city.nameEn,
    scopeType: 'city' as const,
    regionName: city.regionName,
    plateCode: city.plateCode,
    defaultSpeedLimit: city.defaultSpeedLimit,
    center: city.center,
    radiusMeters: city.radiusMeters,
    polygon: city.polygon,
    geoJsonFeature: createGeoJsonFeatureFromPolygons({
      id: city.id,
      name: city.name,
      nameAr: city.nameAr,
      scopeType: 'city',
      adminLevel: 'city',
      regionName: city.regionName,
      speedLimitKmH: city.defaultSpeedLimit,
      polygons: [city.polygon],
    }),
  })),
  ...MOROCCAN_REGIONS.map((region) => ({
    id: region.id,
    name: region.name,
    nameAr: region.nameAr,
    nameEn: region.nameEn,
    scopeType: 'region' as const,
    regionName: region.name,
    defaultSpeedLimit: region.defaultSpeedLimit,
    center: region.center,
    radiusMeters: region.radiusMeters,
    polygon: region.polygon,
    geoJsonFeature: createGeoJsonFeatureFromPolygons({
      id: region.id,
      name: region.name,
      nameAr: region.nameAr,
      scopeType: 'region',
      adminLevel: 'region',
      regionName: region.name,
      speedLimitKmH: region.defaultSpeedLimit,
      polygons: [region.polygon],
    }),
  })),
];

/**
 * Automatically maps any Moroccan city or region (by ID or French/Arabic/English name)
 * to its corresponding GeoJSON boundary Feature and preset metadata.
 */
export function mapCityOrRegionToGeoJsonBoundary(
  queryNameOrId: string
): MoroccoGeoSearchOption | null {
  const normalized = queryNameOrId.trim().toLowerCase();
  if (!normalized) return null;

  return (
    MOROCCO_GEOJSON_OPTIONS.find(
      (opt) =>
        opt.id.toLowerCase() === normalized ||
        opt.name.toLowerCase() === normalized ||
        opt.nameEn.toLowerCase() === normalized ||
        opt.nameAr === queryNameOrId.trim() ||
        opt.name.toLowerCase().includes(normalized)
    ) || null
  );
}

/**
 * Resolves the RFC 7946 GeoJSON Feature<Polygon | MultiPolygon> for any GeofenceZone.
 * Automatically maps selected Moroccan cities or regions to their official GeoJSON polygon boundaries.
 */
export function resolveGeofenceGeoJsonFeature(zone: GeofenceZone): GeoJSONGeofenceFeature {
  if (zone.geoJsonFeature) {
    return zone.geoJsonFeature;
  }

  // 1. Check selectedCities
  if (zone.selectedCities && zone.selectedCities.length > 0) {
    const matchedCities = zone.selectedCities
      .map((cityName) => mapCityOrRegionToGeoJsonBoundary(cityName))
      .filter((opt): opt is MoroccoGeoSearchOption => opt !== null);

    if (matchedCities.length > 0) {
      return createGeoJsonFeatureFromPolygons({
        id: zone.id,
        name: matchedCities.map((c) => c.name).join(' + '),
        nameAr: matchedCities.map((c) => c.nameAr).join(' + '),
        scopeType: 'city',
        adminLevel: 'city',
        regionName: matchedCities[0].regionName,
        speedLimitKmH: zone.speedLimitKmH,
        ruleType: zone.ruleType,
        polygons: matchedCities.map((c) => c.polygon),
      });
    }
  }

  // 2. Check selectedRegions
  if (zone.selectedRegions && zone.selectedRegions.length > 0) {
    const matchedRegions = zone.selectedRegions
      .map((regName) => mapCityOrRegionToGeoJsonBoundary(regName))
      .filter((opt): opt is MoroccoGeoSearchOption => opt !== null);

    if (matchedRegions.length > 0) {
      return createGeoJsonFeatureFromPolygons({
        id: zone.id,
        name: matchedRegions.map((r) => r.name).join(' + '),
        nameAr: matchedRegions.map((r) => r.nameAr).join(' + '),
        scopeType: 'region',
        adminLevel: 'region',
        regionName: matchedRegions[0].regionName,
        speedLimitKmH: zone.speedLimitKmH,
        ruleType: zone.ruleType,
        polygons: matchedRegions.map((r) => r.polygon),
      });
    }
  }

  // 3. Check zone.city string (supports single or 'CityA + CityB')
  if (zone.city) {
    const parts = zone.city.split('+').map((s) => s.trim());
    const matchedOptions = parts
      .map((part) => mapCityOrRegionToGeoJsonBoundary(part))
      .filter((opt): opt is MoroccoGeoSearchOption => opt !== null);

    if (matchedOptions.length > 0) {
      const scope = matchedOptions[0].scopeType;
      return createGeoJsonFeatureFromPolygons({
        id: zone.id,
        name: matchedOptions.map((o) => o.name).join(' + '),
        nameAr: matchedOptions.map((o) => o.nameAr).join(' + '),
        scopeType: scope,
        adminLevel: scope,
        regionName: matchedOptions[0].regionName,
        speedLimitKmH: zone.speedLimitKmH,
        ruleType: zone.ruleType,
        polygons: matchedOptions.map((o) => o.polygon),
      });
    }
  }

  // 4. Fallback to zone.multiPolygons or zone.coordinates
  const fallbackPolygons =
    zone.multiPolygons && zone.multiPolygons.length > 0
      ? zone.multiPolygons
      : zone.coordinates && zone.coordinates.length >= 3
      ? [zone.coordinates]
      : [];

  return createGeoJsonFeatureFromPolygons({
    id: zone.id,
    name: zone.name,
    nameAr: zone.nameAr,
    scopeType: zone.scopeType || 'custom',
    adminLevel: zone.scopeType || 'custom',
    regionName: zone.city,
    speedLimitKmH: zone.speedLimitKmH,
    ruleType: zone.ruleType,
    polygons: fallbackPolygons,
  });
}


