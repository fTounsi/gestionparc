import { Vehicle, Driver, AlertNotification, DriverAward } from '../types/fleet';

/**
 * Hierarchical Department -> Divisions taxonomy for Moroccan Enterprise Fleet
 */
export const DEPARTMENT_DIVISIONS_MAP: Record<string, string[]> = {
  'Direction Flotte Poids Lourds': [
    'Division Grand Routier (A1/A5)',
    'Division Transport Exceptionnel',
  ],
  'Direction Flotte Frigorifique': [
    'Division Chaîne du Froid (-18°C)',
    'Division Agroalimentaire',
  ],
  'Direction Flotte Vrac': [
    'Division Vrac Industriel & Ciment',
    'Division Matières Premières',
  ],
  'Direction Flotte Fret': [
    'Division Fret National',
    'Division Distribution Régionale',
  ],
  'Direction Messagerie Express': [
    'Division Cargo Aéroportuaire',
    'Division Colis Express',
  ],
  'Direction Flotte Longue Distance': [
    'Division Corridor Nord-Sud',
    'Division Transit Portuaire',
  ],
  'Direction Flotte Urbaine': [
    'Division Dernier Kilomètre Casablanca',
    'Division Livraison Urbaine',
  ],
  'Fleet Technical Support': [
    'Division Maintenance Mobile',
    'Division Dépannage Rapide',
  ],
  'Supervision & Quality Inspection': [
    'Division Audit Terrain & Qualité',
    'Division Inspection Géofence',
  ],
  'Direction Flotte Chantier': [
    'Division Mines & Carrières',
    'Division Travaux Publics',
  ],
  'Supervision & Coordination': [
    'Division Dispatch & Régulation',
    'Division Contrôle Opérationnel',
  ],
  'Maintenance & Dépannage Rapide': [
    'Division Atelier Central Bouskoura',
    'Division Intervention Mobile',
  ],
  'Intervention Technique Régionale': [
    'Division Nord & Centre',
    'Division Sud & Atlantique',
  ],
  'Messagerie & Courrier Express': [
    'Division Express Urbain',
    'Division Navette Inter-Villes',
  ],
  'Direction Mines & Carrières': [
    'Division Extraction & Benne',
    'Division Logistique Chantier',
  ],
};

export function getDivisionsForDepartment(department: string): string[] {
  if (!department || department === 'all') {
    const all = new Set<string>();
    Object.values(DEPARTMENT_DIVISIONS_MAP).forEach((divs) => divs.forEach((d) => all.add(d)));
    return Array.from(all);
  }
  return DEPARTMENT_DIVISIONS_MAP[department] || [`Division Opérationnelle (${department})`];
}

export function getDefaultDivisionForDepartment(department: string, seedIndex = 0): string {
  const divs = getDivisionsForDepartment(department);
  return divs[seedIndex % divs.length];
}

/**
 * Ensures every vehicle has a valid hierarchical division under its department
 */
export function normalizeVehiclesWithDivisions(vehicles: Vehicle[]): Vehicle[] {
  return vehicles.map((v, idx) => ({
    ...v,
    division: v.division || getDefaultDivisionForDepartment(v.department, idx),
  }));
}

/**
 * Returns the deduplicated list of assigned vehicle IDs for a driver (supporting 1-to-many)
 */
export function getDriverAssignedVehicleIds(driver: Driver): string[] {
  const set = new Set<string>();
  if (Array.isArray(driver.assignedVehicleIds)) {
    driver.assignedVehicleIds.forEach((id) => {
      if (id) set.add(id);
    });
  }
  if (driver.assignedVehicleId) {
    set.add(driver.assignedVehicleId);
  }
  return Array.from(set);
}

/**
 * Ensures every driver has assignedVehicleIds[] and division normalized consistently
 */
export function normalizeDriversWithAssignments(drivers: Driver[], vehicles: Vehicle[]): Driver[] {
  return drivers.map((d, idx) => {
    const validIds = getDriverAssignedVehicleIds(d).filter((vid) =>
      vehicles.some((v) => v.id === vid)
    );
    const activeId =
      d.assignedVehicleId && validIds.includes(d.assignedVehicleId)
        ? d.assignedVehicleId
        : validIds[0];

    return {
      ...d,
      division: d.division || getDefaultDivisionForDepartment(d.department, idx),
      assignedVehicleIds: validIds,
      assignedVehicleId: activeId,
    };
  });
}

