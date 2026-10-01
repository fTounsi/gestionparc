import React, { useState, useMemo } from 'react';
import {
  Fuel,
  Gauge,
  TrendingDown,
  TrendingUp,
  Zap,
  Car,
  Truck,
  AlertCircle,
  CheckCircle2,
  Sliders,
  DollarSign,
  Wind,
  Leaf,
  ArrowRight,
  Search,
  Info,
  Activity,
  Flame,
  Filter,
  Navigation
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Line,
  ComposedChart,
  Area
} from 'recharts';
import { Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface FuelConsumptionBreakdownProps {
  vehicles: Vehicle[];
  lang: Language;
  period?: 'today' | 'week' | 'month';
  onSelectVehicleOnMap?: (vehicleId: string) => void;
}

export interface SpeedProfileBand {
  rangeLabel: string;
  rangeLabelAr: string;
  description: string;
  descriptionAr: string;
  minSpeed: number;
  maxSpeed: number;
  avgEfficiencyL100km: number;
  efficiencyFactor: number;
  distanceSharePct: number;
  totalLitersBurned: number;
  zoneType: 'congested' | 'urban' | 'eco_optimal' | 'highway_drag';
}

export const FuelConsumptionBreakdown: React.FC<FuelConsumptionBreakdownProps> = ({
  vehicles,
  lang,
  period = 'today',
  onSelectVehicleOnMap
}) => {
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<'all' | 'truck' | 'van' | 'car'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'efficiency' | 'fuel' | 'distance' | 'speed'>('efficiency');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [simulatedMaxSpeed, setSimulatedMaxSpeed] = useState<number>(85); // Speed cap simulation
  const [activeSpeedBandTab, setActiveSpeedBandTab] = useState<string>('eco_optimal');

  const fuelPricePerLiter = 13.85; // MAD / Litre (Gasoil 10ppm)

  // 1. Telematics calculation model for vehicle efficiency based on speed & usage profiles
  const calculateVehicleEfficiency = (v: Vehicle) => {
    // Base vehicle consumption according to vehicle category
    let baseL100km = 7.8;
    if (v.type === 'truck') baseL100km = 29.5;
    else if (v.type === 'van') baseL100km = 9.2;
    else if (v.type === 'pickup') baseL100km = 8.4;
    else if (v.type === 'suv') baseL100km = 6.9;
    else if (v.type === 'sedan') baseL100km = 5.8;

    // Current or average operational speed profile
    const currentSpeed = v.speedKmH || 0;
    const distanceKm = v.todayDistanceKm || (v.odometerKm % 300 + 45);

    // Speed profile curve factor (U-shaped physics curve: high in city, lowest in 60-80 km/h, climbs at >90 km/h)
    let speedFactor = 1.0;
    let speedProfileCategory = 'Mixte';
    let speedProfileCategoryAr = 'مختلط';

    if (currentSpeed < 30) {
      // Urban congestion / Stop & Go
      speedFactor = 1.32;
      speedProfileCategory = 'Urbain / Ralenti (< 30 km/h)';
      speedProfileCategoryAr = 'حضري / تباطؤ (< 30 كم/س)';
    } else if (currentSpeed >= 30 && currentSpeed < 60) {
      // Suburban / Arterial
      speedFactor = 1.04;
      speedProfileCategory = 'Péri-urbain (30 - 60 km/h)';
      speedProfileCategoryAr = 'شبه حضري (30 - 60 كم/س)';
    } else if (currentSpeed >= 60 && currentSpeed <= 85) {
      // Eco Sweet Spot (Optimal thermal & aerodynamic efficiency)
      speedFactor = 0.88;
      speedProfileCategory = 'Régime Éco Optimal (60 - 85 km/h)';
      speedProfileCategoryAr = 'المعدل الاقتصادي المثالي (60 - 85 كم/س)';
    } else {
      // Highway drag / Overspeed
      const overspeedPenalty = (currentSpeed - 85) * 0.015;
      speedFactor = 1.15 + overspeedPenalty;
      speedProfileCategory = 'Voie Rapide (> 85 km/h)';
      speedProfileCategoryAr = 'طريق سريع (> 85 كم/س)';
    }

    // Engine idling impact factor
    let idlePenaltyL100km = 0;
    if (v.status === 'idle' || (v.ignition && v.speedKmH === 0)) {
      idlePenaltyL100km = 1.6; // Engine burning ~1.5L/h while standing
    }

    // Eco-Driving modifier
    const ecoScore = v.ecoScore ?? 88;
    const ecoModifier = (100 - ecoScore) * 0.003; // e.g. ecoScore 80 adds +6%

    // Final calculated efficiency
    const calculatedL100km = Math.round((baseL100km * speedFactor * (1 + ecoModifier) + idlePenaltyL100km) * 10) / 10;
    const calculatedLiters = Math.round(((distanceKm * calculatedL100km) / 100) * 10) / 10;
    const costMad = Math.round(calculatedLiters * fuelPricePerLiter);

    // Eco Rating grade
    let grade = 'B';
    let gradeColor = 'text-blue-500 bg-blue-500/10 border-blue-500/20';
    if (v.type === 'truck') {
      if (calculatedL100km <= 27) { grade = 'A+'; gradeColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20'; }
      else if (calculatedL100km <= 30) { grade = 'A'; gradeColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20'; }
      else if (calculatedL100km <= 33) { grade = 'B'; gradeColor = 'text-blue-500 bg-blue-500/10 border-blue-500/20'; }
      else { grade = 'C'; gradeColor = 'text-amber-500 bg-amber-500/10 border-amber-500/20'; }
    } else {
      if (calculatedL100km <= 6.2) { grade = 'A+'; gradeColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20'; }
      else if (calculatedL100km <= 7.8) { grade = 'A'; gradeColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20'; }
      else if (calculatedL100km <= 9.5) { grade = 'B'; gradeColor = 'text-blue-500 bg-blue-500/10 border-blue-500/20'; }
      else { grade = 'C'; gradeColor = 'text-amber-500 bg-amber-500/10 border-amber-500/20'; }
    }

    return {
      ...v,
      distanceKm,
      calculatedL100km,
      calculatedLiters,
      costMad,
      speedProfileCategory,
      speedProfileCategoryAr,
      speedFactor,
      grade,
      gradeColor,
      idlePenaltyL100km,
      baseL100km
    };
  };

  // 2. Computed list of vehicles with efficiency breakdown
  const computedVehicles = useMemo(() => {
    return vehicles.map(calculateVehicleEfficiency);
  }, [vehicles]);

  // Filtered & sorted vehicle efficiency data
  const filteredVehicles = useMemo(() => {
    return computedVehicles
      .filter((v) => {
        // Vehicle type filter
        if (vehicleTypeFilter === 'truck' && v.type !== 'truck') return false;
        if (vehicleTypeFilter === 'van' && v.type !== 'van' && v.type !== 'pickup') return false;
        if (vehicleTypeFilter === 'car' && v.type !== 'sedan' && v.type !== 'suv') return false;

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            v.plate.toLowerCase().includes(q) ||
            v.plateCode.toLowerCase().includes(q) ||
            v.brand.toLowerCase().includes(q) ||
            v.model.toLowerCase().includes(q) ||
            v.department.toLowerCase().includes(q) ||
            (v.assignedDriver?.name.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const order = sortOrder === 'asc' ? 1 : -1;
        if (sortBy === 'efficiency') return (a.calculatedL100km - b.calculatedL100km) * order;
        if (sortBy === 'fuel') return (a.calculatedLiters - b.calculatedLiters) * order;
        if (sortBy === 'distance') return (a.distanceKm - b.distanceKm) * order;
        if (sortBy === 'speed') return (a.speedKmH - b.speedKmH) * order;
        return 0;
      });
  }, [computedVehicles, vehicleTypeFilter, searchQuery, sortBy, sortOrder]);

  // 3. Aggregate fleet KPIs
  const totalFleetKm = useMemo(() => computedVehicles.reduce((sum, v) => sum + v.distanceKm, 0), [computedVehicles]);
  const totalFleetLiters = useMemo(() => computedVehicles.reduce((sum, v) => sum + v.calculatedLiters, 0), [computedVehicles]);
  const totalFleetCostMad = useMemo(() => Math.round(totalFleetLiters * fuelPricePerLiter), [totalFleetLiters]);

  // Weighted fleet average fuel efficiency (L/100km)
  const weightedFleetEfficiency = totalFleetKm > 0 ? (totalFleetLiters / totalFleetKm) * 100 : 7.8;
  const weightedFleetEfficiencyRounded = Math.round(weightedFleetEfficiency * 10) / 10;

  // 4. Speed Profiles Breakdown Data for Chart & Distribution Analysis
  const speedProfileBands: SpeedProfileBand[] = useMemo(() => {
    return [
      {
        rangeLabel: '0 - 30 km/h',
        rangeLabelAr: '0 - 30 كم/س',
        description: 'Urbain Dense, Manœuvres & Ralenti Moteur',
        descriptionAr: 'حركة مدنية بطيئة وازدحام وتوقف بالمحرك',
        minSpeed: 0,
        maxSpeed: 30,
        avgEfficiencyL100km: 11.8,
        efficiencyFactor: 1.35,
        distanceSharePct: 22,
        totalLitersBurned: Math.round(totalFleetLiters * 0.31),
        zoneType: 'urban'
      },
      {
        rangeLabel: '30 - 60 km/h',
        rangeLabelAr: '30 - 60 كم/س',
        description: 'Péri-urbain, Traversées & Rocades Urbaines',
        descriptionAr: 'شبه حضري وطرق دائرية داخل المدن',
        minSpeed: 30,
        maxSpeed: 60,
        avgEfficiencyL100km: 8.6,
        efficiencyFactor: 1.05,
        distanceSharePct: 34,
        totalLitersBurned: Math.round(totalFleetLiters * 0.32),
        zoneType: 'congested'
      },
      {
        rangeLabel: '60 - 85 km/h',
        rangeLabelAr: '60 - 85 كم/س',
        description: 'Zone Optimale Éco-Vitesse (Régime 5e/6e Économique)',
        descriptionAr: 'النطاق الاقتصادي المثالي (أقل استهلاك للطاقة)',
        minSpeed: 60,
        maxSpeed: 85,
        avgEfficiencyL100km: 6.7,
        efficiencyFactor: 0.88,
        distanceSharePct: 31,
        totalLitersBurned: Math.round(totalFleetLiters * 0.24),
        zoneType: 'eco_optimal'
      },
      {
        rangeLabel: '> 85 km/h',
        rangeLabelAr: '> 85 كم/س',
        description: 'Autoroute & Trajets Longue Distance (Traînée Aérodynamique)',
        descriptionAr: 'طرق سيارة ومقاومة الهواء العالية',
        minSpeed: 85,
        maxSpeed: 120,
        avgEfficiencyL100km: 9.9,
        efficiencyFactor: 1.22,
        distanceSharePct: 13,
        totalLitersBurned: Math.round(totalFleetLiters * 0.13),
        zoneType: 'highway_drag'
      }
    ];
  }, [totalFleetLiters]);

  // Chart data: Efficiency vs Speed Curve
  const speedCurveChartData = useMemo(() => {
    return [
      { speedBand: '10-20', label: '15 km/h', l100km: 12.6, ecoSweetSpot: false, zone: 'Urbain' },
      { speedBand: '20-40', label: '30 km/h', l100km: 9.8, ecoSweetSpot: false, zone: 'Péri-urbain' },
      { speedBand: '40-60', label: '50 km/h', l100km: 8.1, ecoSweetSpot: false, zone: 'Fluide' },
      { speedBand: '60-80', label: '70 km/h (Éco)', l100km: 6.4, ecoSweetSpot: true, zone: 'Zone Optimale' },
      { speedBand: '80-100', label: '90 km/h', l100km: 8.3, ecoSweetSpot: false, zone: 'Autoroute' },
      { speedBand: '>100', label: '110 km/h', l100km: 10.9, ecoSweetSpot: false, zone: 'Surrégime' }
    ];
  }, []);

  // 5. Interactive Simulator Calculation: Capping Highway Speed
  const simulatedSavings = useMemo(() => {
    // If fleet limits maximum speed to simulatedMaxSpeed (e.g. 85 km/h instead of 110 km/h)
    const reductionFactor = Math.max(0, (105 - simulatedMaxSpeed) * 0.007);
    const savedLiters = Math.round(totalFleetLiters * reductionFactor);
    const savedMad = Math.round(savedLiters * fuelPricePerLiter);
    const savedCo2Kg = Math.round(savedLiters * 2.68); // 2.68 kg CO2 / L diesel
    const newEfficiency = Math.max(6.5, Math.round((weightedFleetEfficiency - (reductionFactor * 3.5)) * 10) / 10);

    return {
      savedLiters,
      savedMad,
      savedCo2Kg,
      newEfficiency,
      pctReduction: Math.round(reductionFactor * 100 * 10) / 10
    };
  }, [simulatedMaxSpeed, totalFleetLiters, weightedFleetEfficiency]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 lg:p-6 shadow-xs dark:shadow-2xl space-y-6">
      {/* Top Header & Overview Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 dark:text-amber-400">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base lg:text-lg font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>
                  {lang === 'ar'
                    ? 'تحليل استهلاك الوقود وكفاءة المحركات (L/100km)'
                    : 'Analyse Détaillée de la Consommation & Efficacité Énergétique (L/100km)'}
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Modèle Télématique CAN-Bus
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'حساب كفاءة الوقود الفورية والمرجعية (لتر/100 كم) بالاعتماد على سرعات المركبات، زمن التباطؤ، وأنماط القيادة.'
                  : 'Calcul dynamique de la consommation (L/100km) corrélant vitesse moyenne, régimes de conduite et temps de ralenti moteur.'}
              </p>
            </div>
          </div>
        </div>

        {/* Global Key Stats Capsules */}
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <div className="px-3.5 py-1.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-2">
            <Gauge className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono font-semibold">
                {lang === 'ar' ? 'معدل الأسطول' : 'Moyenne Flotte'}
              </div>
              <div className="text-sm font-black text-amber-600 dark:text-amber-400 font-mono">
                {weightedFleetEfficiencyRounded} <span className="text-[10px] font-normal">L/100km</span>
              </div>
            </div>
          </div>

          <div className="px-3.5 py-1.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono font-semibold">
                {lang === 'ar' ? 'التكلفة الإجمالية' : 'Budget Carburant'}
              </div>
              <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
                {totalFleetCostMad.toLocaleString()} <span className="text-[10px] font-normal">MAD</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Speed Profiles Breakdown Grid (4 operational speed bands) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span>
              {lang === 'ar'
                ? 'توزيع الاستهلاك حسب نطاقات السرعة التشغيلية'
                : 'Profils de Vitesse & Corrélation Énergétique (4 Plages)'}
            </span>
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            {lang === 'ar' ? 'Zone Éco optimale = 60 à 85 km/h' : 'Zone optimale éco = 60 à 85 km/h'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {speedProfileBands.map((band) => {
            const isEco = band.zoneType === 'eco_optimal';
            const isHighDrag = band.zoneType === 'highway_drag';
            const isUrban = band.zoneType === 'urban';

            return (
              <div
                key={band.rangeLabel}
                className={`p-4 rounded-2xl border transition-all ${
                  isEco
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 shadow-sm ring-1 ring-emerald-500/20'
                    : isHighDrag
                    ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                    : isUrban
                    ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
                    : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-lg border ${
                      isEco
                        ? 'bg-emerald-500 text-white border-emerald-400'
                        : isHighDrag
                        ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/30 font-bold'
                        : isUrban
                        ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 font-bold'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'ar' ? band.rangeLabelAr : band.rangeLabel}
                  </span>

                  {isEco && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                      <Leaf className="w-3 h-3" />
                      ÉCO OPTIMAL
                    </span>
                  )}
                  {isHighDrag && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1 font-mono">
                      <Wind className="w-3 h-3" />
                      +22% Traînée
                    </span>
                  )}
                  {isUrban && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1 font-mono">
                      <Flame className="w-3 h-3" />
                      Ralenti
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xl font-black font-mono text-slate-900 dark:text-white">
                      {band.avgEfficiencyL100km}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">L/100km</span>
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                      {band.distanceSharePct}% {lang === 'ar' ? 'من المسافة' : 'du trajet'}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {lang === 'ar' ? band.descriptionAr : band.description}
                  </p>
                </div>

                {/* Progress bar showing distance distribution */}
                <div className="mt-3 space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${band.distanceSharePct}%` }}
                      className={`h-full rounded-full ${
                        isEco
                          ? 'bg-emerald-500'
                          : isHighDrag
                          ? 'bg-rose-500'
                          : isUrban
                          ? 'bg-amber-500'
                          : 'bg-blue-500'
                      }`}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Vol. consommé :</span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {band.totalLitersBurned.toLocaleString()} L
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Middle Section: Physics Efficiency Curve & Live Eco-Speed Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column (2 spans): Recharts Composed Chart showing L/100km vs Speed Bands */}
        <div className="lg:col-span-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-emerald-500" />
                <span>
                  {lang === 'ar'
                    ? 'منحنى الكفاءة الديناميكي: الاستهلاك حسب السرعة (L/100km)'
                    : 'Courbe de Consommation Réelle selon la Vitesse Moyenne'}
                </span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'تأثير مقاومة الهواء والتباطؤ الحضري على استهلاك المحركات (أدنى استهلاك بين 60 و80 كم/س).'
                  : 'Mise en évidence du point d\'inflexion à 60-80 km/h (rendement thermodynamique optimal).'}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Zone Éco-Vitesse
              </span>
            </div>
          </div>

          {/* Chart Display */}
          <div className="w-full h-64 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={speedCurveChartData} margin={{ top: 10, right: 15, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="consumptionGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.15} vertical={false} />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} unit=" L" domain={[4, 15]} />
                <Tooltip
                  formatter={(val: any) => [`${val} L/100km`, 'Consommation']}
                  labelFormatter={(lbl: any) => `Plage : ${lbl}`}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    color: '#f8fafc',
                    fontSize: '12px'
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="l100km"
                  fill="url(#consumptionGradient)"
                  stroke="#10b981"
                  strokeWidth={2}
                />
                <Bar dataKey="l100km" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {speedCurveChartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.ecoSweetSpot ? '#10b981' : entry.l100km > 10 ? '#f43f5e' : '#f59e0b'}
                      opacity={0.85}
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="l100km"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/80 font-mono">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>Surconsommation urbaine &gt;10 L</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span className="font-bold text-emerald-600 dark:text-emerald-400">Optimum Éco : 6.4 L/100km</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>Traînée autoroutière &gt;90 km/h</span>
            </span>
          </div>
        </div>

        {/* Right Column: Speed Cap & Fuel Savings Simulator */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase font-mono">
                  {lang === 'ar' ? 'محاكي تقنين السرعة القصوى' : 'Simulateur Éco-Vitesse'}
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {lang === 'ar' ? 'تقدير الوفر المالي عند تحديد سرعة الأسطول' : 'Impact du bridage de la vitesse de croisière'}
                </p>
              </div>
            </div>

            {/* Slider Control */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-600 dark:text-slate-400">Vitesse max régulée :</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-black text-sm px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                  {simulatedMaxSpeed} km/h
                </span>
              </div>

              <input
                type="range"
                min={75}
                max={110}
                step={5}
                value={simulatedMaxSpeed}
                onChange={(e) => setSimulatedMaxSpeed(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />

              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>75 km/h (Strict)</span>
                <span>85 km/h (Conseillé)</span>
                <span>110 km/h (Libre)</span>
              </div>
            </div>

            {/* Live Projected Savings Output */}
            <div className="mt-5 space-y-2.5">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono block">
                  Économie Mensuelle Estimée :
                </span>
                <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  {(simulatedSavings.savedMad * 24).toLocaleString()} MAD{' '}
                  <span className="text-xs font-normal text-slate-500">/ mois</span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  ~{(simulatedSavings.savedLiters * 24).toLocaleString()} Litres de gasoil préservés
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Gain Efficacité :</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold block mt-0.5">
                    -{simulatedSavings.pctReduction}% L/100km
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Réduction CO2 :</span>
                  <span className="text-blue-500 dark:text-blue-400 font-bold block mt-0.5">
                    -{simulatedSavings.savedCo2Kg * 24} kg/mois
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono bg-emerald-500/5 border border-emerald-500/20 p-2.5 rounded-xl">
            💡 {lang === 'ar' ? 'الحد الأقصى 85 كم/س يقلل مقاومة الهواء بنسبة 28%' : 'Le bridage à 85 km/h réduit la résistance aérodynamique de 28% sur autoroute.'}
          </div>
        </div>
      </div>

      {/* Bottom Section: Vehicle Fuel Efficiency Table & Speed Profile Dispatch */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Car className="w-4 h-4 text-emerald-500" />
              <span>
                {lang === 'ar'
                  ? 'جدول تفصيلي لكفاءة مركبات الأسطول واستشعار CAN-Bus'
                  : 'Relevé Détaillé par Véhicule : Consommation (L/100km) & Profils de Vitesse'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'مراقبة فورية للسرعة، الكفاءة المحسوبة، والتكلفة بالدرهم لكل وحدة بالأسطول.'
                : 'Consommation calculée en continu corrélée à la distance parcourue et à la vitesse instantanée.'}
            </p>
          </div>

          {/* Filter and Search Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Vehicle Type Switcher */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setVehicleTypeFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  vehicleTypeFilter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'الكل' : 'Tous'} ({computedVehicles.length})
              </button>
              <button
                onClick={() => setVehicleTypeFilter('truck')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  vehicleTypeFilter === 'truck'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'شاحنات' : 'Poids Lourds'}
              </button>
              <button
                onClick={() => setVehicleTypeFilter('van')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  vehicleTypeFilter === 'van'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'نفعية' : 'Utilitaires (VUL)'}
              </button>
              <button
                onClick={() => setVehicleTypeFilter('car')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  vehicleTypeFilter === 'car'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'خفيفة' : 'Légers (Voitures)'}
              </button>
            </div>

            {/* Quick Search */}
            <div className="relative w-44 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'بحث برقم اللوحة...' : 'Filtrer plaque, chauffeur...'}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl ps-8 pe-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Vehicles Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-600 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800 font-mono">
              <tr>
                <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'المركبة' : 'Véhicule & Plaque'}</th>
                <th className="px-3.5 py-2.5 text-start">{lang === 'ar' ? 'المصلحة' : 'Direction'}</th>
                <th
                  onClick={() => {
                    setSortBy('speed');
                    setSortOrder(sortBy === 'speed' && sortOrder === 'desc' ? 'asc' : 'desc');
                  }}
                  className="px-3.5 py-2.5 text-start cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  {lang === 'ar' ? 'السرعة والنمط' : 'Vitesse & Profil'} ⇅
                </th>
                <th
                  onClick={() => {
                    setSortBy('distance');
                    setSortOrder(sortBy === 'distance' && sortOrder === 'desc' ? 'asc' : 'desc');
                  }}
                  className="px-3.5 py-2.5 text-start cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  {lang === 'ar' ? 'مسافة اليوم' : 'Distance J.'} ⇅
                </th>
                <th
                  onClick={() => {
                    setSortBy('efficiency');
                    setSortOrder(sortBy === 'efficiency' && sortOrder === 'asc' ? 'desc' : 'asc');
                  }}
                  className="px-3.5 py-2.5 text-start cursor-pointer text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
                >
                  {lang === 'ar' ? 'الكفاءة المحسوبة (L/100km)' : 'Efficacité (L/100km)'} ⇅
                </th>
                <th
                  onClick={() => {
                    setSortBy('fuel');
                    setSortOrder(sortBy === 'fuel' && sortOrder === 'desc' ? 'asc' : 'desc');
                  }}
                  className="px-3.5 py-2.5 text-start cursor-pointer hover:text-slate-900 dark:hover:text-white"
                >
                  {lang === 'ar' ? 'الحجم والتكلفة' : 'Carburant & Coût'} ⇅
                </th>
                <th className="px-3.5 py-2.5 text-center">{lang === 'ar' ? 'التقييم' : 'Note Éco'}</th>
                <th className="px-3.5 py-2.5 text-end">{lang === 'ar' ? 'إجراء' : 'Carte'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredVehicles.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  {/* Vehicle & Plate */}
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                        {v.plate}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {v.brand} {v.model}
                      </span>
                    </div>
                  </td>

                  {/* Department */}
                  <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px]">
                    {v.department}
                  </td>

                  {/* Speed & Speed Profile Category */}
                  <td className="px-3.5 py-2.5 whitespace-nowrap font-mono">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-900 dark:text-white text-xs">
                        {v.speedKmH} km/h
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {lang === 'ar' ? v.speedProfileCategoryAr : v.speedProfileCategory}
                      </span>
                    </div>
                  </td>

                  {/* Distance */}
                  <td className="px-3.5 py-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {v.distanceKm} km
                  </td>

                  {/* Calculated Fuel Efficiency (L/100km) */}
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                        {v.calculatedL100km}{' '}
                        <span className="text-[10px] font-normal text-slate-400">L/100km</span>
                      </span>

                      {/* Pill showing comparison with base benchmark */}
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                          v.calculatedL100km <= v.baseL100km
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {v.calculatedL100km <= v.baseL100km ? 'Éco' : '+Surconso'}
                      </span>
                    </div>
                  </td>

                  {/* Fuel Volume & Cost */}
                  <td className="px-3.5 py-2.5 whitespace-nowrap font-mono">
                    <div className="flex flex-col">
                      <span className="font-bold text-amber-500 dark:text-amber-400 text-xs">
                        {v.calculatedLiters} L
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {v.costMad.toLocaleString()} MAD
                      </span>
                    </div>
                  </td>

                  {/* Eco-Driving Grade */}
                  <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-mono font-black ${v.gradeColor}`}
                    >
                      {v.grade}
                    </span>
                  </td>

                  {/* Action: View on map */}
                  <td className="px-3.5 py-2.5 text-end whitespace-nowrap">
                    {onSelectVehicleOnMap && (
                      <button
                        onClick={() => onSelectVehicleOnMap(v.id)}
                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer"
                        title={lang === 'ar' ? 'عرض على الخريطة' : 'Voir sur la carte'}
                      >
                        <Navigation className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
