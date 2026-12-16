import React, { useMemo, useState } from 'react';
import {
  Trophy,
  Award,
  Leaf,
  Fuel,
  ShieldCheck,
  AlertTriangle,
  Car,
  CheckCircle2,
  ChevronRight,
  History,
  Star,
  Route,
} from 'lucide-react';
import {
  Driver,
  Vehicle,
  AlertNotification,
  DriverAward,
  ActiveSidebarTab,
} from '../../types/fleet';
import { Language } from '../../i18n/translations';
import {
  computeDriverLeaderboard,
  createDriverAwardFromEntry,
  getCurrentMonthKeyAndLabel,
  getDefaultDivisionForDepartment,
  DriverLeaderboardEntry,
} from '../../utils/fleetOrganization';

interface PerformanceLeaderboardProps {
  drivers: Driver[];
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  driverAwards: DriverAward[];
  currentUserName: string;
  lang: Language;
  onAwardDriverOfMonth: (award: DriverAward) => void;
  onNavigateTab: (tab: ActiveSidebarTab) => void;
}

export const PerformanceLeaderboard: React.FC<PerformanceLeaderboardProps> = ({
  drivers,
  vehicles,
  alerts,
  driverAwards,
  currentUserName,
  lang,
  onAwardDriverOfMonth,
  onNavigateTab,
}) => {
  const [showAllRows, setShowAllRows] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const { monthKey, monthLabel } = useMemo(
    () => getCurrentMonthKeyAndLabel(lang),
    [lang]
  );

  const leaderboard = useMemo(
    () => computeDriverLeaderboard(drivers, vehicles, alerts),
    [drivers, vehicles, alerts]
  );

  const currentMonthAward = useMemo(
    () => driverAwards.find((a) => a.monthKey === monthKey) || null,
    [driverAwards, monthKey]
  );

  // Top eligible driver (0 alert violations + 0 speeding incidents) or highest overall
  const spotlightEntry: DriverLeaderboardEntry | undefined = useMemo(() => {
    if (leaderboard.length === 0) return undefined;
    return leaderboard.find((e) => e.eligibleForAward) || leaderboard[0];
  }, [leaderboard]);

  const awardedEntryForCurrentMonth = useMemo(() => {
    if (!currentMonthAward) return undefined;
    return leaderboard.find((e) => e.driver.id === currentMonthAward.driverId);
  }, [leaderboard, currentMonthAward]);

  const displayedSpotlight = awardedEntryForCurrentMonth || spotlightEntry;
  const isAlreadyAwardedToDisplayed =
    !!currentMonthAward &&
    !!displayedSpotlight &&
    currentMonthAward.driverId === displayedSpotlight.driver.id;

  const visibleRows = showAllRows ? leaderboard : leaderboard.slice(0, 6);

  const handleConfirmAward = (entry: DriverLeaderboardEntry) => {
    const newAward = createDriverAwardFromEntry(entry, currentUserName, lang);
    onAwardDriverOfMonth(newAward);
  };

  if (drivers.length === 0) return null;

  return (
    <section
      aria-label="Performance Leaderboard"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 lg:p-6 shadow-xs space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {lang === 'ar'
                  ? 'لوحة شرف الأداء · سائق الشهر'
                  : lang === 'en'
                  ? 'Performance Leaderboard · Driver of the Month'
                  : 'Performance Leaderboard · Chauffeur du Mois'}
              </h2>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {monthLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'تصنيف تلقائي حسب أعلى مؤشر إيكو (45%)، أقل استهلاك وقود مقارنة بالفئة (30%)، وصفر مخالفات تنبيهية (25%).'
                : lang === 'en'
                ? 'Auto-ranked by highest Eco-Score (45%), lowest fuel consumption vs. class benchmark (30%), and zero alert violations (25%).'
                : 'Classement automatique selon Éco-Score (45%), sobriété carburant vs catégorie (30%) et zéro alerte/infraction (25%).'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {driverAwards.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {lang === 'ar'
                  ? `سجل الفائزين (${driverAwards.length})`
                  : lang === 'en'
                  ? `Award History (${driverAwards.length})`
                  : `Historique Lauréats (${driverAwards.length})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('drivers')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>
              {lang === 'ar'
                ? 'إدارة السائقين'
                : lang === 'en'
                ? 'Manage Drivers'
                : 'Gérer les Chauffeurs'}
            </span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Spotlight Card: Chauffeur du mois Winner / #1 Eligible Candidate */}
      {displayedSpotlight && (
        <div className="rounded-2xl border border-amber-300/70 dark:border-amber-500/35 bg-gradient-to-br from-amber-50/70 via-white to-emerald-50/50 dark:from-amber-950/20 dark:via-slate-900 dark:to-emerald-950/20 p-4 lg:p-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
            {/* Driver Identity & Badge */}
            <div className="flex items-start sm:items-center gap-4">
              <div className="relative shrink-0">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white font-black flex items-center justify-center text-lg shadow-sm">
                  {displayedSpotlight.driver.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-lg bg-slate-900 dark:bg-white text-amber-400 dark:text-amber-600 flex items-center justify-center border border-amber-400/50 shadow-xs">
                  <Award className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-400/40 text-[11px] font-bold uppercase tracking-wide">
                    <Trophy className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                    <span>
                      {isAlreadyAwardedToDisplayed
                        ? lang === 'ar'
                          ? `الفائز الرسمي · ${currentMonthAward?.monthLabel}`
                          : lang === 'en'
                          ? `Official Winner · ${currentMonthAward?.monthLabel}`
                          : `Lauréat Officiel · ${currentMonthAward?.monthLabel}`
                        : lang === 'ar'
                        ? 'المرشح الأول · سائق الشهر'
                        : lang === 'en'
                        ? 'Recommended · Driver of the Month'
                        : 'Candidat #1 · Chauffeur du Mois'}
                    </span>
                  </span>

                  {displayedSpotlight.zeroViolations ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                      <ShieldCheck className="w-3 h-3" />
                      <span>
                        {lang === 'ar' ? 'صفر مخالفات' : lang === 'en' ? 'Zero Violations' : '0 Violation'}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-[11px] font-semibold">
                      <AlertTriangle className="w-3 h-3" />
                      <span>
                        {displayedSpotlight.alertViolationsCount}{' '}
                        {lang === 'ar' ? 'تنبيه(ات)' : 'alerte(s)'}
                      </span>
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  {displayedSpotlight.driver.name}
                </h3>

                <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 dark:text-slate-400">
                  <span>{displayedSpotlight.driver.department}</span>
                  <span>·</span>
                  <span>
                    {displayedSpotlight.driver.division ||
                      getDefaultDivisionForDepartment(displayedSpotlight.driver.department)}
                  </span>
                  {displayedSpotlight.assignedVehicles.length > 0 && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700 dark:text-slate-200">
                        <Car className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        {displayedSpotlight.activeVehicle?.plateCode}
                        {displayedSpotlight.assignedVehicles.length > 1
                          ? ` (+${displayedSpotlight.assignedVehicles.length - 1})`
                          : ''}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* KPI Strip + Award Action */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
                <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">
                    {lang === 'ar' ? 'إيكو' : 'Éco-Score'}
                  </div>
                  <div className="text-base font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {displayedSpotlight.ecoScore}
                    <span className="text-[10px] font-normal text-slate-400">/100</span>
                  </div>
                </div>

                <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">
                    {lang === 'ar' ? 'الوقود' : 'Conso.'}
                  </div>
                  <div className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                    {displayedSpotlight.fuelEfficiencyL100km}
                    <span className="text-[10px] font-normal text-slate-400"> L</span>
                  </div>
                  <div
                    className={`text-[10px] font-mono tabular-nums ${
                      displayedSpotlight.fuelRelativeDeltaPct <= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {displayedSpotlight.fuelRelativeDeltaPct > 0 ? '+' : ''}
                    {displayedSpotlight.fuelRelativeDeltaPct}%
                  </div>
                </div>

                <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">
                    {lang === 'ar' ? 'المسافة' : 'Distance'}
                  </div>
                  <div className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                    {displayedSpotlight.driver.totalDistanceKm.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">km</div>
                </div>

                <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">
                    {lang === 'ar' ? 'الإجمالي' : 'Indice'}
                  </div>
                  <div className="text-base font-black font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {displayedSpotlight.compositeScore}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">/ 100</div>
                </div>
              </div>

              {/* Official Award Trigger / Confirmation */}
              <div className="shrink-0">
                {isAlreadyAwardedToDisplayed ? (
                  <div className="px-4 py-2.5 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {lang === 'ar'
                          ? 'تم تتويج سائق الشهر'
                          : lang === 'en'
                          ? 'Official Award Recorded'
                          : 'Distinction Décernée'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                      {currentMonthAward?.awardedAt} · {currentMonthAward?.awardedBy}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConfirmAward(displayedSpotlight)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm transition-colors cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>
                      {lang === 'ar'
                        ? 'منح لقب سائق الشهر'
                        : lang === 'en'
                        ? 'Award Driver of the Month'
                        : 'Décerner Chauffeur du Mois'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Award History Drawer */}
      {showHistory && driverAwards.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
            <span className="flex items-center gap-1.5">
              <History className="w-4 h-4 text-amber-500" />
              <span>
                {lang === 'ar'
                  ? 'أرشيف الفائزين بلقب سائق الشهر'
                  : lang === 'en'
                  ? 'Monthly Driver Award Archive'
                  : 'Palmarès Historique des Chauffeurs du Mois'}
              </span>
            </span>
            <span className="text-[11px] font-mono text-slate-400">{driverAwards.length}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {driverAwards.map((award) => (
              <div
                key={award.id}
                className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase">
                    {award.monthLabel}
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white truncate">
                    {award.driverName}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {award.department} · {award.division}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">
                    {award.compositeScore}/100
                  </div>
                  <div className="text-[10px] text-slate-400">{award.awardedAt}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ranking Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
          <thead className="bg-slate-50 dark:bg-slate-950/70 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الترتيب' : 'Rang'}</th>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'السائق والقسم' : 'Chauffeur & Division'}</th>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المركبات' : 'Véhicules'}</th>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'إيكو-سكور' : 'Éco-Score'}</th>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'الوقود / المسافة' : 'Conso. / Distance'}</th>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المخالفات' : 'Violations & Alertes'}</th>
              <th className="px-4 py-3 text-start">{lang === 'ar' ? 'المؤشر العام' : 'Score Global'}</th>
              <th className="px-4 py-3 text-end">{lang === 'ar' ? 'تتويج' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {visibleRows.map((entry) => {
              const isWinner = currentMonthAward?.driverId === entry.driver.id;
              return (
                <tr
                  key={entry.driver.id}
                  className={`transition-colors ${
                    isWinner
                      ? 'bg-amber-50/50 dark:bg-amber-950/15'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {/* Rank */}
                  <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-bold text-xs ${
                        entry.rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : entry.rank === 2
                          ? 'bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-white'
                          : entry.rank === 3
                          ? 'bg-amber-700/80 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      #{entry.rank}
                    </span>
                  </td>

                  {/* Driver & Organization */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {entry.driver.name}
                      </span>
                      {isWinner && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/40 text-[10px] font-bold">
                          <Trophy className="w-3 h-3" />
                          <span>{lang === 'ar' ? 'سائق الشهر' : 'Lauréat'}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {entry.driver.department} ·{' '}
                      {entry.driver.division ||
                        getDefaultDivisionForDepartment(entry.driver.department)}
                    </div>
                  </td>

                  {/* Assigned Vehicles */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    {entry.activeVehicle ? (
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                          <Star className="w-2.5 h-2.5 text-emerald-500 fill-emerald-500" />
                          {entry.activeVehicle.plateCode}
                        </span>
                        {entry.assignedVehicles.length > 1 && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                            +{entry.assignedVehicles.length - 1}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {lang === 'ar' ? 'احتياطي' : 'Réserve'}
                      </span>
                    )}
                  </td>

                  {/* Eco-Score */}
                  <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                    <div className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                      <Leaf className="w-3.5 h-3.5" />
                      <span>{entry.ecoScore}/100</span>
                    </div>
                  </td>

                  {/* Fuel vs Benchmark & Distance */}
                  <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <Fuel className="w-3.5 h-3.5 text-amber-500" />
                      <span className="font-bold text-slate-900 dark:text-white">
                        {entry.fuelEfficiencyL100km} L/100
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          entry.fuelRelativeDeltaPct <= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        ({entry.fuelRelativeDeltaPct > 0 ? '+' : ''}
                        {entry.fuelRelativeDeltaPct}%)
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Route className="w-3 h-3" />
                      <span>{entry.driver.totalDistanceKm.toLocaleString()} km</span>
                    </div>
                  </td>

                  {/* Alert Violations */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    {entry.zeroViolations ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 text-[11px] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? '0 مخالفات' : '0 violation'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25 text-[11px] font-semibold font-mono tabular-nums">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>
                          {entry.alertViolationsCount} alt. · {entry.driver.speedingIncidentsCount} excès
                        </span>
                      </span>
                    )}
                  </td>

                  {/* Composite Score */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            entry.eligibleForAward ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, entry.compositeScore)}%` }}
                        />
                      </div>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {entry.compositeScore}
                      </span>
                    </div>
                  </td>

                  {/* Award Action */}
                  <td className="px-4 py-3 whitespace-nowrap text-end">
                    {isWinner ? (
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'متوج' : 'Élu'}</span>
                      </span>
                    ) : entry.eligibleForAward ? (
                      <button
                        type="button"
                        onClick={() => handleConfirmAward(entry)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        {lang === 'ar' ? 'تتويج' : 'Décerner'}
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {lang === 'ar' ? 'غير مؤهل' : 'Non éligible'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {leaderboard.length > 6 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllRows((prev) => !prev)}
            className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
          >
            {showAllRows
              ? lang === 'ar'
                ? 'عرض أفضل 6 سائقين فقط'
                : 'Afficher le Top 6 uniquement'
              : lang === 'ar'
              ? `عرض جميع السائقين (${leaderboard.length})`
              : `Voir tout le classement (${leaderboard.length} chauffeurs)`}
          </button>
        </div>
      )}
    </section>
  );
};