/**
 * Synchronizes 1-to-many vehicle ownership when assigning multiple vehicles to a single chauffeur.
 * - Dedicated ownership: any vehicle assigned to `driverId` is cleanly removed from other chauffeurs.
 * - Updates `assignedVehicleIds`, `assignedVehicleId` (active vehicle marker), and `Vehicle.assignedDriver`.
 */
export function syncDriversAndVehiclesAssignment(
  drivers: Driver[],
  vehicles: Vehicle[],
  driverId: string,
  selectedVehicleIds: string[],
  preferredActiveVehicleId?: string
): { drivers: Driver[]; vehicles: Vehicle[] } {
  const targetDriver = drivers.find((d) => d.id === driverId);
  if (!targetDriver) return { drivers, vehicles };

  const uniqueSelected = Array.from(new Set(selectedVehicleIds));
  const activeVehicleId =
    preferredActiveVehicleId && uniqueSelected.includes(preferredActiveVehicleId)
      ? preferredActiveVehicleId
      : uniqueSelected[0];

  const selectedSet = new Set(uniqueSelected);

  const updatedDrivers = drivers.map((d) => {
    if (d.id === driverId) {
      return {
        ...d,
        assignedVehicleIds: uniqueSelected,
        assignedVehicleId: activeVehicleId,
      };
    }

    // Remove any transferred vehicles from other chauffeurs to enforce dedicated ownership
    const currentIds = getDriverAssignedVehicleIds(d);
    const remainingIds = currentIds.filter((vid) => !selectedSet.has(vid));
    if (remainingIds.length === currentIds.length) return d;

    const nextActive =
      d.assignedVehicleId && remainingIds.includes(d.assignedVehicleId)
        ? d.assignedVehicleId
        : remainingIds[0];

    return {
      ...d,
      assignedVehicleIds: remainingIds,
      assignedVehicleId: nextActive,
    };
  });

  // Rebuild Vehicle.assignedDriver from the updated drivers state
  const driverByVehicleId = new Map<string, Driver>();
  updatedDrivers.forEach((d) => {
    getDriverAssignedVehicleIds(d).forEach((vid) => {
      driverByVehicleId.set(vid, d);
    });
  });

  const updatedVehicles = vehicles.map((v) => {
    const owner = driverByVehicleId.get(v.id);
    if (owner) {
      return {
        ...v,
        assignedDriver: {
          name: owner.name,
          cin: owner.cin,
          phone: owner.phone,
          avatar: owner.avatar,
        },
      };
    }
    // If vehicle was previously assigned to targetDriver and was unchecked, clear it
    if (v.assignedDriver?.cin === targetDriver.cin) {
      return {
        ...v,
        assignedDriver: undefined,
      };
    }
    return v;
  });

  return { drivers: updatedDrivers, vehicles: updatedVehicles };
}

export interface DriverLeaderboardEntry {
  rank: number;
  driver: Driver;
  assignedVehicles: Vehicle[];
  activeVehicle?: Vehicle;
  ecoScore: number;
  fuelEfficiencyL100km: number;
  fuelRelativeDeltaPct: number; // Negative = better than class benchmark (fuel saved)
  fuelScoreComponent: number; // 0..100
  alertViolationsCount: number; // Live critical/warning alert violations across assigned vehicles
  drivingInfractionsCount: number; // Harsh braking + speeding incidents
  zeroViolations: boolean; // True when alertViolationsCount === 0 && speedingIncidentsCount === 0
  safetyComplianceScore: number; // 0..100
  compositeScore: number; // 0..100 weighted total
  eligibleForAward: boolean;
}

/**
 * Evaluates and ranks drivers for the Dashboard Performance Leaderboard & "Chauffeur du mois".
 * Criteria:
 *  - Highest Eco-Score (45%)
 *  - Lowest fuel consumption relative to vehicle class & distance (30%)
 *  - Zero alert violations & driving safety compliance (25%)
 */
