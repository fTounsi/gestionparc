import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  BarChart3, 
  FileText, 
  FileSpreadsheet, 
  Calendar, 
  Download, 
  Car, 
  Fuel, 
  MapPin, 
  AlertTriangle, 
  Clock,
  CheckCircle2,
  FileDown,
  Loader2,
  TrendingUp,
  Activity,
  Zap,
  Info,
  ChevronDown,
  ListFilter,
  ShieldAlert,
  Building2,
  Layers,
  Users,
  Star,
  RotateCcw
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { Vehicle, AlertNotification, UserRole, Driver } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';
import {
  exportConsolidatedFleetPdf,
  exportFleetAndLogsCsv,
  buildFleetActivityLogs,
  ExportScope
} from '../../utils/exportReportPdf';
import {
  getDivisionsForDepartment,
  getDefaultDivisionForDepartment,
  getDriverAssignedVehicleIds,
} from '../../utils/fleetOrganization';

interface ReportsViewProps {
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  drivers?: Driver[];
  currentRole: UserRole;
  lang: Language;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  vehicles,
  alerts,
  drivers = [],
  currentRole,
  lang,
}) => {
  const t = translations[lang];

  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month'>('week');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedDivision, setSelectedDivision] = useState('all');
  const [selectedDriverId, setSelectedDriverId] = useState('all');
  const [chartMetric, setChartMetric] = useState<'both' | 'utilization' | 'fuel'>('both');
  const [activeTableTab, setActiveTableTab] = useState<'fleet' | 'departments' | 'divisions' | 'drivers' | 'logs'>('fleet');
  const [logSeverityFilter, setLogSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'nominal'>('all');
  const [exportScope, setExportScope] = useState<ExportScope>('all');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const departments = useMemo(() => {
    const set = new Set<string>();
    vehicles.forEach((v) => set.add(v.department));
    drivers.forEach((d) => set.add(d.department));
    return Array.from(set);
  }, [vehicles, drivers]);

  const availableDivisions = useMemo(() => {
    const set = new Set<string>();
    if (selectedDept !== 'all') {
      getDivisionsForDepartment(selectedDept).forEach((div) => set.add(div));
    }
    vehicles
      .filter((v) => selectedDept === 'all' || v.department === selectedDept)
      .forEach((v) => set.add(v.division || getDefaultDivisionForDepartment(v.department)));
    drivers
      .filter((d) => selectedDept === 'all' || d.department === selectedDept)
      .forEach((d) => set.add(d.division || getDefaultDivisionForDepartment(d.department)));
    return Array.from(set);
  }, [vehicles, drivers, selectedDept]);

  const availableDrivers = useMemo(() => {
    return drivers.filter((d) => {
      if (selectedDept !== 'all' && d.department !== selectedDept) return false;
      const div = d.division || getDefaultDivisionForDepartment(d.department);
      if (selectedDivision !== 'all' && div !== selectedDivision) return false;
      return true;
    });
  }, [drivers, selectedDept, selectedDivision]);

  const selectedDriverObj = useMemo(
    () => drivers.find((d) => d.id === selectedDriverId),
    [drivers, selectedDriverId]
  );

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (selectedDept !== 'all' && v.department !== selectedDept) return false;
      const vDiv = v.division || getDefaultDivisionForDepartment(v.department);
      if (selectedDivision !== 'all' && vDiv !== selectedDivision) return false;
      if (selectedDriverId !== 'all' && selectedDriverObj) {
        const assignedIds = getDriverAssignedVehicleIds(selectedDriverObj);
        const matchesAssignedList = assignedIds.includes(v.id);
        const matchesDriverMeta =
          v.assignedDriver?.cin === selectedDriverObj.cin ||
          v.assignedDriver?.name === selectedDriverObj.name;
        if (!matchesAssignedList && !matchesDriverMeta) return false;
      }
      return true;
    });
  }, [vehicles, selectedDept, selectedDivision, selectedDriverId, selectedDriverObj]);

  const filteredDrivers = useMemo(() => {
    return availableDrivers.filter(
      (d) => selectedDriverId === 'all' || d.id === selectedDriverId
    );
  }, [availableDrivers, selectedDriverId]);

  // Period multiplier for summary breakdowns
  const periodFactor = dateRange === 'today' ? 1 : dateRange === 'week' ? 5.2 : 22;

  // Grouped Department Report Rows
  const departmentBreakdown = useMemo(() => {
    const map = new Map<string, { dept: string; divisions: Set<string>; vehs: Vehicle[] }>();
    filteredVehicles.forEach((v) => {
      const existing = map.get(v.department) || {
        dept: v.department,
        divisions: new Set<string>(),
        vehs: [],
      };
      existing.divisions.add(v.division || getDefaultDivisionForDepartment(v.department));
      existing.vehs.push(v);
      map.set(v.department, existing);
    });
    return Array.from(map.values()).map(({ dept, divisions, vehs }) => {
      const active = vehs.filter((v) => v.status === 'active').length;
      const km = Math.round(
        vehs.reduce((acc, v) => acc + ((v.odometerKm % 300) + 45), 0) * periodFactor
      );
      const fuel = Math.round(km * 0.078);
      const alertCount = alerts.filter((a) => vehs.some((v) => v.id === a.vehicleId)).length;
      return {
        department: dept,
        divisionCount: divisions.size,
        vehicleCount: vehs.length,
        activeCount: active,
        utilizationPct: Math.round((active / Math.max(1, vehs.length)) * 100),
        periodKm: km,
        periodFuel: fuel,
        alertCount,
      };
    });
  }, [filteredVehicles, alerts, periodFactor]);

  // Grouped Division Report Rows (hierarchical Department -> Division)
  const divisionBreakdown = useMemo(() => {
    const map = new Map<string, { dept: string; div: string; vehs: Vehicle[] }>();
    filteredVehicles.forEach((v) => {
      const div = v.division || getDefaultDivisionForDepartment(v.department);
      const key = `${v.department}::${div}`;
      const existing = map.get(key) || { dept: v.department, div, vehs: [] };
      existing.vehs.push(v);
      map.set(key, existing);
    });
    return Array.from(map.values()).map(({ dept, div, vehs }) => {
      const active = vehs.filter((v) => v.status === 'active').length;
      const km = Math.round(
        vehs.reduce((acc, v) => acc + ((v.odometerKm % 300) + 45), 0) * periodFactor
      );
      const fuel = Math.round(km * 0.078);
      const alertCount = alerts.filter((a) => vehs.some((v) => v.id === a.vehicleId)).length;
      const divisionDrivers = drivers.filter(
        (d) =>
          d.department === dept &&
          (d.division || getDefaultDivisionForDepartment(d.department)) === div
      ).length;
      return {
        department: dept,
        division: div,
        driverCount: divisionDrivers,
        vehicleCount: vehs.length,
        activeCount: active,
        utilizationPct: Math.round((active / Math.max(1, vehs.length)) * 100),
        periodKm: km,
        periodFuel: fuel,
        alertCount,
      };
    });
  }, [filteredVehicles, drivers, alerts, periodFactor]);

  // Grouped Driver Report Rows
  const driverBreakdown = useMemo(() => {
    return filteredDrivers.map((d) => {
      const assignedIds = getDriverAssignedVehicleIds(d);
      const assignedVehs = vehicles.filter((v) => assignedIds.includes(v.id));
      const activeVeh =
        assignedVehs.find((v) => v.id === d.assignedVehicleId) || assignedVehs[0];
      const periodKm = Math.round(
        assignedVehs.length > 0
          ? assignedVehs.reduce((acc, v) => acc + ((v.odometerKm % 200) + 50), 0) * periodFactor
          : Math.min(d.totalDistanceKm, 450 * periodFactor)
      );
      const periodFuel = Number(
        ((periodKm * d.fuelEfficiencyL100km) / 100).toFixed(1)
      );
      const alertCount = alerts.filter(
        (a) => assignedIds.includes(a.vehicleId) && (a.severity === 'critical' || a.severity === 'warning')
      ).length;

      return {
        driver: d,
        division: d.division || getDefaultDivisionForDepartment(d.department),
        assignedVehs,
        activeVeh,
        periodKm,
        periodFuel,
        alertCount,
      };
    });
  }, [filteredDrivers, vehicles, alerts, periodFactor]);

  // Build activity logs for the filtered vehicles
  const activityLogs = useMemo(() => {
    return buildFleetActivityLogs(filteredVehicles, alerts, lang);
  }, [filteredVehicles, alerts, lang]);

  const displayedActivityLogs = useMemo(() => {
    if (logSeverityFilter === 'all') return activityLogs;
    return activityLogs.filter((l) => l.severity === logSeverityFilter);
  }, [activityLogs, logSeverityFilter]);

  // Calculate summary metrics
  const totalKmToday = filteredVehicles.reduce((acc, v) => acc + (v.odometerKm % 300 + 45), 0);
  const totalFuelLiters = Math.round(totalKmToday * 0.078);
  const activeCount = filteredVehicles.filter((v) => v.status === 'active').length;

  // Weekly Trend Data for Recharts
  const weeklyTrendData = useMemo(() => {
    const fleetCount = filteredVehicles.length || 1;
    const baseDailyKmPerVehicle = totalKmToday > 0 ? Math.round(totalKmToday / fleetCount) : 135;
    
    const daysConfig = [
      { key: 'mon', fr: 'Lun', frFull: 'Lundi', ar: 'الإثنين', arFull: 'الإثنين', en: 'Mon', enFull: 'Monday', utilPct: 78, kmFactor: 0.95 },
      { key: 'tue', fr: 'Mar', frFull: 'Mardi', ar: 'الثلاثاء', arFull: 'الثلاثاء', en: 'Tue', enFull: 'Tuesday', utilPct: 84, kmFactor: 1.05 },
      { key: 'wed', fr: 'Mer', frFull: 'Mercredi', ar: 'الأربعاء', arFull: 'الأربعاء', en: 'Wed', enFull: 'Wednesday', utilPct: 89, kmFactor: 1.12 },
      { key: 'thu', fr: 'Jeu', frFull: 'Jeudi', ar: 'الخميس', arFull: 'الخميس', en: 'Thu', enFull: 'Thursday', utilPct: 94, kmFactor: 1.18 },
      { key: 'fri', fr: 'Ven', frFull: 'Vendredi', ar: 'الجمعة', arFull: 'الجمعة', en: 'Fri', enFull: 'Friday', utilPct: 82, kmFactor: 0.98 },
      { key: 'sat', fr: 'Sam', frFull: 'Samedi', ar: 'السبت', arFull: 'السبت', en: 'Sat', enFull: 'Saturday', utilPct: 46, kmFactor: 0.52 },
      { key: 'sun', fr: 'Dim', frFull: 'Dimanche', ar: 'الأحد', arFull: 'الأحد', en: 'Sun', enFull: 'Sunday', utilPct: 34, kmFactor: 0.38 },
    ];

    return daysConfig.map((day) => {
      const activeVehicles = Math.max(1, Math.round((fleetCount * day.utilPct) / 100));
      const totalKm = Math.round(activeVehicles * baseDailyKmPerVehicle * day.kmFactor);
      const fuelLiters = Math.round(totalKm * 0.078 + (day.utilPct > 85 ? activeVehicles * 2.2 : activeVehicles * 1.1));
      const avgEfficiency = totalKm > 0 ? ((fuelLiters / totalKm) * 100).toFixed(1) : '7.8';

      const dayLabel = lang === 'fr' ? day.fr : lang === 'ar' ? day.ar : day.en;
      const dayFullName = lang === 'fr' ? day.frFull : lang === 'ar' ? day.arFull : day.enFull;

      return {
        dayKey: day.key,
        day: dayLabel,
        dayFull: dayFullName,
        utilizationRate: day.utilPct,
        activeVehicles,
        totalKm,
        fuelConsumption: fuelLiters,
        avgEfficiency,
      };
    });
  }, [filteredVehicles, totalKmToday, lang]);

  // Aggregate statistics for weekly insight badges
  const avgUtilization = Math.round(
    weeklyTrendData.reduce((acc, d) => acc + d.utilizationRate, 0) / weeklyTrendData.length
  );
  const totalWeeklyFuel = weeklyTrendData.reduce((acc, d) => acc + d.fuelConsumption, 0);
  const totalWeeklyKm = weeklyTrendData.reduce((acc, d) => acc + d.totalKm, 0);
  const peakDay = [...weeklyTrendData].sort((a, b) => b.utilizationRate - a.utilizationRate)[0];

  const getExportPayload = (scopeOverride?: ExportScope) => ({
    vehicles: filteredVehicles,
    alerts,
    drivers: filteredDrivers,
    currentRole,
    lang,
    dateRange,
    selectedDept,
    selectedDivision,
    selectedDriverName: selectedDriverObj ? selectedDriverObj.name : 'all',
    totalKmToday,
    totalFuelLiters,
    activeCount,
    avgUtilization,
    totalWeeklyKm,
    totalWeeklyFuel,
    peakDayLabel: peakDay?.dayFull,
    peakDayRate: peakDay?.utilizationRate,
    exportScope: scopeOverride || exportScope,
    activityLogs,
    trendData: weeklyTrendData.map((d) => ({
      periodLabel: d.day,
      dayFull: d.dayFull,
      utilizationRate: d.utilizationRate,
      activeVehicles: d.activeVehicles,
      totalKm: d.totalKm,
      fuelConsumption: d.fuelConsumption,
      avgEfficiency: d.avgEfficiency,
    })),
  });

  const handleExport = async (type: 'pdf' | 'csv' | 'both', scopeOverride?: ExportScope) => {
    setIsExportMenuOpen(false);
    const activeScope = scopeOverride || exportScope;
    const scopeLabelFr =
      activeScope === 'fleet'
        ? 'Rapport de Flotte'
        : activeScope === 'logs'
        ? "Logs d'Activité"
        : "Rapport de Flotte & Logs d'Activité";

    if (type === 'csv') {
      const filename = exportFleetAndLogsCsv(getExportPayload(activeScope));
      setExportNotice(
        lang === 'fr'
          ? `Export CSV (${scopeLabelFr}) "${filename}" généré et téléchargé avec succès.`
          : `تم استخراج وتحميل ملف CSV "${filename}" بنجاح.`
      );
      setTimeout(() => setExportNotice(null), 6000);
      return;
    }

    if (type === 'pdf') {
      try {
        setIsExportingPdf(true);
        await new Promise((resolve) => setTimeout(resolve, 80));
        const filename = exportConsolidatedFleetPdf(getExportPayload(activeScope));

        setExportNotice(
          lang === 'fr'
            ? `Export PDF (${scopeLabelFr}) "${filename}" généré et téléchargé avec succès.`
            : `تم استخراج وتحميل التقرير "${filename}" بصيغة PDF بنجاح.`
        );
      } catch (err) {
        console.error('Failed to export PDF:', err);
        setExportNotice(
          lang === 'fr'
            ? 'Erreur lors de la génération du document PDF.'
            : 'حدث خطأ أثناء استخراج ملف PDF.'
        );
      } finally {
        setIsExportingPdf(false);
        setTimeout(() => setExportNotice(null), 6000);
      }
      return;
    }

    if (type === 'both') {
      try {
        setIsExportingPdf(true);
        await new Promise((resolve) => setTimeout(resolve, 80));
        const csvFile = exportFleetAndLogsCsv(getExportPayload(activeScope));
        const pdfFile = exportConsolidatedFleetPdf(getExportPayload(activeScope));
        setExportNotice(
          lang === 'fr'
            ? `Pack complet (${scopeLabelFr}) téléchargé en CSV ("${csvFile}") et PDF ("${pdfFile}").`
            : `تم تحميل التقرير وسجلات النشاط بصيغتي CSV و PDF بنجاح.`
        );
      } catch (err) {
        console.error('Failed to export pack:', err);
      } finally {
        setIsExportingPdf(false);
        setTimeout(() => setExportNotice(null), 6000);
      }
    }
  };

  // Custom Tooltip for Recharts
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white/95 dark:bg-slate-950/95 border border-slate-200 dark:border-slate-700/80 backdrop-blur-md rounded-xl p-3.5 shadow-2xl text-xs space-y-2.5 min-w-[220px]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <span className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {data.dayFull}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              {data.totalKm.toLocaleString()} km
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shadow-xs"></span>
                <span>{lang === 'fr' ? 'Taux d’utilisation' : lang === 'ar' ? 'معدل الاستخدام' : 'Utilization'}</span>
              </span>
              <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                {data.utilizationRate}%
              </span>
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 ps-4">
              {data.activeVehicles} {lang === 'fr' ? 'véhicules mobilisés' : lang === 'ar' ? 'مركبة قيد التشغيل' : 'active units'}
            </div>

            <div className="flex items-center justify-between gap-3 text-slate-700 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800/60">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block shadow-xs"></span>
                <span>{lang === 'fr' ? 'Consommation carburant' : lang === 'ar' ? 'استهلاك الوقود' : 'Fuel consumed'}</span>
              </span>
              <span className="font-bold font-mono text-amber-600 dark:text-amber-400 text-sm">
                {data.fuelConsumption.toLocaleString()} L
              </span>
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 ps-4">
              {lang === 'fr' ? `Efficacité moyenne : ${data.avgEfficiency} L/100km` : lang === 'ar' ? `المعدل: ${data.avgEfficiency} لتر/100 كم` : `Avg: ${data.avgEfficiency} L/100km`}
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>{t.reportsTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.reportsSubtitle}
          </p>
        </div>

        {/* Export Controls: Unified 'Exporter en CSV/PDF' Dropdown + Direct CSV & PDF Buttons */}
        <div className="flex flex-wrap items-center gap-2" ref={exportMenuRef}>
          {/* Unified "Exporter en CSV/PDF" Button with Dropdown Menu */}
          <div className="relative">
            <button
              onClick={() => setIsExportMenuOpen((prev) => !prev)}
              disabled={isExportingPdf}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white text-xs font-bold shadow-md shadow-emerald-950/20 border border-emerald-400/30 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
              title={
                lang === 'fr'
                  ? "Exporter les logs d'activité et les rapports de flotte en CSV ou PDF"
                  : 'تصدير تقارير الأسطول وسجلات النشاط بصيغة CSV أو PDF'
              }
            >
              {isExportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Download className="w-4 h-4 text-white" />
              )}
              <span>
                {lang === 'fr'
                  ? 'Exporter en CSV/PDF'
                  : lang === 'ar'
                  ? 'تصدير بصيغة CSV/PDF'
                  : 'Export as CSV/PDF'}
              </span>
              <span className="text-[10px] uppercase tracking-wider bg-black/25 px-1.5 py-0.5 rounded font-mono font-semibold">
                {exportScope === 'all' ? 'Flotte + Logs' : exportScope === 'fleet' ? 'Flotte' : 'Logs'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Modal Menu for CSV / PDF & Scope Selection */}
            {isExportMenuOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 p-3.5 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {lang === 'fr' ? 'Centre d’Exportation Administrateur' : 'مركز تصدير التقارير والسجلات'}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {filteredVehicles.length} {lang === 'fr' ? 'véhicules' : 'مركبة'} • {activityLogs.length}{' '}
                      {lang === 'fr' ? "logs d'activité" : 'سجل نشاط'}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    CSV / PDF
                  </span>
                </div>

                {/* Scope selector inside dropdown */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    {lang === 'fr' ? '1. Contenu à inclure dans l’export :' : '1. محتوى التصدير:'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl text-[11px]">
                    <button
                      type="button"
                      onClick={() => setExportScope('all')}
                      className={`py-1.5 px-2 rounded-lg font-semibold transition-all cursor-pointer ${
                        exportScope === 'all'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'fr' ? 'Flotte + Logs' : 'الكل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportScope('fleet')}
                      className={`py-1.5 px-2 rounded-lg font-semibold transition-all cursor-pointer ${
                        exportScope === 'fleet'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'fr' ? 'Rapports Flotte' : 'الأسطول'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportScope('logs')}
                      className={`py-1.5 px-2 rounded-lg font-semibold transition-all cursor-pointer ${
                        exportScope === 'logs'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {lang === 'fr' ? "Logs d'Activité" : 'السجلات'}
                    </button>
                  </div>
                </div>

                {/* Format download triggers */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    {lang === 'fr' ? '2. Télécharger au format souhaité :' : '2. اختر صيغة التحميل:'}
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleExport('csv')}
                      className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-800 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/40 text-xs font-bold transition-all cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>{lang === 'fr' ? 'Télécharger CSV' : 'تحميل CSV'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExport('pdf')}
                      className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-800 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/40 text-xs font-bold transition-all cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      <span>{lang === 'fr' ? 'Télécharger PDF' : 'تحميل PDF'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExport('both')}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-all cursor-pointer mt-1"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {lang === 'fr'
                        ? 'Télécharger Pack Complet (CSV + PDF)'
                        : 'تحميل الحزمة الكاملة (CSV + PDF)'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick direct CSV button */}
          <button
            onClick={() => handleExport('csv', 'all')}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            title={lang === 'fr' ? "Télécharger directement les rapports de flotte et logs d'activité en CSV" : 'تحميل CSV'}
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>CSV (Flotte & Logs)</span>
          </button>

          {/* Quick direct PDF button */}
          <button
            onClick={() => handleExport('pdf', 'all')}
            disabled={isExportingPdf}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
            title={lang === 'fr' ? "Télécharger directement le rapport consolidé et les logs d'activité en PDF" : 'تحميل PDF'}
          >
            <FileDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>PDF (Flotte & Logs)</span>
          </button>
        </div>
      </div>

      {/* Success export notification */}
      {exportNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Summary Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/80 p-3.5 rounded-2xl shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              {lang === 'fr' ? "Résumé de la Flotte & Journal d'Activité" : 'ملخص الأسطول وسجلات النشاط'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {filteredVehicles.length} {lang === 'fr' ? 'véhicules filtrés' : 'مركبات مصفاة'} • {activityLogs.length}{' '}
              {lang === 'fr' ? "logs d'activité horodatés" : 'سجل نشاط'} •{' '}
              {dateRange === 'today' ? t.reportToday : dateRange === 'week' ? t.reportWeek : t.reportMonth}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleExport('csv', 'logs')}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/90 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{lang === 'fr' ? "Logs d'activité (CSV)" : 'سجلات النشاط (CSV)'}</span>
          </button>

          <button
            onClick={() => handleExport('pdf', 'all')}
            disabled={isExportingPdf}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/90 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-60"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            <span>{lang === 'fr' ? 'Rapport Consolidé & Logs (PDF)' : 'التقرير الموحد والسجلات (PDF)'}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{t.kpiTotalVehicles}</span>
            <Car className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {filteredVehicles.length}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            {activeCount} {lang === 'fr' ? 'en circulation' : 'في حركة حالياً'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{t.kpiTotalDistanceToday}</span>
            <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {totalKmToday.toLocaleString()} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">km</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr' ? 'Moyenne : 142 km / véhicule' : 'المعدل: 142 كم / مركبة'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{t.kpiFuelConsumption}</span>
            <Fuel className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {totalFuelLiters} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">Litres</span>
          </div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400/90 mt-1">
            7.8 L / 100km (Gasoil 10ppm)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? "Logs d'Activité & Alertes" : 'سجلات النشاط والتنبيهات'}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {activityLogs.length}
          </div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
            {alerts.filter((a) => a.severity === 'critical').length} {lang === 'fr' ? 'alertes critiques' : 'تنبيهات حرجة'}
          </div>
        </div>
      </div>

      {/* Filter and Date selector: Period + Cascading Department -> Division -> Driver */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs self-start lg:self-auto">
          <button
            onClick={() => setDateRange('today')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              dateRange === 'today' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.reportToday}
          </button>
          <button
            onClick={() => setDateRange('week')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              dateRange === 'week' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.reportWeek}
          </button>
          <button
            onClick={() => setDateRange('month')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              dateRange === 'month' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.reportMonth}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter */}
          <select
            value={selectedDept}
            onChange={(e) => {
              setSelectedDept(e.target.value);
              setSelectedDivision('all');
              setSelectedDriverId('all');
            }}
            aria-label={lang === 'fr' ? 'Filtrer par département' : 'Filter by department'}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="all">
              {lang === 'fr' ? 'Tous les départements' : lang === 'ar' ? 'جميع الإدارات' : 'All Departments'}
            </option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Cascading Division Filter */}
          <select
            value={selectedDivision}
            onChange={(e) => {
              setSelectedDivision(e.target.value);
              setSelectedDriverId('all');
            }}
            aria-label={lang === 'fr' ? 'Filtrer par division' : 'Filter by division'}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="all">
              {lang === 'fr' ? 'Toutes les divisions' : lang === 'ar' ? 'جميع الأقسام' : 'All Divisions'}
            </option>
            {availableDivisions.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>

          {/* Driver Filter */}
          {drivers.length > 0 && (
            <select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              aria-label={lang === 'fr' ? 'Filtrer par chauffeur' : 'Filter by driver'}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="all">
                {lang === 'fr' ? 'Tous les chauffeurs' : lang === 'ar' ? 'جميع السائقين' : 'All Drivers'}
              </option>
              {availableDrivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({getDriverAssignedVehicleIds(d).length} véh.)
                </option>
              ))}
            </select>
          )}

          {(selectedDept !== 'all' || selectedDivision !== 'all' || selectedDriverId !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedDept('all');
                setSelectedDivision('all');
                setSelectedDriverId('all');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              title={lang === 'fr' ? 'Réinitialiser les filtres' : 'Reset filters'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إعادة ضبط' : 'Réinit.'}</span>
            </button>
          )}
        </div>
      </div>

      {/* RECHARTS WEEKLY TREND LINE CHART SECTION */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-6 shadow-sm dark:shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {lang === 'fr' 
                  ? 'Tendance Hebdomadaire : Utilisation & Consommation Carburant'
                  : lang === 'ar'
                  ? 'الاتجاه الأسبوعي: معدل تشغيل الأسطول واستهلاك الوقود'
                  : 'Weekly Trend: Vehicle Utilization & Fuel Consumption'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'fr'
                ? 'Courbes télématiques corrélant le taux de mobilisation de la flotte (%) et le volume de carburant consommé (Litres).'
                : lang === 'ar'
                ? 'رسم بياني يربط بين نسبة استخدام شاحنات ومركبات الأسطول وحجم الوقود المستهلك (لتر).'
                : 'Telematics correlation chart linking fleet mobilization rate (%) with fuel volume burned (Liters).'}
            </p>
          </div>

          {/* Metric View Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950/70 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs self-start sm:self-auto">
            <button
              onClick={() => setChartMetric('both')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                chartMetric === 'both' 
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold shadow-xs' 
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'fr' ? 'Tous les deux' : lang === 'ar' ? 'كلا المؤشرين' : 'Both'}
            </button>
            <button
              onClick={() => setChartMetric('utilization')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMetric === 'utilization' 
                  ? 'bg-emerald-600 text-white font-bold shadow-xs' 
                  : 'text-emerald-700 dark:text-emerald-400/80 hover:text-emerald-900 dark:hover:text-emerald-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>{lang === 'fr' ? 'Utilisation (%)' : lang === 'ar' ? 'الاستخدام (%)' : 'Utilization (%)'}</span>
            </button>
            <button
              onClick={() => setChartMetric('fuel')}
              className={`px-2.5 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMetric === 'fuel' 
                  ? 'bg-amber-600 text-white font-bold shadow-xs' 
                  : 'text-amber-700 dark:text-amber-400/80 hover:text-amber-900 dark:hover:text-amber-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <span>{lang === 'fr' ? 'Carburant (L)' : lang === 'ar' ? 'الوقود (لتر)' : 'Fuel (L)'}</span>
            </button>
          </div>
        </div>

        {/* Quick Weekly KPI summary row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-[11px]">
              <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'fr' ? 'Utilisation moyenne' : lang === 'ar' ? 'متوسط الاستخدام' : 'Avg Utilization'}</span>
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white font-mono mt-1">
              {avgUtilization}%
            </div>
            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
              {lang === 'fr' ? 'Taux cible > 75% atteint' : lang === 'ar' ? 'الهدف > 75% محقق' : 'Target > 75% met'}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-[11px]">
              <Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{lang === 'fr' ? 'Pic opérationnel' : lang === 'ar' ? 'ذروة التشغيل' : 'Peak Day'}</span>
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white font-mono mt-1">
              {peakDay.dayFull}
            </div>
            <div className="text-[10px] text-blue-600 dark:text-blue-400 mt-0.5">
              {peakDay.utilizationRate}% ({peakDay.activeVehicles} {lang === 'fr' ? 'véhicules' : lang === 'ar' ? 'مركبة' : 'units'})
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-[11px]">
              <Fuel className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{lang === 'fr' ? 'Carburant hebdo total' : lang === 'ar' ? 'إجمالي وقود الأسبوع' : 'Weekly Fuel'}</span>
            </div>
            <div className="text-xl font-bold text-amber-600 dark:text-amber-400 font-mono mt-1">
              {totalWeeklyFuel.toLocaleString()} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">L</span>
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              ~7.8 L / 100km {lang === 'fr' ? 'en moyenne' : lang === 'ar' ? 'معدل' : 'avg'}
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800/80 rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-[11px]">
              <MapPin className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{lang === 'fr' ? 'Distance cumulée' : lang === 'ar' ? 'المسافة الإجمالية' : 'Total Distance'}</span>
            </div>
            <div className="text-xl font-bold text-purple-700 dark:text-purple-300 font-mono mt-1">
              {totalWeeklyKm.toLocaleString()} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">km</span>
            </div>
            <div className="text-[10px] text-purple-600 dark:text-purple-400 mt-0.5">
              7 {lang === 'fr' ? 'jours analysés' : lang === 'ar' ? 'أيام مدروسة' : 'days tracked'}
            </div>
          </div>
        </div>

        {/* Recharts Chart Container */}
        <div className="w-full h-72 sm:h-84 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={weeklyTrendData}
              margin={{ top: 15, right: 25, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#94a3b8"
                opacity={0.2}
                vertical={false}
              />

              <XAxis
                dataKey="day"
                stroke="#64748b"
                fontSize={12}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                dy={6}
              />

              {(chartMetric === 'both' || chartMetric === 'utilization') && (
                <YAxis
                  yAxisId="left"
                  stroke="#10b981"
                  fontSize={11}
                  domain={[0, 100]}
                  unit="%"
                  tickLine={false}
                  axisLine={{ stroke: '#10b981' }}
                  dx={-2}
                />
              )}

              {(chartMetric === 'both' || chartMetric === 'fuel') && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#f59e0b"
                  fontSize={11}
                  unit=" L"
                  tickLine={false}
                  axisLine={{ stroke: '#f59e0b' }}
                  dx={2}
                />
              )}

              <Tooltip content={<CustomTooltip />} />

              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px' }}
                formatter={(value: string) => (
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 mx-1">{value}</span>
                )}
              />

              {(chartMetric === 'both' || chartMetric === 'utilization') && (
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="utilizationRate"
                  name={lang === 'fr' ? 'Taux d’utilisation (%)' : lang === 'ar' ? 'معدل الاستخدام (%)' : 'Utilization Rate (%)'}
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#10b981', stroke: '#064e3b', strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#34d399', stroke: '#ffffff', strokeWidth: 2 }}
                />
              )}

              {(chartMetric === 'both' || chartMetric === 'fuel') && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="fuelConsumption"
                  name={lang === 'fr' ? 'Consommation carburant (L)' : lang === 'ar' ? 'استهلاك الوقود (لتر)' : 'Fuel Consumption (L)'}
                  stroke="#f59e0b"
                  strokeWidth={3}
                  strokeDasharray={chartMetric === 'both' ? '5 5' : undefined}
                  dot={{ r: 4, fill: '#f59e0b', stroke: '#78350f', strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#fbbf24', stroke: '#ffffff', strokeWidth: 2 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Bottom Insight Footer Card */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
          <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              {lang === 'fr' ? 'Constat d’optimisation :' : lang === 'ar' ? 'ملاحظة تحليلية :' : 'Optimization Note:'}
            </span>{' '}
            {lang === 'fr' 
              ? `Pic d'activité logistique observé le ${peakDay.dayFull} avec ${peakDay.utilizationRate}% de la flotte mobilisée. La consommation de gasoil suit directement le volume kilométrique avec une économie de ~58% enregistrée en fin de semaine (Samedi-Dimanche).`
              : lang === 'ar'
              ? `تم تسجيل ذروة النشاط اللوجستي يوم ${peakDay.dayFull} بنسبة تشغيل ${peakDay.utilizationRate}% من الأسطول. ويظهر ارتباط مباشر بين المسافات والوقود المستهلك مع تسجيل وفر بنسبة ~58% خلال عطلة نهاية الأسبوع.`
              : `Operational peak observed on ${peakDay.dayFull} with ${peakDay.utilizationRate}% fleet mobilization. Fuel consumption correlates with total distance while saving ~58% on weekend off-peak windows.`}
          </div>
        </div>
      </div>

      {/* Tabbed Data Section: Fleet, By Department, By Division, By Driver, & Activity Logs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-2xl">
        {/* Table Toolbar with View Switcher & Context-Aware CSV/PDF Export */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <div className="flex items-center gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTableTab('fleet')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTableTab === 'fleet'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>
                {lang === 'fr'
                  ? `Flotte (${filteredVehicles.length})`
                  : `الأسطول (${filteredVehicles.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('departments')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTableTab === 'departments'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>
                {lang === 'fr'
                  ? `Par Département (${departmentBreakdown.length})`
                  : `حسب الإدارة (${departmentBreakdown.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('divisions')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTableTab === 'divisions'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {lang === 'fr'
                  ? `Par Division (${divisionBreakdown.length})`
                  : `حسب القسم (${divisionBreakdown.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('drivers')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTableTab === 'drivers'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {lang === 'fr'
                  ? `Par Chauffeur (${driverBreakdown.length})`
                  : `حسب السائق (${driverBreakdown.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTableTab('logs')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTableTab === 'logs'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {lang === 'fr'
                  ? `Logs d'Activité (${activityLogs.length})`
                  : `سجلات النشاط (${activityLogs.length})`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTableTab === 'logs' && (
              <div className="flex items-center gap-1.5 text-xs">
                <ListFilter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={logSeverityFilter}
                  onChange={(e) => setLogSeverityFilter(e.target.value as any)}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="all">{lang === 'fr' ? 'Toutes criticités' : 'جميع المستويات'}</option>
                  <option value="critical">{lang === 'fr' ? 'Critiques uniquement' : 'حرجة فقط'}</option>
                  <option value="warning">{lang === 'fr' ? 'Avertissements' : 'تحذيرات'}</option>
                  <option value="nominal">{lang === 'fr' ? 'Activité nominale' : 'نشاط عادي'}</option>
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleExport('csv', activeTableTab === 'logs' ? 'logs' : 'fleet')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 text-xs font-bold transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>
                {activeTableTab === 'logs'
                  ? lang === 'fr'
                    ? 'Exporter Logs (CSV)'
                    : 'تصدير السجلات (CSV)'
                  : lang === 'fr'
                  ? 'Exporter Rapport (CSV)'
                  : 'تصدير التقرير (CSV)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('pdf', activeTableTab === 'logs' ? 'logs' : 'fleet')}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700/60 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {activeTableTab === 'logs'
                  ? lang === 'fr'
                    ? 'Exporter Logs (PDF)'
                    : 'تصدير السجلات (PDF)'
                  : lang === 'fr'
                  ? 'Exporter Rapport (PDF)'
                  : 'تصدير التقرير (PDF)'}
              </span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        {activeTableTab === 'fleet' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start">{t.plateNumber}</th>
                  <th className="px-4 py-3 text-start">{t.brandModel}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الإدارة / القسم' : 'Département & Division'}</th>
                  <th className="px-4 py-3 text-start">{t.mapDriver}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'مسافة الفترة' : 'Km Période'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الوقود التقديري' : 'Carburant Est.'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التنبيهات' : 'Alertes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
                {filteredVehicles.map((v) => {
                  const vehicleAlerts = alerts.filter((a) => a.vehicleId === v.id);
                  const periodKm = Math.round(((v.odometerKm % 200) + 50) * periodFactor);
                  const periodFuel = (periodKm * 0.08).toFixed(1);
                  const vDiv = v.division || getDefaultDivisionForDepartment(v.department);

                  return (
                    <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {v.plate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {v.brand} {v.model}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{v.department}</div>
                        <div className="text-[10px] text-slate-500">{vDiv}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {v.assignedDriver?.name || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {periodKm.toLocaleString()} km
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap font-medium">
                        {periodFuel} L
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {vehicleAlerts.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{vehicleAlerts.length} {lang === 'ar' ? 'تنبيه(ات)' : 'alerte(s)'}</span>
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'مطابق ومؤمن' : 'Conforme'}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : activeTableTab === 'departments' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الإدارة / القسم' : 'Département'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الأقسام الفرعية' : 'Divisions'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المركبات / النشطة' : 'Parc / Actifs'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'معدل الاستخدام' : 'Utilisation'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المسافة' : 'Distance Période'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الوقود' : 'Carburant Est.'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التنبيهات' : 'Alertes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {departmentBreakdown.map((row) => (
                  <tr
                    key={row.department}
                    onClick={() => {
                      setSelectedDept(row.department);
                      setSelectedDivision('all');
                      setSelectedDriverId('all');
                    }}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {row.department}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.divisionCount}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.vehicleCount} ({row.activeCount} actifs)
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {row.utilizationPct}%
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.periodKm.toLocaleString()} km
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                      {row.periodFuel.toLocaleString()} L
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.alertCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{row.alertCount}</span>
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>0 alerte</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeTableTab === 'divisions' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'القسم الفرعي' : 'Division'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الإدارة الأم' : 'Département'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المركبات' : 'Véhicules'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'السائقين' : 'Chauffeurs'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المسافة' : 'Distance Période'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الوقود' : 'Carburant Est.'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التنبيهات' : 'Alertes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {divisionBreakdown.map((row) => (
                  <tr
                    key={`${row.department}::${row.division}`}
                    onClick={() => {
                      setSelectedDept(row.department);
                      setSelectedDivision(row.division);
                      setSelectedDriverId('all');
                    }}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {row.division}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.department}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.vehicleCount} ({row.activeCount} actifs)
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.driverCount}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.periodKm.toLocaleString()} km
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                      {row.periodFuel.toLocaleString()} L
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.alertCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{row.alertCount}</span>
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Conforme</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeTableTab === 'drivers' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'السائق' : 'Chauffeur'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الإدارة / القسم' : 'Département & Division'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المركبات المعينة' : 'Véhicules Affectés'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'مؤشر إيكو' : 'Éco-Score'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المسافة' : 'Km Période'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الوقود' : 'Carburant Est.'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التنبيهات' : 'Alertes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {driverBreakdown.map((row) => (
                  <tr
                    key={row.driver.id}
                    onClick={() => setSelectedDriverId(row.driver.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">{row.driver.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">CIN: {row.driver.cin}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{row.driver.department}</div>
                      <div className="text-[10px] text-slate-500">{row.division}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.assignedVehs.length > 0 ? (
                          row.assignedVehs.map((v) => (
                            <span
                              key={v.id}
                              className={`inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                                v.id === row.activeVeh?.id
                                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold'
                                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {v.id === row.activeVeh?.id && <Star className="w-2.5 h-2.5 fill-current" />}
                              {v.plateCode}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">Réserve</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {row.driver.ecoScore}/100
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {row.periodKm.toLocaleString()} km
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                      {row.periodFuel} L ({row.driver.fuelEfficiencyL100km} L/100)
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.alertCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{row.alertCount}</span>
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>0 alerte</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التوقيت' : 'Horodatage'}</th>
                  <th className="px-4 py-3 text-start">{t.plateNumber}</th>
                  <th className="px-4 py-3 text-start">{t.mapDriver}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'نوع الحدث' : 'Événement / Log'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التفاصيل' : 'Description Télématique'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الموقع' : 'Localisation GPS'}</th>
                  <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الحالة' : 'Criticité / État'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
                {displayedActivityLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      <div>{log.vehiclePlate}</div>
                      <div className="text-[10px] font-sans font-normal text-slate-500">{log.vehicleModel}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div>{log.driverName}</div>
                      <div className="text-[10px] text-slate-500">
                        {log.department} · {log.division}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {log.eventType}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate" title={log.description}>
                      {log.description}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {log.location}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {log.severity === 'critical' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">
                          <ShieldAlert className="w-3 h-3" />
                          <span>{log.statusLabel}</span>
                        </span>
                      ) : log.severity === 'warning' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{log.statusLabel}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{log.statusLabel}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
