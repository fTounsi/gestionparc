import React, { useState } from 'react';
import { 
  Sliders, 
  Send, 
  Terminal, 
  CheckCircle2, 
  AlertTriangle, 
  Zap, 
  ShieldAlert, 
  Volume2, 
  Lock, 
  Fuel, 
  Wrench, 
  Clock, 
  Gauge, 
  Truck, 
  Car, 
  MapPin, 
  RotateCcw, 
  Sparkles, 
  Activity, 
  Check,
  Radio,
  Power,
  ChevronRight,
  ShieldCheck,
  AlertOctagon
} from 'lucide-react';
import { Vehicle, AlertNotification, GeofenceZone, Driver, Tracker, ActiveSidebarTab } from '../../types/fleet';
import { Language } from '../../i18n/translations';
import { evaluateOdometerMaintenance, evaluateDriverRseCompliance } from '../../utils/telemetryLogic';
import { AutomatedTelemetryTestSuite } from '../Testing/AutomatedTelemetryTestSuite';

interface TelematicsSimulatorProps {
  vehicles: Vehicle[];
  geofences?: GeofenceZone[];
  alerts?: AlertNotification[];
  drivers?: Driver[];
  trackers?: Tracker[];
  onInjectPacket: (vehicleId: string, speedDelta: number, fuelDelta: number) => void;
  onTriggerAlert?: (alert: AlertNotification) => void;
  onUpdateVehicle?: (vehicleId: string, patch: Partial<Vehicle>) => void;
  onNavigateTab?: (tab: ActiveSidebarTab) => void;
  lang: Language;
  initialMode?: 'qa_test_suite' | 'scenarios_manual';
}

export interface ScenarioDefinition {
  id: string;
  category: 'safety' | 'geofence' | 'maintenance' | 'security' | 'fuel' | 'compliance';
  titleFr: string;
  titleAr: string;
  descFr: string;
  descAr: string;
  severity: 'critical' | 'warning' | 'info';
  icon: React.ComponentType<{ className?: string }>;
  defaultVehicleId: string;
}

