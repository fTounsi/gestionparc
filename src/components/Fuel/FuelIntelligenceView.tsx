import React, { useState } from 'react';
import { 
  Fuel, 
  AlertTriangle, 
  TrendingDown, 
  Plus, 
  DollarSign, 
  ShieldAlert, 
  Calendar, 
  Droplet, 
  CheckCircle2, 
  Search, 
  Activity, 
  Zap, 
  Clock, 
  Gauge, 
  Car,
  X,
  FileText,
  Building2
} from 'lucide-react';
import { Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface FuelRecord {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  driverName: string;
  stationName: string;
  litersAdded: number;
  unitPriceMad: number;
  totalCostMad: number;
  date: string;
  receiptNumber: string;
  fuelType: string;
}

interface SiphoningIncident {
  id: string;
  vehiclePlate: string;
  driverName: string;
  dropLiters: number;
  time: string;
  location: string;
  status: 'critical' | 'investigated' | 'flagged';
}

interface FuelIntelligenceViewProps {
  vehicles: Vehicle[];
  lang: Language;
  onSimulateTheftAlert: (vehiclePlate: string, dropLiters: number) => void;
}

export const FuelIntelligenceView: React.FC<FuelIntelligenceViewProps> = ({
  vehicles,
  lang,
  onSimulateTheftAlert
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddRefillModalOpen, setIsAddRefillModalOpen] = useState(false);
  const [simulatedTheftNotice, setSimulatedTheftNotice] = useState<string | null>(null);

  // Initial Fueling records persisted in localStorage
  const [refillHistory, setRefillHistory] = useState<FuelRecord[]>(() => {
    try {
      const saved = localStorage.getItem('flottemaestro_fuel_refills_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'ref-1',
        vehicleId: 'veh-1',
        vehiclePlate: '12345-A-1',
        driverName: 'Abdelilah Moussaoui',
        stationName: 'Afriquia - Zenata Autoroute',
        litersAdded: 180,
        unitPriceMad: 13.85,
        totalCostMad: 2493,
        date: '24/09/2026 07:45',
        receiptNumber: 'AFR-98412',
        fuelType: 'Gasoil 10ppm'
      },
      {
        id: 'ref-2',
        vehicleId: 'veh-2',
        vehiclePlate: '90123-A-1',
        driverName: 'Mohamed Lemrabet',
        stationName: 'TotalEnergies - Échangeur Mohammedia',
        litersAdded: 210,
        unitPriceMad: 13.90,
        totalCostMad: 2919,
        date: '23/09/2026 18:20',
        receiptNumber: 'TOT-22019',
        fuelType: 'Gasoil 10ppm'
      },
      {
        id: 'ref-3',
        vehicleId: 'veh-3',
        vehiclePlate: '88776-B-6',
        driverName: 'Yassine Belkacem',
        stationName: 'Shell - Zone Industrielle Bouskoura',
        litersAdded: 150,
        unitPriceMad: 13.82,
        totalCostMad: 2073,
        date: '23/09/2026 11:30',
        receiptNumber: 'SH-44918',
        fuelType: 'Gasoil 10ppm'
      },
      {
        id: 'ref-4',
        vehicleId: 'veh-4',
        vehiclePlate: '54321-A-1',
        driverName: 'Mustapha El Amrani',
        stationName: 'Winxo - Rocade Sud Casablanca',
        litersAdded: 95,
        unitPriceMad: 13.78,
        totalCostMad: 1309.1,
        date: '22/09/2026 09:10',
        receiptNumber: 'WNX-77821',
        fuelType: 'Gasoil 10ppm'
      },
    ];
  });

  // Siphoning incidents persisted in localStorage
  const [incidents, setIncidents] = useState<SiphoningIncident[]>(() => {
    try {
      const saved = localStorage.getItem('flottemaestro_fuel_incidents_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'inc-1',
        vehiclePlate: '88776-B-6',
        driverName: 'Yassine Belkacem',
        dropLiters: 48,
        time: 'Hier à 02:45',
        location: 'Stationnement non surveillé - Ain Harrouda',
        status: 'critical'
      }
    ];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('flottemaestro_fuel_refills_v1', JSON.stringify(refillHistory));
    } catch {}
  }, [refillHistory]);

  React.useEffect(() => {
    try {
      localStorage.setItem('flottemaestro_fuel_incidents_v1', JSON.stringify(incidents));
    } catch {}
  }, [incidents]);

  const handleResolveIncident = (id: string) => {
    setIncidents((prev) =>
      prev.map((inc) => (inc.id === id ? { ...inc, status: 'investigated' } : inc))
    );
  };

  const handleExportFuelCsv = () => {
    const headers = ['Bon', 'Matricule', 'Chauffeur', 'Station', 'Litres', 'Prix Unitaire (MAD)', 'Total (MAD)', 'Date'];
    const rows = refillHistory.map((r) => [
      r.receiptNumber,
      r.vehiclePlate,
      r.driverName,
      r.stationName,
      r.litersAdded,
      r.unitPriceMad,
      r.totalCostMad,
      r.date,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `flottemaestro_carburant_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // New Refill Form
  const [selectedVehId, setSelectedVehId] = useState(vehicles[0]?.id || '');
  const [refillLiters, setRefillLiters] = useState(120);
  const [refillPrice, setRefillPrice] = useState(13.85);
  const [refillStation, setRefillStation] = useState('Afriquia - Zenata');

  // Trigger Siphoning Simulation for Client Demo
  const handleTriggerSimulatedTheft = () => {
    const targetVeh = vehicles.find(v => v.fuelLevelPct > 40) || vehicles[0];
    const drop = 55;

    const newInc: SiphoningIncident = {
      id: `inc-${Date.now()}`,
      vehiclePlate: targetVeh.plate,
      driverName: targetVeh.assignedDriver?.name || 'Chauffeur Non Assigné',
      dropLiters: drop,
      time: "À l'instant",
      location: targetVeh.currentLocationName || 'Bouskoura Zone Industrielle',
      status: 'critical'
    };

    setIncidents(prev => [newInc, ...prev]);
    onSimulateTheftAlert(targetVeh.plate, drop);

    setSimulatedTheftNotice(
      lang === 'fr'
        ? `⚠️ Alerte de Siphonnage Déclenchée : Chute brutale de ${drop}L détectée sur ${targetVeh.plate} pendant le stationnement.`
        : lang === 'ar'
        ? `⚠️ تم إطلاق إنذار سحب وقود مشبوه: هبوط مفاجئ بـ ${drop} لتر على الشاحنة ${targetVeh.plate}.`
        : `⚠️ Fuel Siphoning Alert Triggered: Sudden drop of ${drop}L detected on ${targetVeh.plate}.`
    );

    setTimeout(() => setSimulatedTheftNotice(null), 8000);
  };

  const handleAddRefillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const veh = vehicles.find(v => v.id === selectedVehId) || vehicles[0];
    const totalMad = Math.round(refillLiters * refillPrice * 10) / 10;

    const newEntry: FuelRecord = {
      id: `ref-${Date.now()}`,
      vehicleId: veh.id,
      vehiclePlate: veh.plate,
      driverName: veh.assignedDriver?.name || 'Chauffeur',
      stationName: refillStation,
      litersAdded: refillLiters,
      unitPriceMad: refillPrice,
      totalCostMad: totalMad,
      date: new Date().toLocaleDateString('fr-FR') + ' ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      receiptNumber: `BON-${Math.floor(10000 + Math.random() * 90000)}`,
      fuelType: 'Gasoil 10ppm'
    };

    setRefillHistory(prev => [newEntry, ...prev]);
    setIsAddRefillModalOpen(false);
  };

  // Calculations
  const totalFleetLitersConsumedToday = 485;
  const totalCostToday = Math.round(totalFleetLitersConsumedToday * 13.85);
  const avgFleetConsumption = '7.8 L / 100km';

  const filteredVehicles = vehicles.filter(v => 
    v.plate.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (v.assignedDriver && v.assignedDriver.name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400">
              <Fuel className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Intelligence Carburant & Protection Anti-Vol' 
                : lang === 'ar' 
                ? 'نظام مراقبة الوقود ورصد السحب غير المصرح' 
                : 'Fuel Intelligence & Siphoning Prevention'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Télémétrie en temps réel par sondes capacitives/ultrasons, historique des pleins et algorithme de détection de vol.'
              : lang === 'ar'
              ? 'مراقبة سعة الخزانات عبر المجسات بالموجات فوق الصوتية، وتوثيق التزود بالوقود ورصد السحب غير المشروع.'
              : 'Real-time ultrasonic & capacitive tank telemetry, refill history, and anti-theft anomaly detection.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportFuelCsv}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {lang === 'fr'
                ? 'Exporter Journal CSV'
                : lang === 'ar'
                ? 'تصدير السجل CSV'
                : 'Export Fuel CSV'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddRefillModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {lang === 'fr'
                ? 'Enregistrer un Plein'
                : lang === 'ar'
                ? '+ تسجيل تعبئة وقود'
                : '+ Log Refill'}
            </span>
          </button>
        </div>
      </div>

      {/* Simulated theft notification */}
      {simulatedTheftNotice && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-600 text-rose-900 dark:text-rose-200 text-xs flex items-center justify-between shadow-md animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 animate-bounce" />
            <span className="font-semibold">{simulatedTheftNotice}</span>
          </div>
          <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-rose-600 text-white font-bold">ALERTE CRITIQUE</span>
        </div>
      )}

      {/* Key Metric KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Consommation Aujourd\'hui' : lang === 'ar' ? 'الاستهلاك الإجمالي اليوم' : 'Consumed Today'}</span>
            <Droplet className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {totalFleetLitersConsumedToday} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">Litres</span>
          </div>
          <div className="text-[11px] text-purple-600 dark:text-purple-400 mt-1">
            Gasoil 10ppm • {avgFleetConsumption}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Coût Carburant Estimé' : lang === 'ar' ? 'التكلفة الإجمالية (درهم)' : 'Estimated Cost (MAD)'}</span>
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {totalCostToday.toLocaleString()} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">MAD</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Réf. 13.85 MAD / Litre
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Alertes Siphonnage Détectées' : lang === 'ar' ? 'تنبيهات السحب غير المصرح' : 'Theft Incidents'}</span>
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono">
            {incidents.length}
          </div>
          <div className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1">
            {lang === 'fr' ? 'Sonde ultrasons active' : lang === 'ar' ? 'مجسات الخزانات نشطة' : 'Sensors online'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Éco-Conduite Moyenne' : lang === 'ar' ? 'مؤشر القيادة الاقتصادية' : 'Eco-Driving Score'}</span>
            <Activity className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            88.4 / 100
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            -8.2% {lang === 'fr' ? 'd\'émissions CO2' : lang === 'ar' ? 'انبعاثات أقل' : 'CO2 emissions'}
          </div>
        </div>
      </div>

      {/* Siphoning Alerts Panel */}
      {incidents.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-4 shadow-sm dark:shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 text-sm font-bold">
              <ShieldAlert className="w-4 h-4" />
              <span>
                {lang === 'fr' ? 'Journal des Chutes Anormales & Tentatives de Vol' : lang === 'ar' ? 'سجل السحب المشبوه ومحاولات سرقة الوقود' : 'Fuel Siphoning & Sudden Drop Incidents'}
              </span>
            </div>
            <span className="text-xs text-rose-600 dark:text-rose-400 font-mono">{incidents.length} {lang === 'fr' ? 'incident(s)' : 'حالة'}</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {incidents.map((inc) => (
              <div key={inc.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                    {inc.vehiclePlate}
                  </span>
                  <div>
                    <span className="text-rose-600 dark:text-rose-400 font-bold">-{inc.dropLiters} Litres</span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">({inc.driverName})</span>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{inc.location}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{inc.time}</span>
                  {inc.status === 'investigated' ? (
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{lang === 'ar' ? 'تم التحقق' : 'Vérifié'}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleResolveIncident(inc.id)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 transition-colors cursor-pointer"
                    >
                      {lang === 'fr' ? 'Clôturer / Vérifié' : lang === 'ar' ? 'تأكيد المراجعة' : 'Mark Investigated'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 1: Live Tank Telemetry Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-6 shadow-sm dark:shadow-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Gauge className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'fr' ? 'Niveau des Réservoirs en Temps Réel (Sondes Ultrasoniques)' : lang === 'ar' ? 'المستوى اللحظي لخزانات الوقود (المستشعرات الدقيقة)' : 'Real-time Fuel Tank Telemetry'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'fr' ? 'Précision à 99.2% avec compensation de pente et température.' : lang === 'ar' ? 'دقة 99.2% مع تعويض التموج والانحدار وحرارة الوقود.' : '99.2% accuracy with slope and temperature compensation.'}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={lang === 'fr' ? 'Filtrer plaque, chauffeur...' : lang === 'ar' ? 'بحث برقم اللوحة...' : 'Filter plate...'}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Vehicles Fuel Gauges Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
          {filteredVehicles.map((v) => {
            const tankCapacityLiters = v.type === 'truck' ? 400 : 70;
            const currentLiters = Math.round((v.fuelLevelPct / 100) * tankCapacityLiters);
            const isLow = v.fuelLevelPct <= 25;
            const isMedium = v.fuelLevelPct > 25 && v.fuelLevelPct <= 60;
            const barColor = isLow ? 'bg-rose-500' : isMedium ? 'bg-amber-500' : 'bg-emerald-500';

            return (
              <div key={v.id} className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                    {v.plate}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {v.brand} {v.model}
                  </span>
                </div>

                {/* Tank Level Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1">
                      <Droplet className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>{currentLiters} / {tankCapacityLiters} L</span>
                    </span>
                    <span className={`font-bold ${isLow ? 'text-rose-600 dark:text-rose-400' : isMedium ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {v.fuelLevelPct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden p-0.5">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${v.fuelLevelPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-900">
                  <span className="truncate max-w-[140px]">
                    {v.assignedDriver?.name || '—'}
                  </span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    ~7.8 L/100km
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Refueling Log Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-2xl">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              {lang === 'fr' ? 'Registre des Pleins de Carburant & Bons de Station' : lang === 'ar' ? 'سجل التزود بالوقود وفواتير المحطات' : 'Refueling Logs & Station Receipts'}
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {refillHistory.length} {lang === 'fr' ? 'reçus archivés' : 'وصل مسجل'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Date & Heure' : lang === 'ar' ? 'التاريخ والوقت' : 'Date'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Véhicule & Plaque' : lang === 'ar' ? 'المركبة' : 'Vehicle'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Conducteur' : lang === 'ar' ? 'السائق' : 'Driver'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Station Service' : lang === 'ar' ? 'محطة الوقود' : 'Station'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Volume Ajouté' : lang === 'ar' ? 'الكمية' : 'Volume'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Total (MAD)' : lang === 'ar' ? 'المبلغ' : 'Total MAD'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'N° Bon / Reçu' : lang === 'ar' ? 'رقم الوصل' : 'Receipt #'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {refillHistory.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {rec.date}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {rec.vehiclePlate}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {rec.driverName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                      <span>{rec.stationName}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-purple-600 dark:text-purple-400 whitespace-nowrap">
                    +{rec.litersAdded} L
                  </td>
                  <td className="px-4 py-3 font-mono text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">
                    {rec.totalCostMad.toLocaleString()} MAD
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-[11px] border border-slate-200 dark:border-slate-700">
                      {rec.receiptNumber}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Refill Modal */}
      {isAddRefillModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                  <Fuel className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Enregistrer un Plein de Carburant' : lang === 'ar' ? 'تسجيل تعبئة وقود جديدة' : 'Log New Refueling'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddRefillModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddRefillSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Sélectionner le Véhicule *' : lang === 'ar' ? 'المركبة المعنية *' : 'Vehicle *'}
                </label>
                <select
                  value={selectedVehId}
                  onChange={(e) => setSelectedVehId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} ({v.assignedDriver?.name || 'Sans chauffeur'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Station Service Partenaire' : lang === 'ar' ? 'محطة التزود' : 'Fuel Station'}
                </label>
                <select
                  value={refillStation}
                  onChange={(e) => setRefillStation(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Afriquia - Zenata Autoroute">Afriquia - Zenata Autoroute</option>
                  <option value="TotalEnergies - Échangeur Mohammedia">TotalEnergies - Échangeur Mohammedia</option>
                  <option value="Shell - Zone Industrielle Bouskoura">Shell - Zone Industrielle Bouskoura</option>
                  <option value="Winxo - Rocade Sud Casablanca">Winxo - Rocade Sud Casablanca</option>
                  <option value="Petrom - Port de Casablanca">Petrom - Port de Casablanca</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Volume Ajouté (Litres)' : lang === 'ar' ? 'الكمية (لتر)' : 'Volume (L)'}
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={600}
                    value={refillLiters}
                    onChange={(e) => setRefillLiters(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Prix au Litre (MAD)' : lang === 'ar' ? 'سعر اللتر (درهم)' : 'Price/L (MAD)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={refillPrice}
                    onChange={(e) => setRefillPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs flex justify-between items-center font-mono">
                <span className="text-slate-500 dark:text-slate-400">Total Estimé :</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                  {Math.round(refillLiters * refillPrice).toLocaleString()} MAD
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddRefillModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  {lang === 'fr' ? 'Annuler' : lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-md cursor-pointer"
                >
                  {lang === 'fr' ? 'Valider le Reçu' : lang === 'ar' ? 'تأكيد التسجيل' : 'Confirm Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
