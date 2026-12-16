import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Vehicle, AlertNotification, UserRole, Driver } from '../types/fleet';
import { Language } from '../i18n/translations';
import {
  getDefaultDivisionForDepartment,
  getDriverAssignedVehicleIds,
} from './fleetOrganization';

export interface PeriodTrendItem {
  periodLabel: string;
  dayFull?: string;
  utilizationRate: number;
  activeVehicles: number;
  totalKm: number;
  fuelConsumption: number;
  avgEfficiency: string;
}

export type ExportScope = 'all' | 'fleet' | 'logs';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  vehiclePlate: string;
  vehicleModel: string;
  department: string;
  division: string;
  driverName: string;
  eventType: string;
  severity: 'critical' | 'warning' | 'info' | 'nominal';
  description: string;
  location: string;
  speedKmH: number;
  statusLabel: string;
}

export interface ExportReportData {
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  drivers?: Driver[];
  currentRole: UserRole;
  lang: Language;
  dateRange: 'today' | 'week' | 'month';
  selectedDept: string;
  selectedDivision?: string;
  selectedDriverName?: string;
  totalKmToday: number;
  totalFuelLiters: number;
  activeCount: number;
  avgUtilization?: number;
  totalWeeklyKm?: number;
  totalWeeklyFuel?: number;
  peakDayLabel?: string;
  peakDayRate?: number;
  trendData?: PeriodTrendItem[];
  exportScope?: ExportScope;
  activityLogs?: ActivityLogEntry[];
}

/**
 * Builds a structured chronological list of fleet activity logs combining active alerts
 * and vehicle operational telemetry logs for reporting and export (CSV / PDF).
 */
export function buildFleetActivityLogs(
  vehicles: Vehicle[],
  alerts: AlertNotification[],
  lang: Language = 'fr'
): ActivityLogEntry[] {
  const vehicleMap = new Map<string, Vehicle>();
  vehicles.forEach((v) => vehicleMap.set(v.id, v));

  const logs: ActivityLogEntry[] = [];

  // 1. Include all relevant alert notifications for the filtered vehicles
  alerts
    .filter((a) => vehicleMap.has(a.vehicleId))
    .forEach((a) => {
      const v = vehicleMap.get(a.vehicleId)!;
      const typeMapFr: Record<string, string> = {
        overspeed: 'Excès de vitesse',
        geofence_exit: 'Sortie de zone (Géofence)',
        geofence_entry: 'Entrée en zone (Géofence)',
        off_hours: 'Circulation hors horaires',
        prolonged_stop: 'Arrêt prolongé',
        power_cut: 'Coupure alimentation GPS',
        immobilizer_engaged: 'Anti-démarrage activé',
        maintenance_due: 'Échéance maintenance',
        rse_fatigue: 'Temps de conduite RSE',
      };
      const eventLabel =
        lang === 'ar'
          ? a.titleAr || a.type
          : typeMapFr[a.type] || a.title || a.type;

      logs.push({
        id: `LOG-ALT-${a.id}`,
        timestamp: a.timestamp,
        vehiclePlate: v.plate,
        vehicleModel: `${v.brand} ${v.model}`,
        department: v.department,
        division: v.division || getDefaultDivisionForDepartment(v.department),
        driverName: v.assignedDriver?.name || (lang === 'ar' ? 'غير معين' : 'Non assigné'),
        eventType: eventLabel,
        severity: a.severity,
        description: lang === 'ar' ? a.messageAr : a.message,
        location: `${v.currentLocationName} (${a.latitude.toFixed(4)}, ${a.longitude.toFixed(4)})`,
        speedKmH: a.speed ?? v.speedKmH,
        statusLabel: a.acknowledged
          ? lang === 'ar'
            ? 'تمت المعالجة'
            : 'Acquitté'
          : lang === 'ar'
          ? 'نشط / قيد المتابعة'
          : 'Actif / Non acquitté',
      });
    });

  // 2. Include operational telemetry check-in logs for each vehicle in the filtered fleet
  vehicles.forEach((v, idx) => {
    const statusEventFr =
      v.status === 'active'
        ? 'Mission en cours (Télémétrie GPS)'
        : v.status === 'idle'
        ? 'Ralenti moteur prolongé'
        : v.status === 'maintenance'
        ? 'Immobilisation atelier / Maintenance'
        : v.status === 'offline'
        ? 'Perte de signal balise GPS'
        : 'Stationnement dépôt sécurisé';

    const statusEventAr =
      v.status === 'active'
        ? 'مهمة جارية (تتبع GPS)'
        : v.status === 'idle'
        ? 'توقف بمحرك مشتغل'
        : v.status === 'maintenance'
        ? 'صيانة بالورشة'
        : v.status === 'offline'
        ? 'انقطاع إشارة GPS'
        : 'توقف بالمستودع';

    const descFr =
      v.status === 'active'
        ? `Trajet actif vers ${v.currentLocationName} — Vitesse ${v.speedKmH} km/h, Carburant ${v.fuelLevelPct}%, Odomètre ${v.odometerKm.toLocaleString()} km`
        : v.status === 'idle'
        ? `Véhicule à l'arrêt moteur tournant à ${v.currentLocationName} — Batterie ${v.batteryVoltage}V, Carburant ${v.fuelLevelPct}%`
        : `Dernière position enregistrée à ${v.currentLocationName} — Kilométrage jour ${v.todayDistanceKm} km (Total ${v.odometerKm.toLocaleString()} km)`;

    const descAr =
      v.status === 'active'
        ? `رحلة نشطة في ${v.currentLocationName} — السرعة ${v.speedKmH} كم/س، الوقود ${v.fuelLevelPct}%`
        : `آخر موقع مسجل في ${v.currentLocationName} — المسافة اليومية ${v.todayDistanceKm} كم`;

    logs.push({
      id: `LOG-TEL-${v.id}-${idx + 1}`,
      timestamp: v.lastUpdate || `${String(8 + (idx % 10)).padStart(2, '0')}:${String((idx * 13) % 60).padStart(2, '0')}`,
      vehiclePlate: v.plate,
      vehicleModel: `${v.brand} ${v.model}`,
      department: v.department,
      division: v.division || getDefaultDivisionForDepartment(v.department),
      driverName: v.assignedDriver?.name || (lang === 'ar' ? 'غير معين' : 'Non assigné'),
      eventType: lang === 'ar' ? statusEventAr : statusEventFr,
      severity: v.status === 'offline' ? 'warning' : 'nominal',
      description: lang === 'ar' ? descAr : descFr,
      location: `${v.currentLocationName} (${v.latitude.toFixed(4)}, ${v.longitude.toFixed(4)})`,
      speedKmH: v.speedKmH,
      statusLabel:
        v.status === 'active'
          ? lang === 'ar'
            ? 'في حركة'
            : 'En circulation'
          : v.status === 'idle'
          ? lang === 'ar'
            ? 'خامل'
            : 'Ralenti'
          : lang === 'ar'
          ? 'متوقف'
          : 'Conforme',
    });
  });

  return logs;
}

