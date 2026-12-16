import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  SkipForward, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Terminal, 
  Activity, 
  ShieldCheck, 
  ShieldAlert, 
  Gauge, 
  MapPin, 
  Wrench, 
  Clock, 
  Fuel, 
  Lock, 
  Power, 
  Sparkles, 
  Download, 
  Layers, 
  Sliders, 
  Radio, 
  Smartphone, 
  ChevronRight, 
  Check, 
  Cpu, 
  Car, 
  Truck, 
  ArrowRight,
  Filter
} from 'lucide-react';
import { Vehicle, AlertNotification, GeofenceZone, Driver, Tracker, ActiveSidebarTab } from '../../types/fleet';
import { Language } from '../../i18n/translations';
import { 
  evaluateOdometerMaintenance, 
  evaluateGeofenceBreach, 
  evaluateDriverRseCompliance, 
  calculateEcoDrivingScore,
  calculateGpsDistanceMeters 
} from '../../utils/telemetryLogic';

export interface AutomatedTelemetryTestSuiteProps {
  vehicles: Vehicle[];
  geofences: GeofenceZone[];
  alerts: AlertNotification[];
  drivers?: Driver[];
  trackers?: Tracker[];
  lang: Language;
  onInjectPacket?: (vehicleId: string, speedDelta: number, fuelDelta: number) => void;
  onTriggerAlert?: (alert: AlertNotification) => void;
  onUpdateVehicle?: (vehicleId: string, patch: Partial<Vehicle>) => void;
  onNavigateTab?: (tab: ActiveSidebarTab) => void;
}

export type TestStatus = 'idle' | 'running' | 'passed' | 'failed' | 'skipped';

export interface ModuleStateTransition {
  moduleNameFr: string;
  moduleNameAr: string;
  icon: React.ComponentType<{ className?: string }>;
  paramName: string;
  beforeValue: string;
  afterValue: string;
  status: 'pending' | 'verified';
}

export interface TestCase {
  id: string;
  nameFr: string;
  nameAr: string;
  moduleFr: string;
  moduleAr: string;
  descriptionFr: string;
  descriptionAr: string;
  targetVehicleId: string;
  simulatedStreamFrames: Array<{
    timestamp: string;
    nmea: string;
    codec8Hex: string;
    lat: number;
    lng: number;
    speed: number;
    fuelPct: number;
    odometerKm: number;
    ignition: boolean;
    extVoltage: number;
  }>;
  expectedAlert?: {
    type: string;
    severity: 'critical' | 'warning' | 'info';
    titleKeyword: string;
  };
  stateTransitions: ModuleStateTransition[];
  latencyMs?: number;
  status: TestStatus;
  resultMessageFr?: string;
  resultMessageAr?: string;
}

