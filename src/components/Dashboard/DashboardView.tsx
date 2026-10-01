import React, { useState, useMemo } from 'react';
import {
  Car,
  Fuel,
  AlertTriangle,
  ShieldAlert,
  MapPin,
  Gauge,
  Activity,
  ArrowUpRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  Navigation,
  Bell,
  Zap,
  Truck,
  Building2,
  Eye,
  Check,
  FileText
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { Vehicle, AlertNotification, UserRole, User, ActiveSidebarTab } from '../../types/fleet';
import { Language } from '../../i18n/translations';
import { FuelConsumptionBreakdown } from './FuelConsumptionBreakdown';

interface DashboardViewProps {
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  currentUser: User;
  currentRole: UserRole;
  lang: Language;
  onNavigateTab: (tab: ActiveSidebarTab) => void;
  onSelectVehicleOnMap: (vehicleId: string) => void;
  onAcknowledgeAlert?: (alertId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  vehicles,
  alerts,
  currentUser,
  currentRole,
  lang,
  onNavigateTab,
  onSelectVehicleOnMap,
  onAcknowledgeAlert,
}) => {
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'idle' | 'stopped' | 'offline'>('all');
  const [chartView, setChartView] = useState<'fuel_distance' | 'hourly_utilization'>('fuel_distance');

  // Compute fleet status distribution
  const totalVehicles = vehicles.length;
  const activeMovingVehicles = vehicles.filter((v) => v.status === 'active');
  const idleVehicles = vehicles.filter((v) => v.status === 'idle');
  const stoppedVehicles = vehicles.filter((v) => v.status === 'stopped');
  const offlineVehicles = vehicles.filter((v) => v.status === 'offline');

  const movingCount = activeMovingVehicles.length;
  const idleCount = idleVehicles.length;
  const stoppedCount = stoppedVehicles.length;
  const offlineCount = offlineVehicles.length;

  const fleetMobilizationRate = totalVehicles > 0 ? Math.round(((movingCount + idleCount) / totalVehicles) * 100) : 0;

  // Fuel & Telematics calculations
  const totalKmToday = vehicles.reduce((acc, v) => acc + (v.todayDistanceKm || (v.odometerKm % 300 + 45)), 0);
  const totalFuelLitersToday = Math.round(totalKmToday * 0.078);
  const avgFuelTankPct = totalVehicles > 0 ? Math.round(vehicles.reduce((acc, v) => acc + v.fuelLevelPct, 0) / totalVehicles) : 0;
  const avgSpeedMoving = movingCount > 0 ? Math.round(activeMovingVehicles.reduce((acc, v) => acc + v.speedKmH, 0) / movingCount) : 58;

  // Critical alerts
  const criticalAlerts = useMemo(() => {
    return alerts.filter((a) => a.severity === 'critical');
  }, [alerts]);

  const unacknowledgedCritical = useMemo(() => {
    return criticalAlerts.filter((a) => !a.acknowledged);
  }, [criticalAlerts]);

  // Departments aggregation
  const departmentsSummary = useMemo(() => {
    const map = new Map<string, { total: number; active: number; fuelLiters: number; km: number }>();
    vehicles.forEach((v) => {
      const existing = map.get(v.department) || { total: 0, active: 0, fuelLiters: 0, km: 0 };
      const vKm = v.todayDistanceKm || (v.odometerKm % 300 + 45);
      map.set(v.department, {
        total: existing.total + 1,
        active: existing.active + (v.status === 'active' || v.status === 'idle' ? 1 : 0),
        fuelLiters: existing.fuelLiters + Math.round(vKm * 0.078),
        km: existing.km + vKm,
      });
    });
    return Array.from(map.entries()).map(([dept, data]) => ({
      dept,
      ...data,
      utilizationRate: data.total > 0 ? Math.round((data.active / data.total) * 100) : 0,
    }));
  }, [vehicles]);

  // Filtered vehicles list for quick dispatch table
  const displayedVehicles = useMemo(() => {
    if (statusFilter === 'all') return vehicles.slice(0, 7);
    return vehicles.filter((v) => v.status === statusFilter).slice(0, 7);
  }, [vehicles, statusFilter]);

  // Trend Chart Data (Hourly today, Daily week)
  const chartData = useMemo(() => {
    if (period === 'today') {
      return [
        { time: '06h', km: Math.round(totalKmToday * 0.05), fuel: Math.round(totalFuelLitersToday * 0.05), activeUnits: Math.round(movingCount * 0.4) },
        { time: '08h', km: Math.round(totalKmToday * 0.18), fuel: Math.round(totalFuelLitersToday * 0.17), activeUnits: Math.round(movingCount * 0.85) },
        { time: '10h', km: Math.round(totalKmToday * 0.22), fuel: Math.round(totalFuelLitersToday * 0.23), activeUnits: movingCount },
        { time: '12h', km: Math.round(totalKmToday * 0.15), fuel: Math.round(totalFuelLitersToday * 0.14), activeUnits: Math.round(movingCount * 0.75) },
        { time: '14h', km: Math.round(totalKmToday * 0.20), fuel: Math.round(totalFuelLitersToday * 0.21), activeUnits: Math.round(movingCount * 0.95) },
        { time: '16h', km: Math.round(totalKmToday * 0.12), fuel: Math.round(totalFuelLitersToday * 0.13), activeUnits: Math.round(movingCount * 0.65) },
        { time: '18h', km: Math.round(totalKmToday * 0.06), fuel: Math.round(totalFuelLitersToday * 0.05), activeUnits: Math.round(movingCount * 0.35) },
        { time: '20h', km: Math.round(totalKmToday * 0.02), fuel: Math.round(totalFuelLitersToday * 0.02), activeUnits: Math.round(movingCount * 0.15) },
      ];
    } else if (period === 'week') {
      const days = [
        { label: lang === 'ar' ? 'الإثنين' : 'Lun', factor: 0.9 },
        { label: lang === 'ar' ? 'الثلاثاء' : 'Mar', factor: 1.05 },
        { label: lang === 'ar' ? 'الأربعاء' : 'Mer', factor: 1.12 },
        { label: lang === 'ar' ? 'الخميس' : 'Jeu', factor: 1.2 },
        { label: lang === 'ar' ? 'الجمعة' : 'Ven', factor: 1.0 },
        { label: lang === 'ar' ? 'السبت' : 'Sam', factor: 0.45 },
        { label: lang === 'ar' ? 'الأحد' : 'Dim', factor: 0.25 },
      ];
      return days.map((d) => {
        const km = Math.round(totalKmToday * d.factor);
        const fuel = Math.round(km * 0.078);
        return {
          time: d.label,
          km,
          fuel,
          activeUnits: Math.round(movingCount * (d.factor > 0.8 ? 1 : 0.4)),
        };
      });
    } else {
      return [
        { time: 'S1', km: Math.round(totalKmToday * 5.2), fuel: Math.round(totalFuelLitersToday * 5.2), activeUnits: movingCount },
        { time: 'S2', km: Math.round(totalKmToday * 5.8), fuel: Math.round(totalFuelLitersToday * 5.8), activeUnits: movingCount },
        { time: 'S3', km: Math.round(totalKmToday * 6.1), fuel: Math.round(totalFuelLitersToday * 6.1), activeUnits: movingCount },
        { time: 'S4', km: Math.round(totalKmToday * 5.4), fuel: Math.round(totalFuelLitersToday * 5.4), activeUnits: movingCount },
      ];
    }
  }, [period, totalKmToday, totalFuelLitersToday, movingCount, lang]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 lg:p-6 space-y-6">
      {/* 1. Header with Breadcrumb & Scope Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono mb-1">
            <span>FLOTTEMAESTRO</span>
            <span>/</span>
            <span className="text-emerald-600 dark:text-emerald-400">{lang === 'ar' ? 'لوحة القيادة والمؤشرات' : 'Tableau de Bord Exécutif'}</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Gauge className="w-6 h-6 text-emerald-500 dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'مؤشرات الأسطول واللوجستيك' : 'Vue d’Ensemble & Statut de la Flotte'}</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl text-balance">
            {lang === 'ar'
              ? 'ملخص عمليات الأسطول في الوقت الفعلي: المركبات النشطة، استهلاك الوقود ومؤشرات التنبيه الحرجة.'
              : 'Synthèse en temps réel des opérations de flotte : mobilisation des véhicules, indicateurs de carburant et alertes critiques.'}
          </p>
        </div>

        {/* Period Selector & Shortcuts */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Time range segmented filter */}
          <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 text-xs shadow-2xs">
            <button
              onClick={() => setPeriod('today')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                period === 'today' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'اليوم' : 'Aujourd’hui'}
            </button>
            <button
              onClick={() => setPeriod('week')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                period === 'week' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'هذا الأسبوع' : 'Semaine'}
            </button>
            <button
              onClick={() => setPeriod('month')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                period === 'month' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'هذا الشهر' : 'Mois'}
            </button>
          </div>

          {/* Quick jump to Live Map */}
          <button
            onClick={() => onNavigateTab('map')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition-all cursor-pointer shadow-2xs hover:scale-[1.02]"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'الخريطة المباشرة' : 'Carte GPS'}</span>
            <ArrowUpRight className="w-3 h-3 text-slate-400" />
          </button>

          {/* Quick jump to Reports */}
          <button
            onClick={() => onNavigateTab('reports')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
          >
            <FileText className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
            <span>{lang === 'ar' ? 'التقارير' : 'Rapports'}</span>
          </button>
        </div>
      </div>

      {/* 2. Top Metric KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Vehicles & Fleet Mobilization */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              {lang === 'ar' ? 'المركبات النشطة والتشغيل' : 'Véhicules Actifs'}
            </span>
            <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              {fleetMobilizationRate}% {lang === 'ar' ? 'تشغيل' : 'mobilisés'}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
              {movingCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              / {totalVehicles} {lang === 'ar' ? 'مركبة' : 'unités'}
            </span>
          </div>

          {/* Multi-segmented mini bar */}
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5">
            <div
              style={{ width: `${(movingCount / Math.max(1, totalVehicles)) * 100}%` }}
              className="bg-emerald-500 h-full transition-all"
              title={`${movingCount} En mouvement`}
            />
            <div
              style={{ width: `${(idleCount / Math.max(1, totalVehicles)) * 100}%` }}
              className="bg-amber-400 h-full transition-all"
              title={`${idleCount} Ralenti moteur`}
            />
            <div
              style={{ width: `${(stoppedCount / Math.max(1, totalVehicles)) * 100}%` }}
              className="bg-slate-300 dark:bg-slate-600 h-full transition-all"
              title={`${stoppedCount} À l'arrêt`}
            />
            <div
              style={{ width: `${(offlineCount / Math.max(1, totalVehicles)) * 100}%` }}
              className="bg-rose-500 h-full transition-all"
              title={`${offlineCount} Hors ligne`}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block" />
              {movingCount} {lang === 'ar' ? 'متحركة' : 'en route'}
            </span>
            <span className="flex items-center gap-1 text-amber-500 dark:text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 inline-block" />
              {idleCount} {lang === 'ar' ? 'تباطؤ' : 'ralenti'}
            </span>
            <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500 inline-block" />
              {stoppedCount} {lang === 'ar' ? 'متوقفة' : 'arrêt'}
            </span>
          </div>
        </div>

        {/* Card 2: Fuel Consumption KPIs */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Fuel className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              {lang === 'ar' ? 'استهلاك الوقود' : 'Consommation Carburant'}
            </span>
            <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 font-bold">
              ~7.8 L/100km
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-500 dark:text-amber-400 font-mono tabular-nums">
              {totalFuelLitersToday.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">Litres (Est.)</span>
          </div>

          {/* Progress bar of tank avg */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              <span>{lang === 'ar' ? 'متوسط امتلاء الخزانات' : 'Niveau moyen réservoirs'}</span>
              <span className="text-slate-900 dark:text-white font-bold">{avgFuelTankPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${avgFuelTankPct}%` }}
                className="bg-gradient-to-r from-amber-500 to-amber-400 h-full rounded-full transition-all"
              />
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between pt-0.5 border-t border-slate-100 dark:border-slate-800/60 font-mono">
            <span>{lang === 'ar' ? 'وفر متوقع بالحد من التباطؤ:' : 'Gain éco-conduite :'}</span>
            <button
              onClick={() => {
                const el = document.getElementById('fuel-breakdown-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-bold font-mono text-[11px] underline cursor-pointer"
            >
              {lang === 'ar' ? 'تفاصيل الكفاءة (L/100km)' : 'Détails Efficacité →'}
            </button>
          </div>
        </div>

        {/* Card 3: Distance & Activity */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-blue-500 dark:text-blue-400" />
              {lang === 'ar' ? 'المسافة والسرعة' : 'Kilométrage Flotte'}
            </span>
            <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20 font-bold">
              {avgSpeedMoving} km/h moy.
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
              {totalKmToday.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">km parcourus</span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              <span>{lang === 'ar' ? 'متوسط المسافة لكل مركبة' : 'Moyenne par véhicule'}</span>
              <span className="text-slate-900 dark:text-white font-bold">
                {totalVehicles > 0 ? Math.round(totalKmToday / totalVehicles) : 0} km
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${Math.min(100, Math.round((totalKmToday / (totalVehicles * 200 || 1)) * 100))}%` }}
                className="bg-blue-500 h-full rounded-full transition-all"
              />
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between pt-0.5 border-t border-slate-100 dark:border-slate-800/60 font-mono">
            <span>{lang === 'ar' ? 'أعلى وحدة نشاطاً:' : 'Véhicule phare :'}</span>
            <span className="text-slate-900 dark:text-white font-bold font-mono truncate max-w-[120px]">
              {vehicles[0]?.plate || '—'}
            </span>
          </div>
        </div>

        {/* Card 4: Critical Alerts & Compliance */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl space-y-3 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              {lang === 'ar' ? 'التنبيهات الحرجة' : 'Alertes Critiques'}
            </span>
            {unacknowledgedCritical.length > 0 ? (
              <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-300 bg-rose-500/10 dark:bg-rose-500/20 px-2 py-0.5 rounded-full border border-rose-500/30 dark:border-rose-500/40 animate-pulse">
                {unacknowledgedCritical.length} {lang === 'ar' ? 'غير معاينة' : 'à traiter'}
              </span>
            ) : (
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 font-bold">
                {lang === 'ar' ? 'مطابق' : 'Conforme'}
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-2">
            <span className={`text-3xl font-black font-mono tabular-nums ${unacknowledgedCritical.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
              {criticalAlerts.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              / {alerts.length} {lang === 'ar' ? 'إجمالي التنبيهات' : 'alertes totales'}
            </span>
          </div>

          {/* Quick status text */}
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-[11px] flex items-center justify-between">
            <span className="text-slate-700 dark:text-slate-300 font-medium truncate">
              {criticalAlerts.length > 0 
                ? (lang === 'ar' ? 'تجاوز نطاق / فصل محرك' : 'Sortie de zone / Télé-coupure') 
                : (lang === 'ar' ? 'كافة النطاقات آمنة' : 'Toutes les zones sont conformes')}
            </span>
            <button
              onClick={() => onNavigateTab('alerts')}
              className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-bold text-xs shrink-0 cursor-pointer"
            >
              {lang === 'ar' ? 'عرض الكل' : 'Consulter'}
            </button>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between pt-0.5 border-t border-slate-100 dark:border-slate-800/60 font-mono">
            <span>{lang === 'ar' ? 'حماية ضد السرقة:' : 'Anti-démarrage actif :'}</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              {vehicles.filter((v) => v.immobilizerActive).length} {lang === 'ar' ? 'مركبة مقفلة' : 'bloquée(s)'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Main Operational Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Fuel & Telematics Correlation Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs dark:shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                <span>{lang === 'ar' ? 'منحنى النشاط واستهلاك الوقود' : 'Corrélation Distance Parcourue & Consommation Carburant'}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'تحليل مباشر لربط المسافات المقطوعة (كم) بالوقود المستهلك (لتر) ومعدل التشغيل.'
                  : 'Analyse dynamique reliant le volume kilométrique (km) au gasoil consommé (L) sur la période.'}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setChartView('fuel_distance')}
                className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                  chartView === 'fuel_distance' ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold border border-slate-200 dark:border-slate-700 shadow-2xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'المسافة والوقود' : 'Distance & Carburant'}
              </button>
              <button
                onClick={() => setChartView('hourly_utilization')}
                className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                  chartView === 'hourly_utilization' ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold border border-slate-200 dark:border-slate-700 shadow-2xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'المركبات النشطة' : 'Unités Mobilisées'}
              </button>
            </div>
          </div>

          {/* Recharts Container */}
          <div className="w-full h-72 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              {chartView === 'fuel_distance' ? (
                <AreaChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fuelGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="kmGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis yAxisId="left" stroke="#10b981" fontSize={11} tickLine={false} unit=" km" />
                  <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" fontSize={11} tickLine={false} unit=" L" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '8px', fontSize: '12px' }} />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="km"
                    name={lang === 'ar' ? 'المسافة (كم)' : 'Distance (km)'}
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#kmGradient)"
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="fuel"
                    name={lang === 'ar' ? 'الوقود (لتر)' : 'Carburant (L)'}
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#fuelGradient)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#10b981" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '8px', fontSize: '12px' }} />
                  <Bar
                    dataKey="activeUnits"
                    name={lang === 'ar' ? 'المركبات في حركة' : 'Unités en mission'}
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Quick Insights Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-mono">
                {lang === 'ar' ? 'كفاءة استهلاك الوقود' : 'Efficacité Globale'}
              </span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 block">
                7.8 L / 100km
              </span>
              <span className="text-[10px] text-slate-500">Gasoil 10ppm conforme</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-mono">
                {lang === 'ar' ? 'ساعات الذروة التشغيلية' : 'Pic Opérationnel'}
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5 block">
                10:00 - 15:00
              </span>
              <span className="text-[10px] text-blue-500 dark:text-blue-400">92% mobilisation flotte</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-mono">
                {lang === 'ar' ? 'انبعاثات CO2 المخفضة' : 'Bilan Éco-Conduite'}
              </span>
              <span className="text-base font-bold text-amber-500 dark:text-amber-400 font-mono mt-0.5 block">
                -340 kg CO2
              </span>
              <span className="text-[10px] text-slate-500">Grâce à l’anti-ralenti</span>
            </div>
          </div>
        </div>

        {/* Right Column (1 span): Recent Critical Alerts Action Center */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs dark:shadow-2xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 dark:text-rose-400">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'التنبيهات الحرجة الأخيرة' : 'Alertes Critiques Récentes'}
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {criticalAlerts.length} {lang === 'ar' ? 'تنبيه ذو أولوية عالية' : 'événement(s) prioritaire(s)'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => onNavigateTab('alerts')}
                className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'عرض السجل' : 'Tout voir'}
              </button>
            </div>

            {/* List of critical alerts */}
            <div className="space-y-2.5 mt-3 max-h-[340px] overflow-y-auto pr-1">
              {criticalAlerts.length > 0 ? (
                criticalAlerts.slice(0, 4).map((alert) => (
                  <div
                    key={alert.id}
                    className="p-3 rounded-2xl bg-rose-50/60 dark:bg-slate-950/80 border border-rose-200 dark:border-rose-500/30 hover:border-rose-400 dark:hover:border-rose-500/60 transition-all space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {alert.vehiclePlate}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {alert.timestamp}
                      </span>
                    </div>

                    <p className="text-xs text-rose-700 dark:text-rose-200/90 leading-relaxed font-medium">
                      {lang === 'ar' ? alert.titleAr || alert.title : alert.title}
                    </p>

                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-normal line-clamp-2">
                      {lang === 'ar' ? alert.messageAr || alert.message : alert.message}
                    </p>

                    <div className="flex items-center justify-between pt-1 border-t border-rose-100 dark:border-slate-800/80 text-xs">
                      <button
                        onClick={() => {
                          onSelectVehicleOnMap(alert.vehicleId);
                          onNavigateTab('map');
                        }}
                        className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-semibold cursor-pointer text-[11px]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'تحديد على الخريطة' : 'Localiser'}</span>
                      </button>

                      {onAcknowledgeAlert && !alert.acknowledged && (
                        <button
                          onClick={() => onAcknowledgeAlert(alert.id)}
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer text-[11px]"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{lang === 'ar' ? 'معاينة' : 'Acquitter'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center space-y-2 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/60">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 dark:text-emerald-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'لا توجد تنبيهات حرجة نشطة' : 'Aucune alerte critique en cours'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'ar'
                      ? 'جميع المركبات تسير ضمن النطاقات الجغرافية والسرعات القانونية المعتمدة.'
                      : 'L’ensemble de la flotte circule conformément aux règles géofencées.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Quick link button to geofences */}
          <button
            onClick={() => onNavigateTab('geofences')}
            className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all border border-slate-200 dark:border-slate-700 cursor-pointer shadow-2xs"
          >
            <ShieldAlert className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'إدارة النطاقات وقواعد المراقبة' : 'Gérer les Règles & Géofences'}</span>
          </button>
        </div>
      </div>

      {/* 4. Detailed Fuel Consumption & Efficiency Breakdown (Speed Profile Correlation) */}
      <div id="fuel-breakdown-section" className="scroll-mt-6">
        <FuelConsumptionBreakdown
          vehicles={vehicles}
          lang={lang}
          period={period}
          onSelectVehicleOnMap={onSelectVehicleOnMap}
        />
      </div>

      {/* 5. Operational Fleet Distribution by Department & Quick Dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs dark:shadow-2xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span>{lang === 'ar' ? 'توزيع الأسطول حسب المصالح' : 'Répartition par Direction'}</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {departmentsSummary.length} {lang === 'ar' ? 'أقسام' : 'divisions'}
            </span>
          </div>

          <div className="space-y-3">
            {departmentsSummary.map((item) => (
              <div key={item.dept} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white truncate max-w-[180px]">
                    {item.dept}
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {item.active}/{item.total} {lang === 'ar' ? 'نشطة' : 'actifs'} ({item.utilizationRate}%)
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${item.utilizationRate}%` }}
                    className="bg-emerald-500 h-full rounded-full transition-all"
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono pt-1">
                  <span>{item.km.toLocaleString()} km</span>
                  <span className="text-amber-500 dark:text-amber-400 font-medium">{item.fuelLiters} L gasoil</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Vehicle Status Dispatch Table */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs dark:shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Car className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span>{lang === 'ar' ? 'المركبات الرئيسية والموقع المباشر' : 'Relevé Immédiat de la Flotte'}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'ar' ? 'تتبع لحظي للسرعة ومستوى الوقود وسائق كل مركبة' : 'Statut télématique instantané, vitesses et chauffeurs assignés'}
              </p>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === 'all' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'الكل' : 'Tous'} ({totalVehicles})
              </button>
              <button
                onClick={() => setStatusFilter('active')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === 'active' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'حركة' : 'En route'} ({movingCount})
              </button>
              <button
                onClick={() => setStatusFilter('idle')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === 'idle' ? 'bg-amber-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'تباطؤ' : 'Ralenti'} ({idleCount})
              </button>
            </div>
          </div>

          {/* Compact Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-600 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'اللوحة' : 'Immatriculation'}</th>
                  <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'الطراز' : 'Modèle'}</th>
                  <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'السائق' : 'Chauffeur'}</th>
                  <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'السرعة' : 'Vitesse'}</th>
                  <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'الوقود' : 'Carburant'}</th>
                  <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                  <th className="px-3.5 py-2.5 text-end">{lang === 'ar' ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
                {displayedVehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {v.plate}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {v.brand} {v.model}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {v.assignedDriver?.name || '—'}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono whitespace-nowrap">
                      {v.status === 'active' ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">{v.speedKmH} km/h</span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">0 km/h</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-amber-500 dark:text-amber-400 whitespace-nowrap">
                      {v.fuelLevelPct}%
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {v.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                          {lang === 'ar' ? 'في حركة' : 'En route'}
                        </span>
                      ) : v.status === 'idle' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                          {lang === 'ar' ? 'محرك يعمل' : 'Ralenti'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">
                          {lang === 'ar' ? 'متوقفة' : 'À l’arrêt'}
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-end whitespace-nowrap">
                      <button
                        onClick={() => {
                          onSelectVehicleOnMap(v.id);
                          onNavigateTab('map');
                        }}
                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 transition-colors cursor-pointer"
                        title={lang === 'ar' ? 'عرض على الخريطة' : 'Voir sur la carte'}
                      >
                        <Navigation className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