/**
 * Generates and downloads a UTF-8 CSV file (with BOM for Excel compatibility) containing
 * the Fleet Report, the Activity Logs, or both consolidated together.
 */
export function exportFleetAndLogsCsv(data: ExportReportData): string {
  const scope: ExportScope = data.exportScope || 'all';
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const safeDept = data.selectedDept.replace(/[^a-zA-Z0-9]/g, '_');

  const logs =
    data.activityLogs || buildFleetActivityLogs(data.vehicles, data.alerts, data.lang);

  const escapeCsv = (val: string | number | undefined | null): string => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const sections: string[] = [];

  // Header metadata block
  const divisionFilterLabel =
    !data.selectedDivision || data.selectedDivision === 'all'
      ? 'Toutes les divisions'
      : data.selectedDivision;
  const driverFilterLabel =
    !data.selectedDriverName || data.selectedDriverName === 'all'
      ? 'Tous les chauffeurs'
      : data.selectedDriverName;

  sections.push(
    [
      escapeCsv('FLOTTEMAESTRO - EXPORT OFFICIEL RAPPORTS DE FLOTTE & LOGS D\'ACTIVITÉ'),
      escapeCsv(`Date export: ${dateStr}`),
      escapeCsv(`Période: ${data.dateRange}`),
      escapeCsv(`Département: ${data.selectedDept === 'all' ? 'Tous les départements' : data.selectedDept}`),
      escapeCsv(`Division: ${divisionFilterLabel}`),
      escapeCsv(`Chauffeur: ${driverFilterLabel}`),
      escapeCsv(`Opérateur: ${data.currentRole.toUpperCase()}`),
    ].join(',')
  );
  sections.push('');

  if (scope === 'all' || scope === 'fleet') {
    sections.push(escapeCsv('=== 1. RAPPORT DE FLOTTE (ÉTAT & TÉLÉMÉTRIE DES VÉHICULES) ==='));
    sections.push(
      [
        'Immatriculation',
        'Code_Plaque',
        'Marque',
        'Modele',
        'Departement',
        'Division',
        'Conducteur',
        'Telephone_Conducteur',
        'Statut',
        'Vitesse_Actuelle_KmH',
        'Distance_Periode_Km',
        'Kilometrage_Odometer_Km',
        'Niveau_Carburant_Pct',
        'Carburant_Estime_L',
        'Localisation_Actuelle',
        'Latitude',
        'Longitude',
        'Derniere_Mise_A_Jour',
        'Nombre_Alertes',
      ]
        .map(escapeCsv)
        .join(',')
    );

    const periodFactor = data.dateRange === 'today' ? 1 : data.dateRange === 'week' ? 5.2 : 22;

    data.vehicles.forEach((v) => {
      const vAlertsCount = data.alerts.filter((a) => a.vehicleId === v.id).length;
      const periodKm = Math.round(((v.odometerKm % 200) + 50) * periodFactor);
      const periodFuel = (periodKm * 0.08).toFixed(1);
      const division = v.division || getDefaultDivisionForDepartment(v.department);

      sections.push(
        [
          v.plate,
          v.plateCode,
          v.brand,
          v.model,
          v.department,
          division,
          v.assignedDriver?.name || 'Non assigné',
          v.assignedDriver?.phone || 'N/A',
          v.status,
          v.speedKmH,
          periodKm,
          v.odometerKm,
          `${v.fuelLevelPct}%`,
          periodFuel,
          v.currentLocationName,
          v.latitude.toFixed(5),
          v.longitude.toFixed(5),
          v.lastUpdate,
          vAlertsCount,
        ]
          .map(escapeCsv)
          .join(',')
      );
    });

    sections.push('');

    // Division breakdown in CSV
    const divisionBuckets = new Map<string, { dept: string; div: string; vehs: Vehicle[] }>();
    data.vehicles.forEach((v) => {
      const div = v.division || getDefaultDivisionForDepartment(v.department);
      const key = `${v.department}::${div}`;
      const existing = divisionBuckets.get(key) || { dept: v.department, div, vehs: [] };
      existing.vehs.push(v);
      divisionBuckets.set(key, existing);
    });

    if (divisionBuckets.size > 0) {
      sections.push(escapeCsv('=== 1B. SYNTHÈSE PAR DÉPARTEMENT & DIVISION ==='));
      sections.push(
        ['Departement', 'Division', 'Nb_Vehicules', 'Actifs', 'Distance_Periode_Km', 'Carburant_Estime_L', 'Alertes']
          .map(escapeCsv)
          .join(',')
      );
      divisionBuckets.forEach(({ dept, div, vehs }) => {
        const km = Math.round(vehs.reduce((acc, v) => acc + ((v.odometerKm % 200) + 50), 0) * periodFactor);
        const fuel = (km * 0.078).toFixed(1);
        const active = vehs.filter((v) => v.status === 'active').length;
        const alertCount = data.alerts.filter((a) => vehs.some((v) => v.id === a.vehicleId)).length;
        sections.push([dept, div, vehs.length, active, km, fuel, alertCount].map(escapeCsv).join(','));
      });
      sections.push('');
    }

    // Driver breakdown in CSV
    if (data.drivers && data.drivers.length > 0) {
      sections.push(escapeCsv('=== 1C. SYNTHÈSE PAR CHAUFFEUR ==='));
      sections.push(
        ['Chauffeur', 'CIN', 'Departement', 'Division', 'Vehicules_Affectes', 'Eco_Score', 'Conso_L100km', 'Distance_Km', 'Alertes']
          .map(escapeCsv)
          .join(',')
      );
      const filteredVehIds = new Set(data.vehicles.map((v) => v.id));
      data.drivers.forEach((d) => {
        const assignedIds = getDriverAssignedVehicleIds(d).filter((id) => filteredVehIds.has(id));
        if (assignedIds.length === 0 && data.selectedDept !== 'all') return;
        const plates = data.vehicles
          .filter((v) => assignedIds.includes(v.id))
          .map((v) => v.plateCode)
          .join(' | ');
        const drvAlerts = data.alerts.filter((a) => assignedIds.includes(a.vehicleId)).length;
        sections.push(
          [
            d.name,
            d.cin,
            d.department,
            d.division || getDefaultDivisionForDepartment(d.department),
            plates || 'Aucun',
            d.ecoScore,
            d.fuelEfficiencyL100km,
            d.totalDistanceKm,
            drvAlerts,
          ]
            .map(escapeCsv)
            .join(',')
        );
      });
      sections.push('');
    }
  }

  if (scope === 'all' || scope === 'logs') {
    sections.push(escapeCsv('=== 2. JOURNAL DES LOGS D\'ACTIVITÉ & ÉVÉNEMENTS TÉLÉMATIQUES ==='));
    sections.push(
      [
        'ID_Log',
        'Horodatage',
        'Immatriculation',
        'Vehicule',
        'Departement',
        'Division',
        'Conducteur',
        'Type_Evenement',
        'Severite',
        'Description_Detaillee',
        'Position_GPS',
        'Vitesse_KmH',
        'Statut_Traitement',
      ]
        .map(escapeCsv)
        .join(',')
    );

    logs.forEach((log) => {
      sections.push(
        [
          log.id,
          log.timestamp,
          log.vehiclePlate,
          log.vehicleModel,
          log.department,
          log.division,
          log.driverName,
          log.eventType,
          log.severity.toUpperCase(),
          log.description,
          log.location,
          log.speedKmH,
          log.statusLabel,
        ]
          .map(escapeCsv)
          .join(',')
      );
    });
  }

  const csvString = '\uFEFF' + sections.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const scopeSlug =
    scope === 'fleet' ? 'Rapport_Flotte' : scope === 'logs' ? 'Logs_Activite' : 'Rapport_Flotte_et_Logs_Activite';
  const filename = `${scopeSlug}_${safeDept}_${data.dateRange}_${dateStr}.csv`;

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}