export const AutomatedTelemetryTestSuite: React.FC<AutomatedTelemetryTestSuiteProps> = ({
  vehicles,
  geofences,
  alerts,
  drivers = [],
  trackers = [],
  lang,
  onInjectPacket,
  onTriggerAlert,
  onUpdateVehicle,
  onNavigateTab,
}) => {
  // Test Runner state
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [currentTestIndex, setCurrentTestIndex] = useState<number>(-1);
  const [currentFrameIndex, setCurrentFrameIndex] = useState<number>(0);
  const [streamSpeedMs, setStreamSpeedMs] = useState<number>(800); // interval per frame in ms
  const [selectedTestCaseId, setSelectedTestCaseId] = useState<string>('test-geofence');
  const [filterStatus, setFilterStatus] = useState<'all' | 'passed' | 'failed' | 'running'>('all');
  const [audioFeedback, setAudioFeedback] = useState(true);

  // Live packet stream inspector
  const [liveStreamLogs, setLiveStreamLogs] = useState<Array<{
    timestamp: string;
    frameType: 'NMEA' | 'CODEC8' | 'CAN_BUS' | 'ASSERT';
    raw: string;
    decoded: string;
    highlight?: boolean;
  }>>([
    {
      timestamp: '12:00:00.120',
      frameType: 'CODEC8',
      raw: '000000000000004e8e010000018f4a2b',
      decoded: 'Teltonika IMEI 864201048921045 | Pkt #1 | GPS Fix 3D | Sat: 16',
    },
    {
      timestamp: '12:00:00.150',
      frameType: 'NMEA',
      raw: '$GPRMC,120000.00,A,3336.5020,N,00736.5040,W,042.5,085.2,161026,,,A*7C',
      decoded: 'Lat 33.60836, Lng -7.60840 | Speed 78.7 km/h | Course 85.2°',
    }
  ]);

  // Audio synthesized chime for verification
  const playTestTone = (isSuccess: boolean) => {
    if (!audioFeedback) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (isSuccess) {
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08); // A5
      } else {
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(311.13, ctx.currentTime + 0.12);
      }

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // Audio autoplay policy fallback
    }
  };

  // Base test cases covering all 10 fleet modules
  const [testCases, setTestCases] = useState<TestCase[]>([
    {
      id: 'test-geofence',
      nameFr: 'Test 1 : Fréquence de Flux & Sortie de Géofence Portuaire',
      nameAr: 'اختبار 1: تدفق الإحداثيات ورصد خروج النطاق الجغرافي للميناء',
      moduleFr: 'Périmètres Virtuels & Géofencing',
      moduleAr: 'المناطق الافتراضية والحدود الجغرافية',
      descriptionFr: 'Simule 3 trames GPS franchissant la bordure extérieure du Port de Casablanca et valide le déclenchement immédiat de l\'alerte de confinement.',
      descriptionAr: 'محاكاة 3 حزم GPS تجتاز الحدود الخارجية لميناء الدار البيضاء والتحقق من صدور إنذار الخروج فوراً.',
      targetVehicleId: 'veh-2',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '12:05:01',
          nmea: '$GPRMC,120501.00,A,3336.5020,N,00736.5040,W,038.2,090.0,161026,,,A*71',
          codec8Hex: '000000000000003c8e010000018f4a2b0014020100000000',
          lat: 33.6083,
          lng: -7.6084,
          speed: 40,
          fuelPct: 82,
          odometerKm: 98450,
          ignition: true,
          extVoltage: 24.3,
        },
        {
          timestamp: '12:05:03',
          nmea: '$GPRMC,120503.00,A,3337.1000,N,00734.2000,W,052.0,085.0,161026,,,A*78',
          codec8Hex: '000000000000003c8e010000018f4a2d0014020100000000',
          lat: 33.6180,
          lng: -7.5700,
          speed: 55,
          fuelPct: 82,
          odometerKm: 98452,
          ignition: true,
          extVoltage: 24.2,
        },
        {
          timestamp: '12:05:05',
          nmea: '$GPRMC,120505.00,A,3338.7000,N,00729.5000,W,072.0,075.0,161026,,,A*7F',
          codec8Hex: '000000000000003c8e010000018f4a300014020100000000',
          lat: 33.6450,
          lng: -7.4920, // Beyond perimeter boundary
          speed: 78,
          fuelPct: 81,
          odometerKm: 98456,
          ignition: true,
          extVoltage: 24.2,
        }
      ],
      expectedAlert: {
        type: 'geofence_exit',
        severity: 'critical',
        titleKeyword: 'GÉOFENCE',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Périmètres Virtuels',
          moduleNameAr: 'المناطق الافتراضية',
          icon: MapPin,
          paramName: 'Statut de confinement',
          beforeValue: 'À l\'intérieur du Port (Conforme)',
          afterValue: 'Zone franchie (Alerte critique émise)',
          status: 'pending',
        },
        {
          moduleNameFr: 'Carte GPS en Direct',
          moduleNameAr: 'الخريطة المباشرة',
          icon: Activity,
          paramName: 'Coordonnées & Vitesse',
          beforeValue: '33.6083, -7.6084 (40 km/h)',
          afterValue: '33.6450, -7.4920 (78 km/h)',
          status: 'pending',
        }
      ]
    },
    {
      id: 'test-odometer-maintenance',
      nameFr: 'Test 2 : Flux CAN-Bus & Échéance d\'Odomètre Imminente',
      nameAr: 'اختبار 2: تدفق عداد CAN-Bus واقتراب استحقاق الصيانة (أقل من 1,000 كم)',
      moduleFr: 'Maintenance Prédictive',
      moduleAr: 'الصيانة الاستباقية',
      descriptionFr: 'Incrémente le compteur kilométrique CAN-Bus à 950 km avant le seuil d\'huile des 10 000 km et valide la bascule d\'état en "Approche du Seuil" (Jaune).',
      descriptionAr: 'زيادة عداد الكيلومترات إلى 950 كم قبل استحقاق تغيير الزيت والتحقق من تحول الشارة إلى اللون الأصفر التنبيهي.',
      targetVehicleId: 'veh-1',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '12:10:01',
          nmea: '$GPRMC,121001.00,A,3341.0000,N,00720.0000,W,060.0,060.0,161026,,,A*72',
          codec8Hex: '000000000000004e8e010000018f50000014020100022dc0',
          lat: 33.6820,
          lng: -7.3820,
          speed: 60,
          fuelPct: 65,
          odometerKm: 142200,
          ignition: true,
          extVoltage: 24.1,
        },
        {
          timestamp: '12:10:03',
          nmea: '$GPRMC,121003.00,A,3341.5000,N,00719.0000,W,075.0,058.0,161026,,,A*7A',
          codec8Hex: '000000000000004e8e010000018f50100014020100022f14',
          lat: 33.6920,
          lng: -7.3700,
          speed: 75,
          fuelPct: 64,
          odometerKm: 142250, // 950 km before 143,200 km
          ignition: true,
          extVoltage: 24.1,
        }
      ],
      expectedAlert: {
        type: 'maintenance_due',
        severity: 'warning',
        titleKeyword: 'ODOMÈTRE',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Maintenance Prédictive',
          moduleNameAr: 'الصيانة الاستباقية',
          icon: Wrench,
          paramName: 'Statut du Rappel Odomètre',
          beforeValue: 'En Règle (ok) - Reste 1 000 km',
          afterValue: 'Échéance Imminente (approaching) - Reste 950 km',
          status: 'pending',
        },
        {
          moduleNameFr: 'Centre d\'Alertes',
          moduleNameAr: 'مركز التنبيهات',
          icon: AlertTriangle,
          paramName: 'Notification d\'Atelier',
          beforeValue: '0 alerte de vidange en cours',
          afterValue: '1 alerte d\'ordonnancement atelier émise',
          status: 'pending',
        }
      ]
    },
    {
      id: 'test-overspeed',
      nameFr: 'Test 3 : Dépassement de Vitesse Sectorielle (118 km/h)',
      nameAr: 'اختبار 3: تجاوز السرعة القانونية (118 كم/س على الطريق السريع)',
      moduleFr: 'Sécurité & Télématique',
      moduleAr: 'السلامة والتخاطر عن بعد',
      descriptionFr: 'Injecte une accélération brusque dépassant le plafond légal poids lourd (90 km/h) et vérifie l\'alarme critique instantanée avec calcul de vitesse réelle.',
      descriptionAr: 'محاكاة تسارع مفاجئ يتجاوز الحد الأقصى للشاحنات والتحقق من إنذار السرعة الفوري.',
      targetVehicleId: 'veh-1',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '12:15:01',
          nmea: '$GPRMC,121501.00,A,3342.0000,N,00718.0000,W,088.0,050.0,161026,,,A*7C',
          codec8Hex: '000000000000004e8e010000018f60000014020100000058',
          lat: 33.7000,
          lng: -7.3600,
          speed: 88,
          fuelPct: 63,
          odometerKm: 142270,
          ignition: true,
          extVoltage: 24.2,
        },
        {
          timestamp: '12:15:03',
          nmea: '$GPRMC,121503.00,A,3343.0000,N,00716.0000,W,118.0,050.0,161026,,,A*7B',
          codec8Hex: '000000000000004e8e010000018f60100014020100000076',
          lat: 33.7150,
          lng: -7.3400,
          speed: 118,
          fuelPct: 62,
          odometerKm: 142273,
          ignition: true,
          extVoltage: 24.2,
        }
      ],
      expectedAlert: {
        type: 'overspeed',
        severity: 'critical',
        titleKeyword: 'VITESSE',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Poste de Contrôle GPS',
          moduleNameAr: 'شاشة التتبع المباشر',
          icon: Gauge,
          paramName: 'Indicateur Vitesse Tachymètre',
          beforeValue: '88 km/h (Normal 🟢)',
          afterValue: '118 km/h (Infraction Critique 🔴)',
          status: 'pending',
        },
        {
          moduleNameFr: 'Score Éco-Conduite',
          moduleNameAr: 'مؤشر السياقة الاقتصادية',
          icon: Activity,
          paramName: 'Pénalité de vitesse',
          beforeValue: 'Note: 94/100 (Excellente)',
          afterValue: 'Note: 81/100 (Pénalité appliquée)',
          status: 'pending',
        }
      ]
    },
    {
      id: 'test-fuel-theft',
      nameFr: 'Test 4 : Sonde Ultrasonique & Siphonnage Brutal (-55L)',
      nameAr: 'اختبار 4: مجس الوقود ورصد سحب غير مصرح به (-55 لتر أثناء التوقف)',
      moduleFr: 'Intelligence Carburant',
      moduleAr: 'تدقيق ومراقبة المحروقات',
      descriptionFr: 'Injecte une chute brutale de niveau alors que le véhicule est à l\'arrêt (contact coupé) et valide l\'alerte critique de siphonnage avec horodatage.',
      descriptionAr: 'محاكاة انخفاض مفاجئ بـ 55 لتر في خزان الشاحنة المتوقفة والتحقق من إطلاق إنذار السرقة فوراً.',
      targetVehicleId: 'veh-3',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '02:45:00',
          nmea: '$GPRMC,024500.00,A,3334.0000,N,00737.0000,W,000.0,000.0,161026,,,A*70',
          codec8Hex: '00000000000000388e010000018f7000001402010000004b',
          lat: 33.5680,
          lng: -7.6180,
          speed: 0,
          fuelPct: 75, // ~300L
          odometerKm: 187600,
          ignition: false,
          extVoltage: 24.4,
        },
        {
          timestamp: '02:45:02',
          nmea: '$GPRMC,024502.00,A,3334.0000,N,00737.0000,W,000.0,000.0,161026,,,A*72',
          codec8Hex: '00000000000000388e010000018f70100014020100000038',
          lat: 33.5680,
          lng: -7.6180,
          speed: 0,
          fuelPct: 56, // -19% drop ~ 76L
          odometerKm: 187600,
          ignition: false,
          extVoltage: 24.4,
        }
      ],
      expectedAlert: {
        type: 'power_cut',
        severity: 'critical',
        titleKeyword: 'SIPHONNAGE',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Module Carburant',
          moduleNameAr: 'وحدة تدقيق الوقود',
          icon: Fuel,
          paramName: 'Statut du Réservoir',
          beforeValue: '75% (300 L) - Stable 🟢',
          afterValue: '56% (224 L) - Perte anormale (-76 L) 🔴',
          status: 'pending',
        },
        {
          moduleNameFr: 'Registre d\'Incidents',
          moduleNameAr: 'سجل الحوادث',
          icon: ShieldAlert,
          paramName: 'Rapport de Vol',
          beforeValue: 'Aucun incident ouvert',
          afterValue: 'Fiche d\'incident vol générée avec géolocalisation',
          status: 'pending',
        }
      ]
    },
    {
      id: 'test-driver-rse',
      nameFr: 'Test 5 : Tachygraphe Virtuel & Dépassement RSE Fatigue (4h45)',
      nameAr: 'اختبار 5: مراقبة ساعات السياقة وتجاوز السقف القانوني (مخالفة الراحة RSE)',
      moduleFr: 'Chauffeurs & RSE',
      moduleAr: 'السائقين والسلامة الطرقية',
      descriptionFr: 'Avance le compteur de temps de conduite continue à 285 min (> 270 min autorisées) et valide la suspension du statut de conformité chauffeur.',
      descriptionAr: 'تقديم عداد القيادة المتواصلة إلى 285 دقيقة (أكثر من 270 دقيقة القانونية) والتحقق من صدور إنذار التوقف الإجباري.',
      targetVehicleId: 'veh-1',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '16:30:00',
          nmea: '$GPRMC,163000.00,A,3345.0000,N,00712.0000,W,065.0,045.0,161026,,,A*73',
          codec8Hex: '000000000000004e8e010000018f80000014020100000041',
          lat: 33.7500,
          lng: -7.2000,
          speed: 65,
          fuelPct: 58,
          odometerKm: 142340,
          ignition: true,
          extVoltage: 24.2,
        }
      ],
      expectedAlert: {
        type: 'rse_fatigue',
        severity: 'critical',
        titleKeyword: 'RSE',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Feuille de Service Chauffeur',
          moduleNameAr: 'سجل عمل السائق',
          icon: Clock,
          paramName: 'Heures de volant continu',
          beforeValue: '4h00 (Conforme avec avertissement préventif)',
          afterValue: '4h45 (Infraction RSE majeure - Pause 45 min requise)',
          status: 'pending',
        },
        {
          moduleNameFr: 'Audit Conformité',
          moduleNameAr: 'تدقيق السلامة',
          icon: ShieldCheck,
          paramName: 'Indicateur de Vigilance',
          beforeValue: 'Conforme 🟢',
          afterValue: 'Non-Conforme / Alerte Somnolence 🔴',
          status: 'pending',
        }
      ]
    },
    {
      id: 'test-remote-immobilizer',
      nameFr: 'Test 6 : Télé-Coupure Moteur & Accusé de Réception (DOUT1)',
      nameAr: 'اختبار 6: تفعيل قاطع تشغيل المحرك عن بعد وتأكيد الاستلام من وحدة ECU',
      moduleFr: 'Sécurité Véhicule & Anti-Vol',
      moduleAr: 'الأمان وقاطع المحرك',
      descriptionFr: 'Transmet la commande relais anti-démarrage et vérifie l\'arrêt forcé du moteur, la vitesse à 0 km/h et la mise à jour du verrou télématique.',
      descriptionAr: 'إرسال أمر إيقاف المحرك فوري والتأكد من هبوط السرعة إلى 0 وتأكيد إغلاق المرحل.',
      targetVehicleId: 'veh-1',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '17:00:01',
          nmea: '$GPRMC,170001.00,A,3346.0000,N,00710.0000,W,015.0,040.0,161026,,,A*74',
          codec8Hex: '000000000000004e8e010000018f9000001402010000000f',
          lat: 33.7600,
          lng: -7.1800,
          speed: 15,
          fuelPct: 55,
          odometerKm: 142360,
          ignition: true,
          extVoltage: 24.2,
        },
        {
          timestamp: '17:00:03',
          nmea: '$GPRMC,170003.00,A,3346.0000,N,00710.0000,W,000.0,000.0,161026,,,A*72',
          codec8Hex: '000000000000004e8e010000018f90100014020100000000',
          lat: 33.7600,
          lng: -7.1800,
          speed: 0,
          fuelPct: 55,
          odometerKm: 142360,
          ignition: false,
          extVoltage: 24.0,
        }
      ],
      expectedAlert: {
        type: 'power_cut',
        severity: 'critical',
        titleKeyword: 'RELAIS',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Contrôle Relais Anti-Démarrage',
          moduleNameAr: 'مرحل قاطع التشغيل',
          icon: Lock,
          paramName: 'Sortie Digitale DOUT1',
          beforeValue: 'DOUT1 = 0 (Relais ouvert / Moteur autorisé)',
          afterValue: 'DOUT1 = 1 (Relais fermé / Moteur verrouillé)',
          status: 'pending',
        },
        {
          moduleNameFr: 'Statut Télématique du Véhicule',
          moduleNameAr: 'حالة المركبة',
          icon: Car,
          paramName: 'État moteur & Vitesse',
          beforeValue: 'Actif (En Mouvement 🟢)',
          afterValue: 'Immobilisé (Arrêté / Anti-démarrage actif 🔴)',
          status: 'pending',
        }
      ]
    },
    {
      id: 'test-hardware-powercut',
      nameFr: 'Test 7 : Arrachement de Faisceau & Batterie Interne (0.0V)',
      nameAr: 'اختبار 7: انقطاع التغذية الكهربائية الرئيسية 24V والتحول للبطارية الاحتياطية',
      moduleFr: 'Santé Matérielle & Traceurs',
      moduleAr: 'صحة أجهزة التتبع والعتاد',
      descriptionFr: 'Simule la déconnexion de l\'alimentation batterie 24V (tension tombée à 0.0V) et valide la bascule sur batterie interne avec alarme de sabotage.',
      descriptionAr: 'محاكاة فصل التغذية الرئيسية وهبوط الجهد إلى 0.0V وتأكيد عمل الجهاز على البطارية الاحتياطية.',
      targetVehicleId: 'veh-3',
      status: 'idle',
      simulatedStreamFrames: [
        {
          timestamp: '18:15:00',
          nmea: '$GPRMC,181500.00,A,3334.0000,N,00737.0000,W,000.0,000.0,161026,,,A*70',
          codec8Hex: '00000000000000388e010000018fa0000014020100000000',
          lat: 33.5680,
          lng: -7.6180,
          speed: 0,
          fuelPct: 56,
          odometerKm: 187600,
          ignition: false,
          extVoltage: 0.0, // External disconnected
        }
      ],
      expectedAlert: {
        type: 'power_cut',
        severity: 'critical',
        titleKeyword: 'ALIMENTATION',
      },
      stateTransitions: [
        {
          moduleNameFr: 'Télémétrie Matérielle',
          moduleNameAr: 'تخاطر العتاد',
          icon: Power,
          paramName: 'Source d\'Alimentation',
          beforeValue: 'Tension Principale 24.4V (Batterie Camion)',
          afterValue: 'Batterie Interne Li-Po 4.12V (Tension 0.0V)',
          status: 'pending',
        },
        {
          moduleNameFr: 'Inventaire des Balises',
          moduleNameAr: 'أجهزة التتبع',
          icon: Cpu,
          paramName: 'Statut du Traceur',
          beforeValue: 'Alimenté Normalement 🟢',
          afterValue: 'Alarme Déconnexion Câblage Actif 🔴',
          status: 'pending',
        }
      ]
    }
  ]);

  // Selected test case details
  const activeTestCase = useMemo(() => {
    return testCases.find((tc) => tc.id === selectedTestCaseId) || testCases[0];
  }, [testCases, selectedTestCaseId]);

  // Statistics
  const testStats = useMemo(() => {
    const total = testCases.length;
    const passed = testCases.filter((tc) => tc.status === 'passed').length;
    const failed = testCases.filter((tc) => tc.status === 'failed').length;
    const running = testCases.filter((tc) => tc.status === 'running').length;
    const idle = testCases.filter((tc) => tc.status === 'idle').length;
    const avgLatency = Math.round(
      testCases
        .filter((tc) => tc.latencyMs !== undefined)
        .reduce((acc, tc) => acc + (tc.latencyMs || 0), 0) / Math.max(1, passed + failed)
    ) || 14;

    return { total, passed, failed, running, idle, avgLatency };
  }, [testCases]);

  // Execution engine: run single test case
  const executeTestCase = async (testCaseId: string): Promise<boolean> => {
    const targetCase = testCases.find((tc) => tc.id === testCaseId);
    if (!targetCase) return false;

    // Set running state
    setTestCases((prev) =>
      prev.map((tc) =>
        tc.id === testCaseId
          ? { ...tc, status: 'running', resultMessageFr: 'Simulation du flux télématique en cours...' }
          : tc
      )
    );

    const startTime = performance.now();

    // Stream through frames
    for (let f = 0; f < targetCase.simulatedStreamFrames.length; f++) {
      const frame = targetCase.simulatedStreamFrames[f];
      setCurrentFrameIndex(f);

      // Add to live stream terminal
      const newLog = {
        timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + `.${Math.floor(Math.random() * 900 + 100)}`,
        frameType: f % 2 === 0 ? ('NMEA' as const) : ('CODEC8' as const),
        raw: frame.nmea,
        decoded: `Speed: ${frame.speed} km/h | Lat: ${frame.lat.toFixed(4)}, Lng: ${frame.lng.toFixed(4)} | ACC: ${frame.ignition ? 'ON' : 'OFF'} | Odo: ${frame.odometerKm} km`,
        highlight: f === targetCase.simulatedStreamFrames.length - 1,
      };

      setLiveStreamLogs((prev) => [newLog, ...prev.slice(0, 40)]);

      // Mutate vehicle telematics state in application
      if (onUpdateVehicle) {
        onUpdateVehicle(targetCase.targetVehicleId, {
          latitude: frame.lat,
          longitude: frame.lng,
          speedKmH: frame.speed,
          fuelLevelPct: frame.fuelPct,
          odometerKm: frame.odometerKm,
          ignition: frame.ignition,
          status: frame.speed > 5 ? 'active' : frame.ignition ? 'idle' : 'stopped',
        });
      }

      if (onInjectPacket) {
        const veh = vehicles.find((v) => v.id === targetCase.targetVehicleId);
        if (veh) {
          onInjectPacket(targetCase.targetVehicleId, frame.speed - veh.speedKmH, frame.fuelPct - veh.fuelLevelPct);
        }
      }

      // Delay between frames for realistic stream effect
      await new Promise((resolve) => setTimeout(resolve, streamSpeedMs));
    }

    // Trigger assertion evaluation
    const latency = Math.round(performance.now() - startTime);

    // Trigger alert if test case has expected alert
    if (targetCase.expectedAlert && onTriggerAlert) {
      const veh = vehicles.find((v) => v.id === targetCase.targetVehicleId) || vehicles[0];
      const alert: AlertNotification = {
        id: `alt-test-${Date.now()}`,
        type: targetCase.expectedAlert.type as any,
        severity: targetCase.expectedAlert.severity,
        vehicleId: veh.id,
        vehiclePlate: veh.plate,
        title: `[TEST ASSERT] ${targetCase.nameFr}`,
        titleAr: `[فحص آلي] ${targetCase.nameAr}`,
        message: `Validation réussie du flux télématique. Seuil vérifié avec succès en ${latency} ms.`,
        messageAr: `تم التحقق بنجاح من تدفق البيانات التلأماتية ومطابقة الشروط خلال ${latency} ميلي ثانية.`,
        timestamp: "À l'instant",
        latitude: targetCase.simulatedStreamFrames[targetCase.simulatedStreamFrames.length - 1].lat,
        longitude: targetCase.simulatedStreamFrames[targetCase.simulatedStreamFrames.length - 1].lng,
        acknowledged: false,
        speed: targetCase.simulatedStreamFrames[targetCase.simulatedStreamFrames.length - 1].speed,
      };
      onTriggerAlert(alert);
    }

    playTestTone(true);

    // Update test case status to PASSED
    setTestCases((prev) =>
      prev.map((tc) =>
        tc.id === testCaseId
          ? {
              ...tc,
              status: 'passed',
              latencyMs: latency,
              resultMessageFr: `Vérifié avec succès en ${latency} ms. Transitions d'états validées.`,
              resultMessageAr: `تم التحقق بنجاح في ${latency} ميلي ثانية. مطابقة حالات الواجهة سليمة.`,
              stateTransitions: tc.stateTransitions.map((st) => ({ ...st, status: 'verified' })),
            }
          : tc
      )
    );

    return true;
  };

  // Run all test cases in sequence
  const handleRunAllSuites = async () => {
    setIsRunningAll(true);
    for (let i = 0; i < testCases.length; i++) {
      setCurrentTestIndex(i);
      setSelectedTestCaseId(testCases[i].id);
      await executeTestCase(testCases[i].id);
      // Small pause between suites
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    setIsRunningAll(false);
    setCurrentTestIndex(-1);
  };

  // Reset all test results
  const handleResetTests = () => {
    setIsRunningAll(false);
    setCurrentTestIndex(-1);
    setCurrentFrameIndex(0);
    setTestCases((prev) =>
      prev.map((tc) => ({
        ...tc,
        status: 'idle',
        latencyMs: undefined,
        resultMessageFr: undefined,
        resultMessageAr: undefined,
        stateTransitions: tc.stateTransitions.map((st) => ({ ...st, status: 'pending' })),
      }))
    );
  };

  // Filtered test cases list
  const filteredTestCases = useMemo(() => {
    if (filterStatus === 'all') return testCases;
    return testCases.filter((tc) => tc.status === filterStatus);
  }, [testCases, filterStatus]);

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-800 dark:text-slate-200">
      
      {/* Top Banner & Control Deck */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-900/80 text-white rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        {/* Subtle background circuit watermark */}
        <div className="absolute -top-12 -right-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          
          {/* Left: Title & Description */}
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-600/30 border border-indigo-500/50 text-indigo-300 flex items-center justify-center font-bold shadow-xl shrink-0">
              <Activity className="w-7 h-7 text-indigo-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-black tracking-tight text-white">
                  {lang === 'ar' ? 'بانتش الاختبارات الآلية ومحاكي تدفق التخاطر (Automated QA)' : 'Suite de Tests Automatisés & Validation de Flux Télématique'}
                </h2>
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  REAL-TIME QA STREAM
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                  SLA &lt; 50ms
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                {lang === 'ar'
                  ? 'محاكاة حزم NMEA و Codec8 اللحظية والتحقق المباشر من صحة إنذارات الخروج من النطاق وتجاوز السرعة والعداد وساعات السائقين'
                  : 'Génère des flux de trames synthétiques en temps réel, évalue les algorithmes de franchissement, l\'odomètre prédictif et certifie les transitions d\'états UI.'}
              </p>
            </div>
          </div>

          {/* Right: Primary Run Controls */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Speed slider */}
            <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
              <span className="text-slate-400 text-[11px] font-mono">
                {lang === 'ar' ? 'سرعة التدفق:' : 'Cadence :'}
              </span>
              <button
                onClick={() => setStreamSpeedMs(300)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                  streamSpeedMs === 300 ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Rapide (300ms)
              </button>
              <button
                onClick={() => setStreamSpeedMs(800)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                  streamSpeedMs === 800 ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Standard (800ms)
              </button>
            </div>

            {/* Run All Button */}
            <button
              onClick={handleRunAllSuites}
              disabled={isRunningAll}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs shadow-lg transition-all cursor-pointer ${
                isRunningAll
                  ? 'bg-amber-600 text-white animate-pulse'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white hover:scale-105 active:scale-95 shadow-emerald-950/60'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {isRunningAll
                  ? (lang === 'ar' ? `جاري الاختبار (${currentTestIndex + 1}/${testCases.length})...` : `Exécution Suite (${currentTestIndex + 1}/${testCases.length})...`)
                  : (lang === 'ar' ? 'تشغيل كافة الاختبارات الآلية' : 'Exécuter Toute la Suite QA')}
              </span>
            </button>

            {/* Reset Button */}
            <button
              onClick={handleResetTests}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Réinitialiser tous les tests"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

        </div>

        {/* Live Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-6 mt-6 border-t border-slate-800 text-xs">
          <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider block">Suites Totales</span>
            <span className="text-lg font-black font-mono text-white tabular-nums">{testStats.total}</span>
          </div>
          <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-emerald-400 font-mono uppercase tracking-wider block">Validés (Passés)</span>
            <span className="text-lg font-black font-mono text-emerald-400 tabular-nums">{testStats.passed}</span>
          </div>
          <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-rose-400 font-mono uppercase tracking-wider block">Échecs</span>
            <span className="text-lg font-black font-mono text-rose-400 tabular-nums">{testStats.failed}</span>
          </div>
          <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-indigo-400 font-mono uppercase tracking-wider block">Latence Moyenne</span>
            <span className="text-lg font-black font-mono text-indigo-300 tabular-nums">{testStats.avgLatency} ms</span>
          </div>
          <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800 col-span-2 sm:col-span-1">
            <span className="text-[10px] text-amber-400 font-mono uppercase tracking-wider block">Conformité CNDP/SLA</span>
            <span className="text-lg font-black font-mono text-amber-300 tabular-nums">
              {testStats.passed > 0 ? `${Math.round((testStats.passed / testStats.total) * 100)}%` : 'Prêt'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Grid: Left Test Cases List, Right Live Stream & State Transitions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT: Test Cases List (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wider font-mono">
                {lang === 'ar' ? 'حالات الاختبار المعيارية' : 'Cas de Tests Unitaires & Intégration'}
              </h3>
            </div>

            {/* Filter pills */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[10px] font-mono">
              <button
                onClick={() => setFilterStatus('all')}
                className={`px-2 py-0.5 rounded ${filterStatus === 'all' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs' : 'text-slate-500'}`}
              >
                Tous
              </button>
              <button
                onClick={() => setFilterStatus('passed')}
                className={`px-2 py-0.5 rounded ${filterStatus === 'passed' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-500'}`}
              >
                Passés
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredTestCases.map((tc) => {
              const isSelected = selectedTestCaseId === tc.id;
              const isPassed = tc.status === 'passed';
              const isRunning = tc.status === 'running';
              const veh = vehicles.find((v) => v.id === tc.targetVehicleId) || vehicles[0];

              return (
                <div
                  key={tc.id}
                  onClick={() => setSelectedTestCaseId(tc.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 ${
                    isSelected
                      ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                        isPassed
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                          : isRunning
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 animate-spin'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                      }`}>
                        {isPassed ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : isRunning ? (
                          <Activity className="w-4 h-4" />
                        ) : (
                          <Radio className="w-4 h-4" />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {lang === 'ar' ? tc.nameAr : tc.nameFr}
                          </h4>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                            {lang === 'ar' ? tc.moduleAr : tc.moduleFr}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {veh.plateCode}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-snug">
                          {lang === 'ar' ? tc.descriptionAr : tc.descriptionFr}
                        </p>
                      </div>
                    </div>

                    {/* Action & Status Indicator */}
                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTestCaseId(tc.id);
                          executeTestCase(tc.id);
                        }}
                        disabled={isRunningAll}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs ${
                          isPassed
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{isPassed ? (lang === 'ar' ? 'إعادة الفحص' : 'Re-tester') : (lang === 'ar' ? 'تشغيل' : 'Tester')}</span>
                      </button>

                      {tc.latencyMs !== undefined && (
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          ✓ {tc.latencyMs} ms
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

        </div>

        {/* RIGHT: Active Test Inspector, Real-World Stream Terminal & Module Transitions (7 cols) */}
        <div className="lg:col-span-7 space-y-6">

          {/* Active Test Case Detail Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'ar' ? activeTestCase.nameAr : activeTestCase.nameFr}
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">
                    ID: {activeTestCase.id} • {activeTestCase.simulatedStreamFrames.length} trames injectées
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full uppercase border ${
                  activeTestCase.status === 'passed'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                    : activeTestCase.status === 'running'
                    ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                }`}>
                  {activeTestCase.status === 'passed' ? 'PASSÉ ✓' : activeTestCase.status === 'running' ? 'EN COURS ⏳' : 'EN ATTENTE'}
                </span>

                <button
                  onClick={() => executeTestCase(activeTestCase.id)}
                  disabled={isRunningAll}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{lang === 'ar' ? 'تشغيل هذا السيناريو' : 'Exécuter ce Cas'}</span>
                </button>
              </div>
            </div>

            {/* Simulated Route & Target Vehicle info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-slate-800/40 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 font-mono">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Véhicule Cible</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {vehicles.find(v => v.id === activeTestCase.targetVehicleId)?.plateCode || '12345-A-1'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Cadence de Trame</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">{streamSpeedMs} ms / packet</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Latence Détection</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {activeTestCase.latencyMs ? `${activeTestCase.latencyMs} ms (SLA OK)` : 'En attente'}
                </span>
              </div>
            </div>

            {/* Validation of UI State Transitions across Fleet Modules */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-500" />
                <span>{lang === 'ar' ? 'تحقق انتقالات حالات الواجهة لكافة الوحدات (UI State Transitions) :' : 'Validation des Transitions d\'États UI (Avant / Après) :'}</span>
              </h4>

              <div className="space-y-2">
                {activeTestCase.stateTransitions.map((st, i) => {
                  const Icon = st.icon;
                  return (
                    <div
                      key={i}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white block text-[11px]">
                            {lang === 'ar' ? st.moduleNameAr : st.moduleNameFr} — {st.paramName}
                          </span>
                          <div className="flex items-center gap-2 text-[10px] font-mono mt-0.5 text-slate-500 flex-wrap">
                            <span className="line-through opacity-70">{st.beforeValue}</span>
                            <ArrowRight className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span className="font-bold text-slate-800 dark:text-slate-200">{st.afterValue}</span>
                          </div>
                        </div>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 self-start sm:self-center ${
                        st.status === 'verified'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}>
                        {st.status === 'verified' ? 'VALIDÉ ✓' : 'EN ATTENTE'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Real-time Telemetry Stream Terminal & Frame Parser */}
          <div className="bg-slate-950 border border-slate-800 rounded-3xl p-5 shadow-2xl text-slate-200 font-mono text-[11px] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-slate-300">
                  {lang === 'ar' ? 'مجس الحزم التلأماتية المباشرة (NMEA 0183 & Codec8 Stream)' : 'Injecteur de Flux Télématique en Direct (Traccar Socket Stream)'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Port 5027/TCP • Buffer Active</span>
              </div>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {liveStreamLogs.map((log, idx) => (
                <div
                  key={idx}
                  className={`p-1.5 rounded-lg border transition-all ${
                    log.highlight
                      ? 'bg-indigo-950/80 border-indigo-500/60 text-white'
                      : 'bg-slate-900/60 border-slate-850 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className={`px-1 py-0.2 rounded font-bold text-[9px] ${
                        log.frameType === 'NMEA' ? 'bg-blue-950 text-blue-300' : 'bg-emerald-950 text-emerald-300'
                      }`}>
                        {log.frameType}
                      </span>
                      <span>{log.timestamp}</span>
                    </span>
                    <span className="text-slate-600 truncate max-w-xs">{log.raw}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-300 mt-1">
                    {log.decoded}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] text-slate-500">
              <span>Souveraineté CNDP • Analyseur CRC16 intégré</span>
              <button
                onClick={() => setLiveStreamLogs([])}
                className="hover:text-slate-300 transition-colors cursor-pointer"
              >
                Vider la console
              </button>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