export const TelematicsSimulator: React.FC<TelematicsSimulatorProps> = ({
  vehicles,
  geofences = [],
  alerts = [],
  drivers = [],
  trackers = [],
  onInjectPacket,
  onTriggerAlert,
  onUpdateVehicle,
  onNavigateTab,
  lang,
  initialMode = 'qa_test_suite',
}) => {
  const [activeMode, setActiveMode] = useState<'qa_test_suite' | 'scenarios_manual'>(initialMode);
  const [selectedVehId, setSelectedVehId] = useState(vehicles[0]?.id || 'veh-1');
  const [targetSpeed, setTargetSpeed] = useState(85);
  const [targetFuelPct, setTargetFuelPct] = useState(70);
  const [targetIgnition, setTargetIgnition] = useState(true);
  const [targetOdometerDelta, setTargetOdometerDelta] = useState(0);
  const [lastExecutedScenario, setLastExecutedScenario] = useState<string | null>(null);
  const [protocolType, setProtocolType] = useState<'codec8' | 'queclink' | 'nmea'>('codec8');

  const [logs, setLogs] = useState<Array<{ timestamp: string; text: string; type: 'info' | 'alarm' | 'ack' | 'rx' }>>([
    { timestamp: '12:00:01', text: '[Traccar Netty] TCP Channel active on port 5027 (Teltonika protocol)', type: 'info' },
    { timestamp: '12:00:03', text: '[Parser] CRC16 Validated for IMEI 864201048921045', type: 'info' },
    { timestamp: '12:00:05', text: '[Telemetry] Codec8 Extended frame received: Lat 33.6820, Lng -7.3820, Speed 74 km/h, Sat: 15', type: 'rx' },
  ]);

  const targetVehicle = vehicles.find((v) => v.id === selectedVehId) || vehicles[0];

  // Synthesize Web Audio telematics alarm
  const playScenarioChime = (severity: 'critical' | 'warning' | 'info' = 'warning') => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const f1 = severity === 'critical' ? 987 : 784;
      const f2 = severity === 'critical' ? 1318 : 1046;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f1, ctx.currentTime);
      osc.frequency.setValueAtTime(f2, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(f1, ctx.currentTime + 0.24);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // Audio autoplay policy fallback
    }
  };

  const addLog = (text: string, type: 'info' | 'alarm' | 'ack' | 'rx' = 'info') => {
    const time = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [{ timestamp: time, text, type }, ...prev.slice(0, 30)]);
  };

  // 7 Presets for in-app scenario testing
  const scenarios: ScenarioDefinition[] = [
    {
      id: 'geofence_breach_port',
      category: 'geofence',
      titleFr: '1. Franchissement de Zone Portuaire Géofencée',
      titleAr: '1. خرق النطاق الجغرافي لميناء الدار البيضاء',
      descFr: 'Simule une sortie non autorisée du camion Scania R450 hors du périmètre sécurisé du Port de Casablanca.',
      descAr: 'محاكاة خروج غير مرخص به للشاحنة خارج النطاق الأمني لميناء الدار البيضاء.',
      severity: 'critical',
      icon: MapPin,
      defaultVehicleId: 'veh-2',
    },
    {
      id: 'overspeed_highway',
      category: 'safety',
      titleFr: '2. Excès de Vitesse Sectoriel (118 km/h sur voie rapide)',
      titleAr: '2. تجاوز السرعة القصوى المسموحة (118 كم/س على الطريق السريع)',
      descFr: 'Injecte un dépassement critique du seuil autorisé de 90 km/h pour poids lourd sur l\'axe Casablanca - Rabat.',
      descAr: 'تسجيل تجاوز حرج للسرعة القصوى لشاحنة ثقيلة تتجاوز 90 كم/س المحددة قانوناً.',
      severity: 'critical',
      icon: Gauge,
      defaultVehicleId: 'veh-1',
    },
    {
      id: 'odometer_oil_threshold',
      category: 'maintenance',
      titleFr: '3. Alerte Odomètre Imminente (Seuil Vidange 10 000 km)',
      titleAr: '3. اقتراب استحقاق الصيانة الدورية (تغيير الزيت كل 10,000 كم)',
      descFr: 'Rapproche le compteur kilométrique à 950 km de l\'échéance programmée (seuil d\'alerte préventive < 1 000 km).',
      descAr: 'تحديث عداد الكيلومترات للاقتراب من موعد تغيير الزيت بـ 950 كم لإطلاق إشعار الفحص المسبق.',
      severity: 'warning',
      icon: Wrench,
      defaultVehicleId: 'veh-1',
    },
    {
      id: 'remote_immobilizer_kill',
      category: 'security',
      titleFr: '4. Coupure Moteur à Distance (Anti-Démarrage Télécommandé)',
      titleAr: '4. تفعيل قاطع تشغيل المحرك عن بعد (Anti-Démarrage)',
      descFr: 'Transmet un ordre relais Traccar DOUT1 = 1 avec accusé de réception télématique et immobilisation instantanée.',
      descAr: 'إرسال أمر إيقاف تشغيل المحرك فوري عبر مرحل الأمان وتأكيد الاستلام من وحدة التتبع.',
      severity: 'critical',
      icon: Lock,
      defaultVehicleId: 'veh-1',
    },
    {
      id: 'driver_fatigue_rse',
      category: 'compliance',
      titleFr: '5. Dépassement Temps de Conduite Continue (RSE & Somnolence)',
      titleAr: '5. تجاوز ساعات السياقة المتواصلة (مخالفة الراحة الإجبارية RSE)',
      descFr: 'Détecte 4h45 de volant sans pause réglementaire de 45 minutes pour le chauffeur assigné.',
      descAr: 'رصد 4 ساعات و45 دقيقة قيادة متواصلة بدون استراحة السلامة الطرقية الإجبارية.',
      severity: 'critical',
      icon: Clock,
      defaultVehicleId: 'veh-1',
    },
    {
      id: 'tracker_power_cut',
      category: 'security',
      titleFr: '6. Coupure Alimentation Tracker (Arrachement & Sabotage)',
      titleAr: '6. انقطاع التغذية الكهربائية لجهاز التتبع (محاولة تخريب/فصل)',
      descFr: 'Simule le basculement instantané sur batterie interne de secours suite au débranchement du faisceau principal.',
      descAr: 'محاكاة التحول الفوري للبطارية الاحتياطية الداخلية بعد فصل كابل التغذية الرئيسي للشاحنة.',
      severity: 'critical',
      icon: Power,
      defaultVehicleId: 'veh-3',
    },
    {
      id: 'fuel_siphoning_drop',
      category: 'fuel',
      titleFr: '7. Chute Brutale Carburant / Siphonnage (-55L en Stationnement)',
      titleAr: '7. هبوط مفاجئ بمستوى الوقود (رصد سرقة وسحب 55 لتر)',
      descFr: 'Déclenche une baisse subite du niveau gasoil mesuré par la sonde ultrasonique alors que le contact est coupé.',
      descAr: 'رصد نقص غير مبرر بـ 55 لتر ديزل في خزان الشاحنة المتوقفة ليلاً وتوثيق محاولة السرقة.',
      severity: 'critical',
      icon: Fuel,
      defaultVehicleId: 'veh-3',
    },
  ];

  // Execute scenario dispatcher
  const handleExecuteScenario = (scenario: ScenarioDefinition) => {
    setLastExecutedScenario(scenario.id);
    playScenarioChime(scenario.severity);

    const veh = vehicles.find((v) => v.id === scenario.defaultVehicleId) || targetVehicle;

    if (scenario.id === 'geofence_breach_port') {
      const alert: AlertNotification = {
        id: `alt-geo-${Date.now()}`,
        type: 'geofence_exit',
        severity: 'critical',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'FRANCHISSEMENT DE GÉOFENCE : Port de Casablanca',
        titleAr: 'خرق النطاق الجغرافي لميناء الدار البيضاء',
        message: `${veh.brand} ${veh.model} (${veh.plate}) a franchi la frontière extérieure du périmètre assigné sans autorisation de sortie.`,
        messageAr: `غادرت الشاحنة ${veh.plate} النطاق الجغرافي لميناء الدار البيضاء بدون إذن خروج مسبق.`,
        timestamp: "À l'instant",
        latitude: 33.6450,
        longitude: -7.4920,
        acknowledged: false,
        speed: 78,
      };
      onTriggerAlert?.(alert);
      addLog(`[ALARM:GEOFENCE] Breach outside perimeter for ${veh.plateCode} (Lat: 33.6450, Lng: -7.4920, Speed: 78 km/h)`, 'alarm');
    } else if (scenario.id === 'overspeed_highway') {
      onInjectPacket(veh.id, 118 - veh.speedKmH, 0);
      const alert: AlertNotification = {
        id: `alt-speed-${Date.now()}`,
        type: 'overspeed',
        severity: 'critical',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'EXCÈS DE VITESSE MAJEUR : 118 km/h (Autoroute A1)',
        titleAr: 'تجاوز حرج للسرعة: 118 كم/س (الطريق السيار A1)',
        message: `Dépassement de la vitesse légale poids lourd autorisée (90 km/h) de +28 km/h près de Mohammedia.`,
        messageAr: `تجاوز السرعة القانونية المسموحة للشاحنات (90 كم/س) بـ 28 كم/س قرب المحمدية.`,
        timestamp: "À l'instant",
        latitude: 33.7020,
        longitude: -7.3650,
        acknowledged: false,
        speed: 118,
      };
      onTriggerAlert?.(alert);
      addLog(`[ALARM:OVERSPEED] Speed peak 118 km/h recorded on CAN-Bus for ${veh.plateCode}`, 'alarm');
    } else if (scenario.id === 'odometer_oil_threshold') {
      // Vehicle current odometer approaching 10,000 km oil change
      const targetOdo = (veh.odometerKm || 142000) + 1200;
      onUpdateVehicle?.(veh.id, { odometerKm: targetOdo });
      const alert: AlertNotification = {
        id: `alt-odo-${Date.now()}`,
        type: 'maintenance_due',
        severity: 'warning',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'ÉCHÉANCE ODOMÈTRE IMMINENTE : Vidange 10 000 km',
        titleAr: 'اقتراب موعد الصيانة الدورية: تغيير الزيت 10,000 كم',
        message: `Compteur à ${targetOdo.toLocaleString('fr-FR')} km. Reste 950 km avant le terme fixé pour l'entretien préventif moteur.`,
        messageAr: `العداد الحالي ${targetOdo.toLocaleString('ar-MA')} كم. متبقي 950 كم قبل استحقاق تغيير زيت المحرك.`,
        timestamp: "À l'instant",
        latitude: veh.latitude,
        longitude: veh.longitude,
        acknowledged: false,
      };
      onTriggerAlert?.(alert);
      addLog(`[ALARM:ODOMETER] Maintenance pre-alert sent for ${veh.plateCode}: 950 km remaining to oil change limit`, 'alarm');
    } else if (scenario.id === 'remote_immobilizer_kill') {
      onUpdateVehicle?.(veh.id, { immobilizerActive: true, status: 'stopped', speedKmH: 0, ignition: false });
      const alert: AlertNotification = {
        id: `alt-cut-${Date.now()}`,
        type: 'power_cut',
        severity: 'critical',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'ORDRE RELAIS CONFIRMÉ : Coupure Moteur Exécutée',
        titleAr: 'تأكيد أمر الإيقاف: تفعيل قاطع تشغيل المحرك بنجاح',
        message: `La télé-coupure a été acquittée par l'ECU du véhicule ${veh.plate}. Démarrage neutralisé.`,
        messageAr: `تم إيقاف تشغيل المحرك عن بعد وتأكيد تنفيذ الأمر من حاسوب المركبة ${veh.plate}.`,
        timestamp: "À l'instant",
        latitude: veh.latitude,
        longitude: veh.longitude,
        acknowledged: false,
        speed: 0,
      };
      onTriggerAlert?.(alert);
      addLog(`[COMMAND:IMMOBILIZER] Transmitted DOUT1=1 to IMEI ${veh.trackerId || '864201048921045'}. Status: ACK_OK`, 'ack');
    } else if (scenario.id === 'driver_fatigue_rse') {
      const alert: AlertNotification = {
        id: `alt-rse-${Date.now()}`,
        type: 'rse_fatigue',
        severity: 'critical',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'INFRACTION RSE : Dépassement 4h30 de Conduite Continue',
        titleAr: 'مخالفة السلامة الطرقية: تجاوز 4 ساعات ونصف قيادة متواصلة',
        message: `Le chauffeur ${veh.assignedDriver?.name || 'T. Benjelloun'} est au volant depuis 4h45 sans pause réglementaire de 45 min.`,
        messageAr: `السائق ${veh.assignedDriver?.name || 'طارق بنجلون'} تجاوز 4 ساعات و45 دقيقة قيادة متواصلة دون استراحة.`,
        timestamp: "À l'instant",
        latitude: veh.latitude,
        longitude: veh.longitude,
        acknowledged: false,
      };
      onTriggerAlert?.(alert);
      addLog(`[ALARM:RSE] Continuous driving limit breached (285 min > 270 min limit) for driver ${veh.assignedDriver?.name || 'T. Benjelloun'}`, 'alarm');
    } else if (scenario.id === 'tracker_power_cut') {
      const alert: AlertNotification = {
        id: `alt-pwr-${Date.now()}`,
        type: 'power_cut',
        severity: 'critical',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'ALARME SABOTAGE : Coupure Alimentation Principale 24V',
        titleAr: 'إنذار محاولة تخريب: انقطاع التغذية الكهربائية الرئيسية 24V',
        message: `Tension externe tombée à 0.0V sur ${veh.plate}. Balise fonctionnant sur batterie interne de secours (Li-Po 4.1V).`,
        messageAr: `هبوط جهد البطارية الرئيسية إلى 0.0V على الشاحنة ${veh.plate}. الجهاز يعمل على البطارية الاحتياطية.`,
        timestamp: "À l'instant",
        latitude: veh.latitude,
        longitude: veh.longitude,
        acknowledged: false,
      };
      onTriggerAlert?.(alert);
      addLog(`[ALARM:POWER_CUT] Main power disconnected. Backup battery active (4.12V, 88%) on IMEI ${veh.trackerId || '864201048921045'}`, 'alarm');
    } else if (scenario.id === 'fuel_siphoning_drop') {
      onInjectPacket(veh.id, -veh.speedKmH, -25);
      const alert: AlertNotification = {
        id: `alt-fuel-${Date.now()}`,
        type: 'power_cut',
        severity: 'critical',
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: 'SIPHONNAGE CARBURANT DÉTECTÉ (-55L en Arrêt)',
        titleAr: 'إنذار سحب وقود غير مصرح به (-55 لتر أثناء التوقف)',
        message: `Baisse subite de 55 Litres de gasoil en stationnement prolongé détectée par sonde ultrasons à Ain Harrouda.`,
        messageAr: `هبوط مفاجئ بـ 55 لتر ديزل في خزان الشاحنة تم رصده بواسطة مجس الموجات فوق الصوتية.`,
        timestamp: "À l'instant",
        latitude: 33.5680,
        longitude: -7.6180,
        acknowledged: false,
      };
      onTriggerAlert?.(alert);
      addLog(`[ALARM:FUEL_THEFT] Ultrasonic sensor delta -55L while ignition OFF on ${veh.plateCode}`, 'alarm');
    }
  };

  // Manual packet transmission
  const handleSendCustomPacket = () => {
    onInjectPacket(selectedVehId, targetSpeed - targetVehicle.speedKmH, targetFuelPct - targetVehicle.fuelLevelPct);
    if (targetOdometerDelta > 0 && onUpdateVehicle) {
      onUpdateVehicle(selectedVehId, {
        odometerKm: (targetVehicle.odometerKm || 140000) + targetOdometerDelta,
        ignition: targetIgnition,
      });
    }
    playScenarioChime('info');
    const codec = protocolType.toUpperCase();
    addLog(`[TX:${codec}] Custom packet sent for ${targetVehicle.plateCode} -> Speed: ${targetSpeed} km/h | Fuel: ${targetFuelPct}% | Ignition: ${targetIgnition ? 'ON' : 'OFF'} | Odo: +${targetOdometerDelta} km`, 'rx');
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-800 dark:text-slate-200">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-6 shadow-xl border border-slate-700/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold shadow-lg">
            <Sliders className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black tracking-tight">
                {lang === 'ar' ? 'بانتش الاختبارات ومحاكي السيناريوهات التلأماتية' : 'Banc d\'Essais & Simulateur de Scénarios Télématiques'}
              </h2>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                LIVE DISPATCH QA
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              {lang === 'ar'
                ? 'تشغيل سيناريوهات فورية بنقرة واحدة لاختبار الإنذارات الصوتية والخرائط ومطابقة الصيانة وساعات السائقين'
                : 'Déclenchez en un clic des cas d\'usage réels pour tester la réactivité des alertes, le calcul d\'odomètre et les règles de géofencing'}
            </p>
          </div>
        </div>

        {/* Audio test & quick navigation */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => playScenarioChime('critical')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition-all cursor-pointer shadow-xs"
            title="Tester le carillon audio télématique"
          >
            <Volume2 className="w-4 h-4 text-emerald-400" />
            <span>{lang === 'ar' ? 'اختبار الصوت' : 'Test Carillon'}</span>
          </button>

          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('alerts')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-all cursor-pointer shadow-xs"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>{lang === 'ar' ? 'مركز الإنذارات' : 'Voir Alertes'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-Mode Toggle: Automated QA Test Suite vs Manual Packet Injector */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            onClick={() => setActiveMode('qa_test_suite')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'qa_test_suite'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/40'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>{lang === 'ar' ? 'بانتش الاختبارات الآلية ومحاكي التدفق (Automated QA)' : 'Suite de Tests Automatisés (Flux & Transitions UI)'}</span>
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-white/20 text-white">7 Suites</span>
          </button>

          <button
            onClick={() => setActiveMode('scenarios_manual')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeMode === 'scenarios_manual'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>{lang === 'ar' ? 'السيناريوهات الجاهزة وحقن الحزم اليدوي' : 'Scénarios 1 Clic & Injecteur Manuel'}</span>
          </button>
        </div>

        <span className="hidden md:inline-flex text-[11px] font-mono text-slate-400 dark:text-slate-500 px-3">
          Traccar Engine • Ingestion Socket Port 5027
        </span>
      </div>

      {/* Conditional View: Test Suite vs Manual Grid */}
      {activeMode === 'qa_test_suite' ? (
        <AutomatedTelemetryTestSuite
          vehicles={vehicles}
          geofences={geofences}
          alerts={alerts}
          drivers={drivers}
          trackers={trackers}
          lang={lang}
          onInjectPacket={onInjectPacket}
          onTriggerAlert={onTriggerAlert}
          onUpdateVehicle={onUpdateVehicle}
          onNavigateTab={onNavigateTab}
        />
      ) : (
        /* Main Grid: 1-Click Scenarios on Left, Custom Injector & Terminal on Right */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* LEFT COLUMN: 7 Quick Scenarios (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{lang === 'ar' ? 'سيناريوهات الاختبار الميداني في نقرة واحدة :' : 'Scénarios d\'Essai Opérationnel en 1 Clic :'}</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {scenarios.length} {lang === 'ar' ? 'سيناريوهات جاهزة' : 'scénarios prêts'}
            </span>
          </div>

          <div className="space-y-3">
            {scenarios.map((scenario) => {
              const Icon = scenario.icon;
              const isSelected = lastExecutedScenario === scenario.id;
              const veh = vehicles.find((v) => v.id === scenario.defaultVehicleId) || vehicles[0];

              return (
                <div
                  key={scenario.id}
                  className={`p-4 rounded-2xl border transition-all duration-200 bg-white dark:bg-slate-900 ${
                    isSelected
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`p-2.5 rounded-xl shrink-0 ${
                        scenario.severity === 'critical'
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900'
                          : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900'
                      }`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {lang === 'ar' ? scenario.titleAr : scenario.titleFr}
                          </h4>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {veh.plateCode}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                          {lang === 'ar' ? scenario.descAr : scenario.descFr}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleExecuteScenario(scenario)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 hover:bg-emerald-600 hover:text-white dark:bg-slate-800 dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'تشغيل' : 'Déclencher'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Custom Telematics Injector + Live Socket Logs (5 cols) */}
        <div className="lg:col-span-5 space-y-6">

          {/* Custom Packet Injection Box */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                <span>{lang === 'ar' ? 'حقن حزم مخصصة بالأسطول' : 'Injecteur Manuel de Trames Télématiques'}</span>
              </h3>
              
              {/* Protocol selector */}
              <select
                value={protocolType}
                onChange={(e) => setProtocolType(e.target.value as 'codec8' | 'queclink' | 'nmea')}
                className="bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                <option value="codec8">Teltonika Codec8</option>
                <option value="queclink">Queclink ASCII</option>
                <option value="nmea">NMEA 0183 ($GPRMC)</option>
              </select>
            </div>

            {/* Vehicle Selector */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {lang === 'ar' ? 'المركبة المستهدفة' : 'Véhicule Cible'}
              </label>
              <select
                value={selectedVehId}
                onChange={(e) => setSelectedVehId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plateCode} — {v.brand} {v.model} ({v.speedKmH} km/h, {v.odometerKm?.toLocaleString('fr-FR') || 0} km)
                  </option>
                ))}
              </select>
            </div>

            {/* Speed Slider */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <span>{lang === 'ar' ? 'السرعة (كم/س)' : 'Vitesse simulée (km/h)'}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">{targetSpeed} km/h</span>
              </div>
              <input
                type="range"
                min={0}
                max={140}
                step={5}
                value={targetSpeed}
                onChange={(e) => setTargetSpeed(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />
            </div>

            {/* Fuel Slider */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <span>{lang === 'ar' ? 'مستوى الوقود (%)' : 'Niveau de réservoir (%)'}</span>
                <span className="font-mono text-amber-600 dark:text-amber-400 font-bold tabular-nums">{targetFuelPct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={targetFuelPct}
                onChange={(e) => setTargetFuelPct(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* Odometer offset injection */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                <span>{lang === 'ar' ? 'إضافة مسافة للعداد' : 'Avancer compteur kilométrique'}</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold tabular-nums">+{targetOdometerDelta} km</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono">
                {[0, 100, 500, 1000].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => setTargetOdometerDelta(delta)}
                    className={`py-1 rounded-lg border font-bold transition-all cursor-pointer ${
                      targetOdometerDelta === delta
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    +{delta} km
                  </button>
                ))}
              </div>
            </div>

            {/* Ignition toggle */}
            <div className="flex items-center justify-between py-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'ar' ? 'حالة مفتاح التشغيل (ACC)' : 'Contact Allumage (ACC)'}
              </span>
              <button
                type="button"
                onClick={() => setTargetIgnition(!targetIgnition)}
                className={`px-3 py-1 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                  targetIgnition
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                }`}
              >
                {targetIgnition ? 'IGNITION ON' : 'IGNITION OFF'}
              </button>
            </div>

            {/* Submit Button */}
            <button
              onClick={handleSendCustomPacket}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'حقن الحزمة بالتتبع المباشر' : 'Émettre Trame dans le Flux Actif'}</span>
            </button>
          </div>

          {/* Terminal Socket Feed */}
          <div className="bg-slate-950 border border-slate-800 rounded-3xl p-4 shadow-sm flex flex-col justify-between text-slate-200 font-mono text-[11px]">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-2">
                <span className="font-bold text-slate-400 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{lang === 'ar' ? 'سجل مقبس التتبع الحي' : 'Journal Socket Télématique'}</span>
                </span>
                <div className="flex items-center gap-2 text-[10px] text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Port 5027/TCP</span>
                </div>
              </div>

              <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                {logs.map((log, i) => (
                  <div
                    key={i}
                    className={`leading-tight py-0.5 border-b border-slate-900/60 flex items-start gap-2 ${
                      log.type === 'alarm'
                        ? 'text-rose-400 font-bold'
                        : log.type === 'ack'
                        ? 'text-amber-400 font-semibold'
                        : log.type === 'rx'
                        ? 'text-emerald-300'
                        : 'text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] text-slate-600 select-none shrink-0">{log.timestamp}</span>
                    <span className="break-all">{log.text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 mt-2 border-t border-slate-900 flex items-center justify-between text-[10px] text-slate-500">
              <span>Traccar Netty Engine • Sovereign CNDP Data</span>
              <button
                onClick={() => setLogs([])}
                className="hover:text-slate-300 transition-colors cursor-pointer"
              >
                Effacer logs
              </button>
            </div>
          </div>

        </div>
      </div>
    )}
  </div>
  );
};