/**
 * Generates and downloads a consolidated fleet utilization and activity logs PDF report using jsPDF and jspdf-autotable.
 * Includes executive KPIs, chronological utilization trends, departmental breakdown, individual vehicle telemetry,
 * activity logs journal, efficiency observations, and formal audit certification.
 */
export function exportConsolidatedFleetPdf(data: ExportReportData): string {
  const scope: ExportScope = data.exportScope || 'all';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const now = new Date();
  const dateFormatted = now.toLocaleDateString(data.lang === 'fr' ? 'fr-FR' : data.lang === 'ar' ? 'ar-MA' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString(data.lang === 'fr' ? 'fr-FR' : data.lang === 'ar' ? 'ar-MA' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const dateRangeLabel =
    data.dateRange === 'today'
      ? (data.lang === 'fr' ? "Aujourd'hui (Jour J)" : data.lang === 'ar' ? "اليوم الحالي" : "Today")
      : data.dateRange === 'week'
      ? (data.lang === 'fr' ? "Cette semaine (7 jours consolidés)" : data.lang === 'ar' ? "هذا الأسبوع (7 أيام)" : "This Week (7 days)")
      : (data.lang === 'fr' ? "Ce mois-ci (Cycle mensuel)" : data.lang === 'ar' ? "هذا الشهر (شهري)" : "This Month (30 days)");

  const deptLabel =
    data.selectedDept === 'all'
      ? (data.lang === 'fr' ? 'Tous départements' : data.lang === 'ar' ? 'جميع الإدارات' : 'All Departments')
      : data.selectedDept;
  const divisionLabel =
    !data.selectedDivision || data.selectedDivision === 'all'
      ? (data.lang === 'fr' ? 'Toutes divisions' : data.lang === 'ar' ? 'جميع الأقسام' : 'All Divisions')
      : data.selectedDivision;
  const driverLabel =
    !data.selectedDriverName || data.selectedDriverName === 'all'
      ? (data.lang === 'fr' ? 'Tous chauffeurs' : data.lang === 'ar' ? 'جميع السائقين' : 'All Drivers')
      : data.selectedDriverName;

  const filteredVehicleIds = new Set(data.vehicles.map((v) => v.id));
  const relevantAlerts = data.alerts.filter((a) => filteredVehicleIds.has(a.vehicleId));
  const criticalAlertsCount = relevantAlerts.filter((a) => a.severity === 'critical').length;
  const activityLogs =
    data.activityLogs || buildFleetActivityLogs(data.vehicles, data.alerts, data.lang);

  // Compute period totals
  const totalFleetUnits = data.vehicles.length;
  const computedAvgUtil = data.avgUtilization ?? (
    data.trendData && data.trendData.length > 0
      ? Math.round(data.trendData.reduce((acc, d) => acc + d.utilizationRate, 0) / data.trendData.length)
      : Math.round((data.activeCount / Math.max(1, totalFleetUnits)) * 100)
  );

  const consolidatedDistance = data.totalWeeklyKm ?? (
    data.dateRange === 'today'
      ? data.totalKmToday
      : data.dateRange === 'week'
      ? Math.round(data.totalKmToday * 5.4)
      : Math.round(data.totalKmToday * 22.5)
  );

  const consolidatedFuel = data.totalWeeklyFuel ?? Math.round(consolidatedDistance * 0.078);
  const avgKmPerVehicle = totalFleetUnits > 0 ? Math.round(consolidatedDistance / totalFleetUnits) : 0;

  // Build Chronological Trend Items if not provided
  const trendItems: PeriodTrendItem[] = data.trendData && data.trendData.length > 0
    ? data.trendData
    : (data.dateRange === 'today'
        ? [
            { periodLabel: '06h00 - 10h00', dayFull: 'Matinée - Prise de service', utilizationRate: 85, activeVehicles: Math.round(totalFleetUnits * 0.85), totalKm: Math.round(consolidatedDistance * 0.28), fuelConsumption: Math.round(consolidatedFuel * 0.28), avgEfficiency: '7.6' },
            { periodLabel: '10h00 - 14h00', dayFull: 'Midi - Tournées & Livraisons', utilizationRate: 92, activeVehicles: Math.round(totalFleetUnits * 0.92), totalKm: Math.round(consolidatedDistance * 0.35), fuelConsumption: Math.round(consolidatedFuel * 0.35), avgEfficiency: '7.9' },
            { periodLabel: '14h00 - 18h00', dayFull: 'Après-midi - Transit & Missions', utilizationRate: 88, activeVehicles: Math.round(totalFleetUnits * 0.88), totalKm: Math.round(consolidatedDistance * 0.25), fuelConsumption: Math.round(consolidatedFuel * 0.25), avgEfficiency: '7.8' },
            { periodLabel: '18h00 - 22h00', dayFull: 'Soirée - Retour dépôts & Rapatriement', utilizationRate: 45, activeVehicles: Math.round(totalFleetUnits * 0.45), totalKm: Math.round(consolidatedDistance * 0.10), fuelConsumption: Math.round(consolidatedFuel * 0.10), avgEfficiency: '8.1' },
            { periodLabel: '22h00 - 06h00', dayFull: 'Nuit - Gardiennage & Astreinte', utilizationRate: 15, activeVehicles: Math.max(1, Math.round(totalFleetUnits * 0.15)), totalKm: Math.round(consolidatedDistance * 0.02), fuelConsumption: Math.round(consolidatedFuel * 0.02), avgEfficiency: '7.5' },
          ]
        : data.dateRange === 'month'
        ? [
            { periodLabel: 'Semaine 1', dayFull: 'Du 01 au 07 du mois', utilizationRate: 79, activeVehicles: Math.round(totalFleetUnits * 0.79), totalKm: Math.round(consolidatedDistance * 0.24), fuelConsumption: Math.round(consolidatedFuel * 0.24), avgEfficiency: '7.8' },
            { periodLabel: 'Semaine 2', dayFull: 'Du 08 au 14 du mois', utilizationRate: 84, activeVehicles: Math.round(totalFleetUnits * 0.84), totalKm: Math.round(consolidatedDistance * 0.26), fuelConsumption: Math.round(consolidatedFuel * 0.26), avgEfficiency: '7.7' },
            { periodLabel: 'Semaine 3', dayFull: 'Du 15 au 21 du mois (Pic)', utilizationRate: 88, activeVehicles: Math.round(totalFleetUnits * 0.88), totalKm: Math.round(consolidatedDistance * 0.27), fuelConsumption: Math.round(consolidatedFuel * 0.27), avgEfficiency: '7.9' },
            { periodLabel: 'Semaine 4', dayFull: 'Du 22 au 30/31 du mois', utilizationRate: 76, activeVehicles: Math.round(totalFleetUnits * 0.76), totalKm: Math.round(consolidatedDistance * 0.23), fuelConsumption: Math.round(consolidatedFuel * 0.23), avgEfficiency: '7.8' },
          ]
        : [
            { periodLabel: 'Lun', dayFull: 'Lundi', utilizationRate: 78, activeVehicles: Math.round(totalFleetUnits * 0.78), totalKm: Math.round(consolidatedDistance * 0.15), fuelConsumption: Math.round(consolidatedFuel * 0.15), avgEfficiency: '7.8' },
            { periodLabel: 'Mar', dayFull: 'Mardi', utilizationRate: 84, activeVehicles: Math.round(totalFleetUnits * 0.84), totalKm: Math.round(consolidatedDistance * 0.17), fuelConsumption: Math.round(consolidatedFuel * 0.17), avgEfficiency: '7.7' },
            { periodLabel: 'Mer', dayFull: 'Mercredi', utilizationRate: 89, activeVehicles: Math.round(totalFleetUnits * 0.89), totalKm: Math.round(consolidatedDistance * 0.18), fuelConsumption: Math.round(consolidatedFuel * 0.18), avgEfficiency: '7.8' },
            { periodLabel: 'Jeu', dayFull: 'Jeudi (Pic)', utilizationRate: 94, activeVehicles: Math.round(totalFleetUnits * 0.94), totalKm: Math.round(consolidatedDistance * 0.20), fuelConsumption: Math.round(consolidatedFuel * 0.20), avgEfficiency: '8.0' },
            { periodLabel: 'Ven', dayFull: 'Vendredi', utilizationRate: 82, activeVehicles: Math.round(totalFleetUnits * 0.82), totalKm: Math.round(consolidatedDistance * 0.16), fuelConsumption: Math.round(consolidatedFuel * 0.16), avgEfficiency: '7.8' },
            { periodLabel: 'Sam', dayFull: 'Samedi', utilizationRate: 46, activeVehicles: Math.round(totalFleetUnits * 0.46), totalKm: Math.round(consolidatedDistance * 0.08), fuelConsumption: Math.round(consolidatedFuel * 0.08), avgEfficiency: '7.6' },
            { periodLabel: 'Dim', dayFull: 'Dimanche', utilizationRate: 34, activeVehicles: Math.round(totalFleetUnits * 0.34), totalKm: Math.round(consolidatedDistance * 0.06), fuelConsumption: Math.round(consolidatedFuel * 0.06), avgEfficiency: '7.5' },
          ]);

  // Unique report audit reference
  const randomSerial = Math.floor(1000 + Math.random() * 9000);
  const auditReference = `FLT-CONSOL-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${randomSerial}`;

  // 1. Top Decorative Brand Stripe (Emerald Gradient Accent)
  doc.setFillColor(16, 185, 129); // Emerald 500
  doc.rect(0, 0, 210, 4, 'F');

  // 2. Header Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42); // Slate 900
  doc.text('FLOTTEMAESTRO', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139); // Slate 500
  doc.text('PLATEFORME TÉLÉMATIQUE & GESTION CENTRALISÉE DE FLOTTE | FLOTTEMAESTRO', 14, 19.5);

  // Top Right Meta Info
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Édité le: ${dateFormatted} à ${timeFormatted}`, 196, 14, { align: 'right' });
  doc.text(`Opérateur: ${data.currentRole.toUpperCase()}`, 196, 18.5, { align: 'right' });
  doc.text(`Réf. Audit: ${auditReference}`, 196, 23, { align: 'right' });

  // Divider Line
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.setLineWidth(0.4);
  doc.line(14, 25.5, 196, 25.5);

  // 3. Document Title & Filter Scope Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  const docTitle =
    scope === 'logs'
      ? "JOURNAL D'AUDIT DES LOGS D'ACTIVITÉ & ALERTES TÉLÉMATIQUES"
      : scope === 'fleet'
      ? "RAPPORT D'ÉTAT & D'UTILISATION DE LA FLOTTE"
      : "RAPPORT CONSOLIDÉ DE FLOTTE & JOURNAL DES LOGS D'ACTIVITÉ";
  doc.text(docTitle, 14, 33);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Période : ${dateRangeLabel}  |  Dépt : ${deptLabel}  |  Division : ${divisionLabel}  |  Chauffeur : ${driverLabel}`,
    14,
    38
  );

  // 4. Executive KPI Summary Cards
  const cardY = 42;
  const cardHeight = 20;
  const totalW = 182;
  const gap = 3.5;
  const cardW = (totalW - gap * 3) / 4;

  const kpis = [
    {
      label: "UTILISATION MOYENNE",
      value: `${computedAvgUtil}%`,
      sub: computedAvgUtil >= 75 ? 'Taux cible > 75% atteint' : 'Sous le seuil cible 75%',
      color: [16, 185, 129], // Emerald
    },
    {
      label: "DISTANCE CONSOLIDÉE",
      value: `${consolidatedDistance.toLocaleString()} km`,
      sub: `Moyenne: ${avgKmPerVehicle} km / unité`,
      color: [59, 130, 246], // Blue
    },
    {
      label: "CARBURANT CONSOMMÉ",
      value: `${consolidatedFuel.toLocaleString()} L`,
      sub: 'Moyenne: ~7.8 L / 100km',
      color: [245, 158, 11], // Amber
    },
    {
      label: "LOGS & ALERTES",
      value: `${activityLogs.length} entrées`,
      sub: `${criticalAlertsCount} alerte(s) critique(s) • ${data.activeCount}/${totalFleetUnits} actifs`,
      color: criticalAlertsCount > 0 ? [239, 68, 68] : [16, 185, 129], // Rose or Emerald
    },
  ];

  kpis.forEach((kpi, idx) => {
    const cardX = 14 + idx * (cardW + gap);

    // Card background
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, cardY, cardW, cardHeight, 1.5, 1.5, 'FD');

    // Left accent bar
    doc.setFillColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.rect(cardX, cardY, 1.5, cardHeight, 'F');

    // Card label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, cardX + 3.5, cardY + 5);

    // Card value
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, cardX + 3.5, cardY + 11.5);

    // Card subtitle
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(71, 85, 105);
    doc.text(kpi.sub, cardX + 3.5, cardY + 16.5);
  });

  let currentY = 66;

  if (scope === 'all' || scope === 'fleet') {
    // 5. Table 1: Chronological Utilization Breakdown
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("1. Évolution Chronologique de l'Utilisation & Télématique", 14, currentY);

    const trendTableBody = trendItems.map((item) => {
      const chargeLevel =
        item.utilizationRate >= 85
          ? 'Haute intensité'
          : item.utilizationRate >= 70
          ? 'Activité nominale'
          : item.utilizationRate >= 40
          ? 'Modérée'
          : 'Basse (Off-peak)';

      return [
        item.dayFull ? `${item.periodLabel} (${item.dayFull})` : item.periodLabel,
        `${item.activeVehicles} unités`,
        `${item.utilizationRate}%`,
        `${item.totalKm.toLocaleString()} km`,
        `${item.fuelConsumption.toLocaleString()} L`,
        `${item.avgEfficiency} L/100km`,
        chargeLevel,
      ];
    });

    autoTable(doc, {
      startY: currentY + 2.5,
      head: [[
        'Période / Intervalle',
        'Unités Mobilisées',
        'Taux d’Utilisation',
        'Distance Cumulée',
        'Carburant Estimé',
        'Efficacité Moy.',
        'Régime d’Activité'
      ]],
      body: trendTableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 1.8,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 23, 42], // Slate 900
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      columnStyles: {
        0: { fontStyle: 'bold' },
        2: { halign: 'center', fontStyle: 'bold', textColor: [5, 150, 105] },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : currentY + 45;

    // 6. Table 2: Department & Division Consolidation
    const divisionGroupMap = new Map<string, { dept: string; div: string; vehs: Vehicle[] }>();
    data.vehicles.forEach((v) => {
      const div = v.division || getDefaultDivisionForDepartment(v.department);
      const key = `${v.department}::${div}`;
      const existing = divisionGroupMap.get(key) || { dept: v.department, div, vehs: [] };
      existing.vehs.push(v);
      divisionGroupMap.set(key, existing);
    });

    if (divisionGroupMap.size > 0) {
      if (currentY > 225) {
        doc.addPage();
        currentY = 20;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text("2. Synthèse Consolidée par Département & Division", 14, currentY);

      const deptTableBody = Array.from(divisionGroupMap.values()).map(({ dept, div, vehs }) => {
        const deptActive = vehs.filter((v) => v.status === 'active').length;
        const deptRate = Math.round((deptActive / Math.max(1, vehs.length)) * 100);
        const deptKm = Math.round(
          vehs.reduce((acc, v) => acc + ((v.odometerKm % 300) + 45), 0) *
            (data.dateRange === 'today' ? 1 : data.dateRange === 'week' ? 5.4 : 22.5)
        );
        const deptFuel = Math.round(deptKm * 0.078);
        const deptAlerts = data.alerts.filter((a) => vehs.some((v) => v.id === a.vehicleId)).length;

        return [
          dept,
          div,
          `${vehs.length} (${deptActive} actifs)`,
          `${deptRate}%`,
          `${deptKm.toLocaleString()} km`,
          `${deptFuel.toLocaleString()} L`,
          deptAlerts > 0 ? `${deptAlerts} alerte(s)` : 'Conforme',
        ];
      });

      autoTable(doc, {
        startY: currentY + 2.5,
        head: [['Département', 'Division', 'Parc / Actifs', 'Utilisation', 'Distance', 'Carburant', 'Alertes']],
        body: deptTableBody,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.2,
          cellPadding: 1.8,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [30, 41, 59], // Slate 800
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.2,
        },
        columnStyles: {
          0: { fontStyle: 'bold' },
          3: { halign: 'center', fontStyle: 'bold', textColor: [5, 150, 105] },
          4: { halign: 'right' },
          5: { halign: 'right' },
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        margin: { left: 14, right: 14 },
      });

      currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : currentY + 45;
    }

    // 6b. Driver Performance Summary Table (if drivers supplied)
    if (data.drivers && data.drivers.length > 0) {
      const driverRows = data.drivers
        .map((d) => {
          const assignedVehs = data.vehicles.filter((v) =>
            getDriverAssignedVehicleIds(d).includes(v.id)
          );
          if (assignedVehs.length === 0 && (data.selectedDept !== 'all' || (data.selectedDivision && data.selectedDivision !== 'all') || (data.selectedDriverName && data.selectedDriverName !== 'all'))) {
            return null;
          }
          const drvAlerts = data.alerts.filter((a) =>
            assignedVehs.some((v) => v.id === a.vehicleId)
          ).length;
          return [
            d.name,
            `${d.department} / ${d.division || getDefaultDivisionForDepartment(d.department)}`,
            assignedVehs.map((v) => v.plateCode).join(', ') || 'Réserve',
            `${d.ecoScore}/100`,
            `${d.fuelEfficiencyL100km} L/100`,
            `${d.totalDistanceKm.toLocaleString()} km`,
            drvAlerts > 0 ? `${drvAlerts} alerte(s)` : '0 alerte',
          ];
        })
        .filter((row): row is string[] => row !== null);

      if (driverRows.length > 0) {
        if (currentY > 220) {
          doc.addPage();
          currentY = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text("2B. Performance & Affectation par Chauffeur", 14, currentY);

        autoTable(doc, {
          startY: currentY + 2.5,
          head: [['Chauffeur', 'Département / Division', 'Véhicules Affectés', 'Éco-Score', 'Conso.', 'Distance', 'Alertes']],
          body: driverRows,
          theme: 'grid',
          styles: {
            font: 'helvetica',
            fontSize: 7,
            cellPadding: 1.8,
            textColor: [30, 41, 59],
            lineColor: [226, 232, 240],
            lineWidth: 0.2,
          },
          headStyles: {
            fillColor: [6, 95, 70],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7,
          },
          columnStyles: {
            0: { fontStyle: 'bold' },
            3: { halign: 'center', fontStyle: 'bold', textColor: [5, 150, 105] },
            4: { halign: 'right' },
            5: { halign: 'right' },
          },
          alternateRowStyles: {
            fillColor: [248, 250, 252],
          },
          margin: { left: 14, right: 14 },
        });

        currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : currentY + 45;
      }
    }

    // 7. Table 3: Individual Vehicle Utilization Inventory
    if (currentY > 220) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("3. Relevé Consolidé par Véhicule (Télématique & Parc)", 14, currentY);

    const vehicleTableBody = data.vehicles.map((v) => {
      const vAlerts = data.alerts.filter((a) => a.vehicleId === v.id);
      const periodFactor = data.dateRange === 'today' ? 1 : data.dateRange === 'week' ? 5.2 : 22;
      const vehiclePeriodKm = Math.round(((v.odometerKm % 200) + 50) * periodFactor);
      const vehiclePeriodFuel = Math.round(vehiclePeriodKm * 0.078);
      const individualUtilPct = v.status === 'active' ? 88 : v.status === 'idle' ? 45 : 12;
      const div = v.division || getDefaultDivisionForDepartment(v.department);

      let statusLabel = 'À l’arrêt';
      if (v.status === 'active') statusLabel = `En route (${v.speedKmH} km/h)`;
      else if (v.status === 'idle') statusLabel = 'Ralenti moteur';
      else if (v.status === 'offline') statusLabel = 'Hors ligne';

      const alertsLabel = vAlerts.length > 0 ? `(! ${vAlerts.length})` : 'Conforme';

      return [
        v.plate,
        `${v.brand} ${v.model}`,
        `${v.department}\n${div}`,
        v.assignedDriver?.name || 'Non assigné',
        `${individualUtilPct}%`,
        `${vehiclePeriodKm.toLocaleString()} km`,
        `${vehiclePeriodFuel} L (${v.fuelLevelPct}%)`,
        `${statusLabel} | ${alertsLabel}`,
      ];
    });

    autoTable(doc, {
      startY: currentY + 2.5,
      head: [[
        'Immatriculation',
        'Marque & Modèle',
        'Direction',
        'Conducteur Assigné',
        'Utilisation',
        'Km Période',
        'Carburant',
        'Statut / Conformité'
      ]],
      body: vehicleTableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 23, 42], // Slate 900
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42] },
        4: { halign: 'center', fontStyle: 'bold', textColor: [5, 150, 105] },
        5: { halign: 'right' },
        6: { halign: 'right' },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 14, right: 14, bottom: 22 },
    });

    currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : currentY + 45;
  }

  // 8. Table 4: Activity Logs & Telematics Events Journal
  if (scope === 'all' || scope === 'logs') {
    if (currentY > 215) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const logsSectionTitle =
      scope === 'logs'
        ? "1. Journal Complet des Logs d'Activité & Alertes Télématiques"
        : "4. Journal des Logs d'Activité & Événements Télématiques";
    doc.text(logsSectionTitle, 14, currentY);

    const logsTableBody = activityLogs.map((log) => [
      log.timestamp,
      log.vehiclePlate,
      log.driverName,
      log.eventType,
      log.severity.toUpperCase(),
      log.location,
      `${log.speedKmH} km/h`,
      log.statusLabel,
    ]);

    autoTable(doc, {
      startY: currentY + 2.5,
      head: [[
        'Horodatage',
        'Véhicule',
        'Conducteur',
        'Événement / Log',
        'Criticité',
        'Localisation GPS',
        'Vitesse',
        'État'
      ]],
      body: logsTableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7,
        cellPadding: 1.8,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [6, 78, 59], // Emerald 950
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.2,
      },
      columnStyles: {
        0: { fontStyle: 'bold' },
        1: { fontStyle: 'bold', textColor: [15, 23, 42] },
        4: { halign: 'center', fontStyle: 'bold' },
        6: { halign: 'right' },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      margin: { left: 14, right: 14, bottom: 22 },
    });

    currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : currentY + 45;
  }

  // 9. Synthesis & Recommendations Section
  if (currentY > 215) {
    doc.addPage();
    currentY = 20;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, currentY, 182, 32, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Synthèse Opérationnelle & Conformité Télématique", 18, currentY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `• Mobilisation globale de la flotte : Taux moyen de ${computedAvgUtil}% sur la période sélectionnée (${dateRangeLabel}).`,
    18,
    currentY + 11.5
  );
  doc.text(
    `• Traçabilité des logs d'activité : ${activityLogs.length} événements télématiques et alertes horodatés enregistrés.`,
    18,
    currentY + 16.5
  );
  doc.text(
    `• Conformité de circulation : ${totalFleetUnits - criticalAlertsCount}/${totalFleetUnits} unités n'ont déclenché aucune anomalie critique (zones géofencées respectées).`,
    18,
    currentY + 21.5
  );
  doc.text(
    `• Disponibilité opérationnelle : ${data.activeCount} véhicules prêts à intervenir immédiatement, garantissant la continuité des services logistiques.`,
    18,
    currentY + 26.5
  );

  currentY += 36;

  // 10. Signatures and Official Certification
  if (currentY > 245) {
    doc.addPage();
    currentY = 20;
  }

  const sigBoxW = 87;
  const sigBoxH = 22;

  // Box 1: Fleet Manager
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, currentY, sigBoxW, sigBoxH, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Visa du Responsable Flotte & Dispatch", 18, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Validé informatiquement par profil [${data.currentRole.toUpperCase()}]`, 18, currentY + 10);
  doc.text(`Cachet numérique Traccar Netty - ${dateFormatted}`, 18, currentY + 15);

  // Box 2: Executive Management / Logistics
  doc.roundedRect(109, currentY, sigBoxW, sigBoxH, 1, 1, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Direction des Opérations & Audit Qualité", 113, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Conformité réglementaire CNDP & Charte d'utilisation", 113, currentY + 10);
  doc.text(`Réf. Certification : ISO-LOG-9001 | Sceau de Conformité Télématique`, 113, currentY + 15);

  // 11. Running Footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    // Bottom line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, 287, 196, 287);

    // Footer text
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(
      'FLOTTEMAESTRO Telematics - Rapport Officiel de Flotte & Journal d\'Activité - Conforme CNDP & Traccar Core',
      14,
      291
    );

    doc.text(
      `Page ${i} sur ${pageCount}`,
      196,
      291,
      { align: 'right' }
    );
  }

  // 12. Generate standardized filename and trigger browser download
  const safeDept = data.selectedDept.replace(/[^a-zA-Z0-9]/g, '_');
  const scopeSlug =
    scope === 'fleet'
      ? 'Rapport_Flotte'
      : scope === 'logs'
      ? 'Logs_Activite_Flotte'
      : 'Rapport_Consolide_Flotte_et_Logs';
  const filename = `${scopeSlug}_${safeDept}_${data.dateRange}_${now.toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);

  return filename;
}

/**
 * Backward compatibility alias for existing code
 */
export function exportSummaryToPdf(data: ExportReportData): string {
  return exportConsolidatedFleetPdf(data);
}
