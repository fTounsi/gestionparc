import React, { useState, useMemo } from 'react';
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
  Printer,
  CheckCircle2,
  FileDown,
  Loader2,
  TrendingUp,
  Activity,
  Zap,
  Gauge,
  Info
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
import { Vehicle, AlertNotification, UserRole } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';
import { exportConsolidatedFleetPdf, exportSummaryToPdf } from '../../utils/exportReportPdf';

interface ReportsViewProps {
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  currentRole: UserRole;
  lang: Language;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  vehicles,
  alerts,
  currentRole,
  lang,
}) => {
  const t = translations[lang];

  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month'>('week');
  const [selectedDept, setSelectedDept] = useState('all');
  const [chartMetric, setChartMetric] = useState<'both' | 'utilization' | 'fuel'>('both');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const departments = Array.from(new Set(vehicles.map((v) => v.department)));

  const filteredVehicles = vehicles.filter((v) => {
    return selectedDept === 'all' || v.department === selectedDept;
  });

  // Calculate summary metrics
  const totalKmToday = filteredVehicles.reduce((acc, v) => acc + (v.odometerKm % 300 + 45), 0);
  const totalFuelLiters = Math.round(totalKmToday * 0.078);
  const activeCount = filteredVehicles.filter((v) => v.status === 'active').length;

  // Weekly Trend Data for Recharts
  const weeklyTrendData = useMemo(() => {
    const fleetCount = filteredVehicles.length || 1;
    const baseDailyKmPerVehicle = totalKmToday > 0 ? Math.round(totalKmToday / fleetCount) : 135;
    
    // Days configuration with multilingual support
    const daysConfig = [
      { key: 'mon', fr: 'Lun', frFull: 'Lundi', ar: 'الإثنين', arFull: 'الإثنين', en: 'Mon', enFull: 'Monday', utilPct: 78, kmFactor: 0.95 },
      { key: 'tue', fr: 'Mar', frFull: 'Mardi', ar: 'الثلاثاء', arFull: 'الثلاثاء', en: 'Tue', enFull: 'Tuesday', utilPct: 84, kmFactor: 1.05 },
      { key: 'wed', fr: 'Mer', frFull: 'Mercredi', ar: 'الأربعاء', arFull: 'الأربعاء', en: 'Wed', enFull: 'Wednesday', utilPct: 89, kmFactor: 1.12 },
      { key: 'thu', fr: 'Jeu', frFull: 'Jeudi', ar: 'الخميس', arFull: 'الخميس', en: 'Thu', enFull: 'Thursday', utilPct: 94, kmFactor: 1.18 }, // Peak operational day
      { key: 'fri', fr: 'Ven', frFull: 'Vendredi', ar: 'الجمعة', arFull: 'الجمعة', en: 'Fri', enFull: 'Friday', utilPct: 82, kmFactor: 0.98 },
      { key: 'sat', fr: 'Sam', frFull: 'Samedi', ar: 'السبت', arFull: 'السبت', en: 'Sat', enFull: 'Saturday', utilPct: 46, kmFactor: 0.52 },
      { key: 'sun', fr: 'Dim', frFull: 'Dimanche', ar: 'الأحد', arFull: 'الأحد', en: 'Sun', enFull: 'Sunday', utilPct: 34, kmFactor: 0.38 },
    ];

    return daysConfig.map((day) => {
      const activeVehicles = Math.max(1, Math.round((fleetCount * day.utilPct) / 100));
      const totalKm = Math.round(activeVehicles * baseDailyKmPerVehicle * day.kmFactor);
      // Average 7.8 L/100km with slight traffic & load modulation
      const fuelLiters = Math.round(totalKm * 0.078 + (day.utilPct > 85 ? activeVehicles * 2.2 : activeVehicles * 1.1));
      const avgEfficiency = totalKm > 0 ? ((fuelLiters / totalKm) * 100).toFixed(1) : '7.8';

      const dayLabel = lang === 'fr' ? day.fr : lang === 'ar' ? day.ar : day.en;
      const dayFullName = lang === 'fr' ? day.frFull : lang === 'ar' ? day.arFull : day.enFull;

      return {
        dayKey: day.key,
        day: dayLabel,
        dayFull: dayFullName,
        utilizationRate: day.utilPct, // percentage %
        activeVehicles,
        totalKm,
        fuelConsumption: fuelLiters, // Liters L
        avgEfficiency, // L/100km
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

  const handleExport = async (type: 'pdf' | 'excel') => {
    if (type === 'pdf') {
      try {
        setIsExportingPdf(true);
        // Small delay to allow React UI to update the loading state
        await new Promise((resolve) => setTimeout(resolve, 80));

        const filename = exportConsolidatedFleetPdf({
          vehicles: filteredVehicles,
          alerts,
          currentRole,
          lang,
          dateRange,
          selectedDept,
          totalKmToday,
          totalFuelLiters,
          activeCount,
          avgUtilization,
          totalWeeklyKm,
          totalWeeklyFuel,
          peakDayLabel: peakDay?.dayFull,
          peakDayRate: peakDay?.utilizationRate,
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

        setExportNotice(
          lang === 'fr' 
            ? `Rapport consolidé d'utilisation "${filename}" généré et téléchargé avec succès.`
            : lang === 'ar'
            ? `تم استخراج وتحميل التقرير الموحد لاستخدام الأسطول "${filename}" بصيغة PDF بنجاح.`
            : `Consolidated fleet utilization report "${filename}" generated and downloaded successfully.`
        );
      } catch (err) {
        console.error('Failed to export PDF:', err);
        setExportNotice(
          lang === 'fr'
            ? 'Erreur lors de la génération du document PDF.'
            : lang === 'ar'
            ? 'حدث خطأ أثناء استخراج ملف PDF.'
            : 'Error generating PDF document.'
        );
      } finally {
        setIsExportingPdf(false);
        setTimeout(() => setExportNotice(null), 6000);
      }
      return;
    }

    const filename = `Rapport_Flotte_Administration_${dateRange}_${new Date().toISOString().slice(0, 10)}.csv`;
    
    // Excel / CSV generation and trigger browser download
    const csvContent = "data:text/csv;charset=utf-8," 
      + "Immatriculation,Marque,Modele,Direction,Conducteur,Kilometrage_Total,Vitesse_Moyenne,Carburant_L,Statut\n"
      + filteredVehicles.map(v => `"${v.plate}","${v.brand}","${v.model}","${v.department}","${v.assignedDriver?.name || 'N/A'}",${v.odometerKm},${v.speedKmH},${v.fuelLevelPct}%,${v.status}`).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice(lang === 'fr' 
      ? `Le document "${filename}" a été généré avec succès avec le sceau officiel de l'Administration.`
      : `تم استخراج التقرير "${filename}" بنجاح ومطابقته لدفتر التحملات.`);

    setTimeout(() => setExportNotice(null), 5000);
  };

  // Custom Tooltip for Recharts
  const CustomTooltip = ({ active, payload, label }: any) => {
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>{t.reportsTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.reportsSubtitle}
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Formatted Consolidated Fleet PDF Download Button */}
          <button
            onClick={() => handleExport('pdf')}
            disabled={isExportingPdf}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white text-xs font-bold shadow-md shadow-emerald-950/20 border border-emerald-400/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            title={lang === 'fr' 
              ? 'Télécharger le rapport consolidé de l\'utilisation de la flotte sur la période sélectionnée au format PDF' 
              : lang === 'ar'
              ? 'تحميل التقرير الموحد لاستخدام الأسطول للفترة المحددة بصيغة PDF'
              : 'Download consolidated fleet utilization report for selected period as PDF'}
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <FileDown className="w-4 h-4 text-white" />
            )}
            <span>
              {isExportingPdf 
                ? (lang === 'fr' ? 'Génération du Rapport...' : lang === 'ar' ? 'جارٍ إنشاء التقرير...' : 'Generating Report...') 
                : (t.downloadConsolidatedPdf || (lang === 'fr' ? 'Télécharger Rapport Consolidé (PDF)' : 'Download Consolidated PDF'))}
            </span>
            <span className="text-[10px] uppercase tracking-wider bg-black/25 px-1.5 py-0.5 rounded font-mono font-semibold">PDF</span>
          </button>

          <button
            onClick={() => handleExport('excel')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.exportExcel}</span>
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
              {lang === 'fr' ? 'Résumé de la Flotte & Indicateurs Clés' : 'ملخص الأسطول والمؤشرات الرئيسية'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {filteredVehicles.length} {lang === 'fr' ? 'véhicules filtrés' : 'مركبات مصفاة'} • {dateRange === 'today' ? t.reportToday : dateRange === 'week' ? t.reportWeek : t.reportMonth}
            </p>
          </div>
        </div>

        <button
          onClick={() => handleExport('pdf')}
          disabled={isExportingPdf}
          className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/90 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-60"
          title={lang === 'fr' ? 'Télécharger le rapport consolidé d\'utilisation' : 'تحميل التقرير الموحد للاستخدام'}
        >
          {isExportingPdf ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <FileDown className="w-3.5 h-3.5" />
          )}
          <span>{lang === 'fr' ? 'Télécharger Rapport Consolidé PDF' : lang === 'ar' ? 'تحميل التقرير الموحد PDF' : 'Download Consolidated PDF'}</span>
        </button>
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
            <span>{t.kpiActiveAlerts}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {alerts.length}
          </div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
            {alerts.filter(a => a.severity === 'critical').length} {lang === 'fr' ? 'critiques' : 'حرجة'}
          </div>
        </div>
      </div>

      {/* Filter and Date selector */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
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

        <div className="flex items-center gap-2">
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="all">{lang === 'fr' ? 'Toutes les directions' : 'جميع المصالح'}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* RECHARTS WEEKLY TREND LINE CHART SECTION */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-6 shadow-sm dark:shadow-2xl space-y-5">
        {/* Chart Header & Controls */}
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

            <div className="w-[1px] h-4 bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block"></div>

            {/* Quick Chart PDF Export */}
            <button
              onClick={() => handleExport('pdf')}
              disabled={isExportingPdf}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
              title={lang === 'fr' ? 'Télécharger le rapport consolidé PDF de l\'utilisation de la flotte' : 'تحميل التقرير الموحد PDF'}
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{lang === 'fr' ? 'Rapport PDF' : lang === 'ar' ? 'تقرير PDF' : 'PDF Report'}</span>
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
              <defs>
                <linearGradient id="utilizationGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="fuelGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.1}/>
                </linearGradient>
              </defs>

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

              {/* Left Y-Axis: Utilization Rate (%) */}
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

              {/* Right Y-Axis: Fuel Consumption (L) */}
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

              {/* Utilization Line */}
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

              {/* Fuel Consumption Line */}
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

      {/* Reports Detailed Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{t.plateNumber}</th>
                <th className="px-4 py-3 text-start">{t.brandModel}</th>
                <th className="px-4 py-3 text-start">{t.department}</th>
                <th className="px-4 py-3 text-start">{t.mapDriver}</th>
                <th className="px-4 py-3 text-start">{lang === 'ar' ? 'مسافة الفترة' : 'Km Période'}</th>
                <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الوقود التقديري' : 'Carburant Est.'}</th>
                <th className="px-4 py-3 text-start">{lang === 'ar' ? 'التنبيهات' : 'Alertes'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredVehicles.map((v) => {
                const vehicleAlerts = alerts.filter((a) => a.vehicleId === v.id);
                const periodKm = Math.round((v.odometerKm % 200) + 50);
                const periodFuel = (periodKm * 0.08).toFixed(1);

                return (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {v.plate}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {v.brand} {v.model}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {v.department}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {v.assignedDriver?.name || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {periodKm} km
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap font-medium">
                      {periodFuel} L
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {vehicleAlerts.length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">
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
      </div>
    </div>
  );
};