export function computeDriverLeaderboard(
  drivers: Driver[],
  vehicles: Vehicle[],
  alerts: AlertNotification[]
): DriverLeaderboardEntry[] {
  const entries = drivers.map((driver) => {
    const assignedIds = getDriverAssignedVehicleIds(driver);
    const assignedVehicles = vehicles.filter((v) => assignedIds.includes(v.id));
    const activeVehicle =
      assignedVehicles.find((v) => v.id === driver.assignedVehicleId) || assignedVehicles[0];

    // Determine fair fuel benchmark based on primary vehicle type (truck vs light vehicle)
    const isHeavyTruck =
      activeVehicle?.type === 'truck' ||
      driver.fuelEfficiencyL100km >= 18 ||
      driver.licenseCategory.includes('EC');
    const classBenchmarkL100 = isHeavyTruck ? 30.0 : 8.5;

    // Relative fuel delta (%): e.g. 26.8 vs 30.0 -> -10.7% (saves fuel!)
    const fuelRelativeDeltaPct = Number(
      (((driver.fuelEfficiencyL100km - classBenchmarkL100) / classBenchmarkL100) * 100).toFixed(1)
    );
    // Score 0..100 where saving >= 15% vs benchmark yields ~100, and exceeding benchmark drops score
    const fuelScoreComponent = Math.max(
      20,
      Math.min(100, Math.round(78 - fuelRelativeDeltaPct * 1.4))
    );

    // Count violation alerts across all vehicles assigned to this driver
    // Note: 'geofence_entry' with severity 'info' is a benign entry notification, not a violation
    const driverViolationAlerts = alerts.filter(
      (a) =>
        assignedIds.includes(a.vehicleId) &&
        (a.severity === 'critical' || a.severity === 'warning')
    );

    const alertViolationsCount = driverViolationAlerts.length;
    const drivingInfractionsCount =
      (driver.speedingIncidentsCount || 0) + (driver.harshBrakingCount || 0);

    const zeroViolations =
      alertViolationsCount === 0 && (driver.speedingIncidentsCount || 0) === 0;

    // Safety compliance score out of 100
    const penalty =
      alertViolationsCount * 22 +
      (driver.speedingIncidentsCount || 0) * 18 +
      (driver.harshBrakingCount || 0) * 4 +
      (driver.rapidAccelCount || 0) * 2;
    const safetyComplianceScore = Math.max(0, Math.min(100, 100 - penalty));

    // Weighted composite score
    const rawComposite =
      driver.ecoScore * 0.45 +
      fuelScoreComponent * 0.30 +
      safetyComplianceScore * 0.25;

    // Small bonus (+2) for verified 0-violation active drivers
    const zeroViolationBonus = zeroViolations ? 2.0 : -4.0;
    const compositeScore = Number(
      Math.max(0, Math.min(100, rawComposite + zeroViolationBonus)).toFixed(1)
    );

    return {
      rank: 0,
      driver,
      assignedVehicles,
      activeVehicle,
      ecoScore: driver.ecoScore,
      fuelEfficiencyL100km: driver.fuelEfficiencyL100km,
      fuelRelativeDeltaPct,
      fuelScoreComponent,
      alertViolationsCount,
      drivingInfractionsCount,
      zeroViolations,
      safetyComplianceScore,
      compositeScore,
      eligibleForAward: zeroViolations,
    };
  });

  // Sort: zero-violation eligible drivers first (or highest composite score), tie-break by ecoScore & fuel savings
  entries.sort((a, b) => {
    if (a.eligibleForAward !== b.eligibleForAward) {
      return a.eligibleForAward ? -1 : 1;
    }
    if (b.compositeScore !== a.compositeScore) {
      return b.compositeScore - a.compositeScore;
    }
    if (b.ecoScore !== a.ecoScore) {
      return b.ecoScore - a.ecoScore;
    }
    return a.fuelRelativeDeltaPct - b.fuelRelativeDeltaPct;
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

export function getCurrentMonthKeyAndLabel(lang: 'fr' | 'ar' | 'en' = 'fr'): {
  monthKey: string;
  monthLabel: string;
} {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-US' : 'fr-FR';
  const rawLabel = now.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const monthLabel = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
  return { monthKey, monthLabel };
}

export function createDriverAwardFromEntry(
  entry: DriverLeaderboardEntry,
  awardedBy: string,
  lang: 'fr' | 'ar' | 'en' = 'fr',
  note?: string
): DriverAward {
  const { monthKey, monthLabel } = getCurrentMonthKeyAndLabel(lang);
  return {
    id: `award-${monthKey}-${entry.driver.id}-${Date.now()}`,
    monthKey,
    monthLabel,
    driverId: entry.driver.id,
    driverName: entry.driver.name,
    department: entry.driver.department,
    division:
      entry.driver.division || getDefaultDivisionForDepartment(entry.driver.department),
    compositeScore: entry.compositeScore,
    ecoScore: entry.ecoScore,
    fuelEfficiencyL100km: entry.fuelEfficiencyL100km,
    violationsCount: entry.alertViolationsCount + (entry.driver.speedingIncidentsCount || 0),
    totalDistanceKm: entry.driver.totalDistanceKm,
    awardedBy,
    awardedAt: new Date().toLocaleDateString(
      lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR',
      { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    ),
    note,
  };
}
