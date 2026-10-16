import React, { useState, useMemo } from 'react';
import { 
  Wrench, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  Gauge, 
  Car, 
  FileText, 
  Plus, 
  RefreshCw, 
  Check, 
  X, 
  Activity, 
  DollarSign, 
  Zap,
  ShieldCheck,
  Disc,
  Filter,
  Droplets,
  Bell,
  RotateCcw,
  Sliders,
  Search,
  Truck,
  Info,
  AlertOctagon,
  ArrowRight,
  Sparkles,
  Radio
} from 'lucide-react';
import { Vehicle, AlertNotification } from '../../types/fleet';
import { Language } from '../../i18n/translations';

export interface DiagnosticTroubleCode {
  id: string;
  code: string;
  system: string;
  systemAr: string;
  description: string;
  descriptionAr: string;
  severity: 'critical' | 'warning' | 'info';
  vehiclePlate: string;
  vehicleModel: string;
  dateDetected: string;
  recommendedAction: string;
  recommendedActionAr: string;
  resolved: boolean;
}

export interface MaintenanceTask {
  id: string;
  name: string;
  nameAr: string;
  category: 'engine' | 'brakes' | 'tires' | 'inspection' | 'tax';
  vehiclePlate: string;
  dueKmOrDays: string;
  urgency: 'urgent' | 'warning' | 'ok';
  costEstimateMad: number;
}

export interface MaintenanceLog {
  id: string;
  vehiclePlate: string;
  type: string;
  workshopName: string;
  costMad: number;
  date: string;
  invoiceRef: string;
}

export type OdometerCategory = 'oil' | 'filters' | 'brakes' | 'tires' | 'transmission' | 'general';

export interface OdometerMaintenanceReminder {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  vehicleModel: string;
  title: string;
  titleAr: string;
  category: OdometerCategory;
  intervalKm: number; // e.g. 10,000 km
  lastServiceOdometerKm: number; // e.g. 133,200 km
  nextDueOdometerKm: number; // e.g. 143,200 km
  alertThresholdKm: number; // alert triggered when remaining <= threshold, e.g. 1,000 km
  notes?: string;
  autoRenew: boolean;
  costEstimateMad: number;
  lastAlertSentAt?: string;
}

interface PredictiveMaintenanceViewProps {
  vehicles: Vehicle[];
  lang: Language;
  onTriggerAlert?: (alert: AlertNotification) => void;
}

// Preset templates for quick reminder creation
const ODOMETER_PRESETS = [
  {
    title: 'Vidange Huile Moteur 10W40 Synthétique',
    titleAr: 'تغيير زيت المحرك الاصطناعي 10W40',
    category: 'oil' as OdometerCategory,
    defaultIntervalKm: 10000,
    defaultThresholdKm: 1000,
    costEstimate: 2200,
    icon: Droplets,
    description: 'Remplacement huile et filtre pour lubrification optimale du bloc moteur.'
  },
  {
    title: 'Pack 3 Filtres (Huile, Carburant & Air)',
    titleAr: 'تغيير الفلاتر الثلاثة (زيت، وقود، وهواء)',
    category: 'filters' as OdometerCategory,
    defaultIntervalKm: 20000,
    defaultThresholdKm: 1500,
    costEstimate: 1600,
    icon: Filter,
    description: 'Protection contre le grippage des injecteurs Common Rail et poussières.'
  },
  {
    title: 'Plaquettes & Contrôle Disques de Frein',
    titleAr: 'فحص واستبدال صفائح وديسكات الفرامل',
    category: 'brakes' as OdometerCategory,
    defaultIntervalKm: 30000,
    defaultThresholdKm: 2000,
    costEstimate: 2800,
    icon: Disc,
    description: 'Vérification de l\'épaisseur des garnitures et contrôle purge DOT4.'
  },
  {
    title: 'Permutation des Pneus & Géométrie Train',
    titleAr: 'تدوير الإطارات وضبط موازاة المحاور',
    category: 'tires' as OdometerCategory,
    defaultIntervalKm: 15000,
    defaultThresholdKm: 1000,
    costEstimate: 850,
    icon: Disc,
    description: 'Équilibrage de l\'usure de la gomme pour prolonger la durée de vie.'
  },
  {
    title: 'Vidange Boîte de Vitesses Robotisée & Pont',
    titleAr: 'تغيير زيت علبة السرعات والمحور الخلفي',
    category: 'transmission' as OdometerCategory,
    defaultIntervalKm: 60000,
    defaultThresholdKm: 3000,
    costEstimate: 4500,
    icon: Gauge,
    description: 'Renouvellement fluide ATF et lubrification différentiel lourd.'
  },
  {
    title: 'Kit Courroie de Distribution & Pompe à Eau',
    titleAr: 'استبدال طقم حزام التوزيع ومضخة الماء',
    category: 'general' as OdometerCategory,
    defaultIntervalKm: 100000,
    defaultThresholdKm: 5000,
    costEstimate: 6800,
    icon: Wrench,
    description: 'Maintenance préventive critique contre la rupture moteur.'
  }
];

export const PredictiveMaintenanceView: React.FC<PredictiveMaintenanceViewProps> = ({
  vehicles,
  lang,
  onTriggerAlert,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [isAddInterventionModalOpen, setIsAddInterventionModalOpen] = useState(false);
  const [isAddReminderModalOpen, setIsAddReminderModalOpen] = useState(false);

  // Filter state for Odometer Reminders
  const [reminderStatusFilter, setReminderStatusFilter] = useState<'all' | 'overdue' | 'approaching' | 'ok'>('all');
  const [reminderCategoryFilter, setReminderCategoryFilter] = useState<string>('all');
  const [reminderSearchQuery, setReminderSearchQuery] = useState('');
  const [selectedVehicleFilter, setSelectedVehicleFilter] = useState<string>('all');

  // Active in-app notification toast
  const [activeToastAlert, setActiveToastAlert] = useState<{
    title: string;
    message: string;
    plate: string;
    remainingKm: number;
    severity: 'critical' | 'warning';
  } | null>(null);

  // New Reminder Form State
  const [newReminderVehicleId, setNewReminderVehicleId] = useState<string>(vehicles[0]?.id || 'veh-1');
  const [newReminderTitle, setNewReminderTitle] = useState<string>('Vidange Huile Moteur 10W40 Synthétique');
  const [newReminderCategory, setNewReminderCategory] = useState<OdometerCategory>('oil');
  const [newReminderIntervalKm, setNewReminderIntervalKm] = useState<number>(10000);
  const [newReminderLastServiceKm, setNewReminderLastServiceKm] = useState<number>(vehicles[0]?.odometerKm || 135000);
  const [newReminderThresholdKm, setNewReminderThresholdKm] = useState<number>(1000);
  const [newReminderCostEstimate, setNewReminderCostEstimate] = useState<number>(2200);
  const [newReminderAutoRenew, setNewReminderAutoRenew] = useState<boolean>(true);
  const [newReminderNotes, setNewReminderNotes] = useState<string>('');

  // Service Completion Modal State
  const [completingReminder, setCompletingReminder] = useState<OdometerMaintenanceReminder | null>(null);
  const [completionCost, setCompletionCost] = useState<number>(2200);
  const [completionWorkshop, setCompletionWorkshop] = useState<string>('Atelier Central Bouskoura');
  const [completionInvoiceRef, setCompletionInvoiceRef] = useState<string>('');

  // Audio Chime Synthesizer
  const playAlertChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(784, ctx.currentTime); // G5
      osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.15); // C6
      osc.frequency.setValueAtTime(1318, ctx.currentTime + 0.3); // E6

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch {
      // Audio autoplay policy fallback
    }
  };

  // Active DTC Codes
  const [dtcCodes, setDtcCodes] = useState<DiagnosticTroubleCode[]>([
    {
      id: 'dtc-1',
      code: 'P0128',
      system: 'Gestion Thermique & Refroidissement',
      systemAr: 'نظام التبريد والحرارة',
      description: 'Température du liquide de refroidissement sous le seuil du thermostat',
      descriptionAr: 'حرارة سائل التبريد أقل من حرارة منظم الثرموستات',
      severity: 'warning',
      vehiclePlate: '12345-A-1',
      vehicleModel: 'Volvo FH16 540',
      dateDetected: 'Il y a 3 heures',
      recommendedAction: 'Remplacement de la cartouche thermostat avant long trajet',
      recommendedActionAr: 'استبدال صمام الثرموستات قبل الرحلة الطويلة القادمة',
      resolved: false
    },
    {
      id: 'dtc-2',
      code: 'P204F',
      system: 'Système Dépollution SCR / AdBlue',
      systemAr: 'نظام معالجة العادم والأدبلو',
      description: 'Pression injecteur réducteur AdBlue anormale (Ligne d\'échappement Euro 6)',
      descriptionAr: 'ضغط غير نظامي في حاقن سائل AdBlue بنظام العادم',
      severity: 'critical',
      vehiclePlate: '90123-A-1',
      vehicleModel: 'Scania R450',
      dateDetected: 'Il y a 6 heures',
      recommendedAction: 'Contrôle pompe doseuse et purge du circuit d\'urée',
      recommendedActionAr: 'فحص مضخة الحقن وتنظيف دارة سائل اليوريا',
      resolved: false
    },
    {
      id: 'dtc-3',
      code: 'C0035',
      system: 'Système de Freinage & Capteur ABS',
      systemAr: 'نظام الفرامل ومستشعر ABS',
      description: 'Signal erratique capteur vitesse roue avant gauche',
      descriptionAr: 'إشارة متقطعة من مستشعر سرعة العجلة الأمامية اليسرى',
      severity: 'warning',
      vehiclePlate: '88776-B-6',
      vehicleModel: 'Mercedes Actros 1845',
      dateDetected: 'Hier à 16:30',
      recommendedAction: 'Nettoyage couronne dentée et calage connecteur capteur',
      recommendedActionAr: 'تنظيف مسننات التاج وتثبيت موصل مستشعر السرعة',
      resolved: false
    }
  ]);

  // Initial Odometer Maintenance Reminders
  const [odometerReminders, setOdometerReminders] = useState<OdometerMaintenanceReminder[]>([
    {
      id: 'rem-1',
      vehicleId: 'veh-1',
      vehiclePlate: '12345 | أ | 1',
      vehicleModel: 'Volvo FH16 540',
      title: 'Vidange Huile Moteur 10W40 Synthétique & Filtre',
      titleAr: 'تغيير زيت المحرك الاصطناعي 10W40 وفلتر الزيت',
      category: 'oil',
      intervalKm: 10000,
      lastServiceOdometerKm: 133200,
      nextDueOdometerKm: 143200,
      alertThresholdKm: 1000,
      notes: 'Huile Total Rubia Optima 3100 10W-40 certifiée Volvo VDS-4.5',
      autoRenew: true,
      costEstimateMad: 2400
    },
    {
      id: 'rem-2',
      vehicleId: 'veh-2',
      vehiclePlate: '54321 | أ | 1',
      vehicleModel: 'Renault Trucks T480',
      title: 'Remplacement Filtre à Carburant & Séparateur d\'Eau',
      titleAr: 'استبدال فلتر الوقود وفاصل الماء',
      category: 'filters',
      intervalKm: 20000,
      lastServiceOdometerKm: 78000,
      nextDueOdometerKm: 98000,
      alertThresholdKm: 1500,
      notes: 'Filtration haute pression Common Rail Euro 6',
      autoRenew: true,
      costEstimateMad: 1800
    },
    {
      id: 'rem-3',
      vehicleId: 'veh-3',
      vehiclePlate: '90123 | أ | 1',
      vehicleModel: 'Scania R450 Streamline',
      title: 'Plaquettes de Frein & Disques Essieu Moteur',
      titleAr: 'فحص واستبدال صفائح وديسكات الفرامل',
      category: 'brakes',
      intervalKm: 30000,
      lastServiceOdometerKm: 35000,
      nextDueOdometerKm: 65000,
      alertThresholdKm: 1000,
      notes: 'Contrôle épaisseur garnitures avant convoyage lourd Sud',
      autoRenew: true,
      costEstimateMad: 3200
    },
    {
      id: 'rem-4',
      vehicleId: 'veh-5',
      vehiclePlate: '33445 | ب | 6',
      vehicleModel: 'Mercedes Sprinter 316 CDI',
      title: 'Vidange Moteur & Révision Périodique 10 000 km',
      titleAr: 'تغيير الزيت والفحص الدوري كل 10 آلاف كلم',
      category: 'oil',
      intervalKm: 10000,
      lastServiceOdometerKm: 38500,
      nextDueOdometerKm: 48500,
      alertThresholdKm: 1000,
      notes: 'Distribution locale Grand Casablanca',
      autoRenew: true,
      costEstimateMad: 1400
    },
    {
      id: 'rem-5',
      vehicleId: 'veh-16',
      vehiclePlate: '77890 | ب | 6',
      vehicleModel: 'Peugeot Boxer 335 L3H2',
      title: 'Permutation Pneumatiques & Équilibrage Train',
      titleAr: 'تدوير الإطارات وضبط موازاة العجلات',
      category: 'tires',
      intervalKm: 15000,
      lastServiceOdometerKm: 25000,
      nextDueOdometerKm: 40000,
      alertThresholdKm: 1000,
      notes: 'Vérification usure asymétrique essieu directeur',
      autoRenew: true,
      costEstimateMad: 900
    }
  ]);

  // Scheduled Maintenance Intervals (Legacy list kept for compliance inspections)
  const [maintenanceSchedule, setMaintenanceSchedule] = useState<MaintenanceTask[]>([
    {
      id: 'task-1',
      name: 'Vidange Huile Moteur Synthétique 10W40 & 3 Filtres',
      nameAr: 'تغيير زيت المحرك 10W40 والفلاتر الثلاثة',
      category: 'engine',
      vehiclePlate: '12345-A-1',
      dueKmOrDays: 'Dans 700 km',
      urgency: 'urgent',
      costEstimateMad: 2400
    },
    {
      id: 'task-3',
      name: 'Visite Technique Périodique Obligatoire (CNEH)',
      nameAr: 'الفحص التقني الدوري الإجباري',
      category: 'inspection',
      vehiclePlate: '77654-D-6',
      dueKmOrDays: 'Dans 14 jours',
      urgency: 'warning',
      costEstimateMad: 450
    },
    {
      id: 'task-4',
      name: 'Renouvellement Vignette & Taxe à l\'Essieu 2026',
      nameAr: 'تجديد الضريبة الخصوصية على السيارات',
      category: 'tax',
      vehiclePlate: '88776-B-6',
      dueKmOrDays: 'Dans 42 jours',
      urgency: 'ok',
      costEstimateMad: 3500
    }
  ]);

  // Maintenance Cost Log
  const [completedLogs, setCompletedLogs] = useState<MaintenanceLog[]>([
    {
      id: 'log-1',
      vehiclePlate: '90123-A-1',
      type: 'Grande Révision 100 000 km',
      workshopName: 'Scania Maroc - Succursale Sidi Bernoussi',
      costMad: 8450,
      date: '20/09/2026',
      invoiceRef: 'FAC-SCM-8910'
    },
    {
      id: 'log-2',
      vehiclePlate: '54321-A-1',
      type: 'Remplacement 2 Pneus Directeurs 315/80R22.5',
      workshopName: 'Pneumatiques du Maghreb - Casablanca',
      costMad: 6200,
      date: '16/09/2026',
      invoiceRef: 'FAC-PDM-3021'
    }
  ]);

  // Vehicle lookup map
  const vehicleMap = useMemo(() => {
    const map = new Map<string, Vehicle>();
    vehicles.forEach(v => map.set(v.id, v));
    return map;
  }, [vehicles]);

  // Compute status metrics for all odometer reminders
  const processedReminders = useMemo(() => {
    return odometerReminders.map(reminder => {
      const veh = vehicleMap.get(reminder.vehicleId) || vehicles.find(v => v.plate === reminder.vehiclePlate) || vehicles[0];
      const currentOdometer = veh?.odometerKm ?? 100000;
      const kmSinceLast = Math.max(0, currentOdometer - reminder.lastServiceOdometerKm);
      const remainingKm = reminder.nextDueOdometerKm - currentOdometer;
      const progressPct = Math.min(100, Math.max(0, Math.round((kmSinceLast / reminder.intervalKm) * 100)));

      let status: 'overdue' | 'approaching' | 'ok';
      if (remainingKm <= 0) {
        status = 'overdue';
      } else if (remainingKm <= reminder.alertThresholdKm) {
        status = 'approaching';
      } else {
        status = 'ok';
      }

      return {
        ...reminder,
        currentOdometer,
        kmSinceLast,
        remainingKm,
        progressPct,
        status,
        vehicleDetails: veh
      };
    });
  }, [odometerReminders, vehicles, vehicleMap]);

  // Filtered Reminders
  const filteredReminders = useMemo(() => {
    return processedReminders.filter(item => {
      const matchesStatus = 
        reminderStatusFilter === 'all' || item.status === reminderStatusFilter;
      const matchesCategory = 
        reminderCategoryFilter === 'all' || item.category === reminderCategoryFilter;
      const matchesVehicle = 
        selectedVehicleFilter === 'all' || item.vehicleId === selectedVehicleFilter;
      const matchesSearch = 
        item.title.toLowerCase().includes(reminderSearchQuery.toLowerCase()) ||
        item.vehiclePlate.toLowerCase().includes(reminderSearchQuery.toLowerCase()) ||
        item.vehicleModel.toLowerCase().includes(reminderSearchQuery.toLowerCase());

      return matchesStatus && matchesCategory && matchesVehicle && matchesSearch;
    });
  }, [processedReminders, reminderStatusFilter, reminderCategoryFilter, selectedVehicleFilter, reminderSearchQuery]);

  // KPI calculations
  const overdueCount = processedReminders.filter(r => r.status === 'overdue').length;
  const approachingCount = processedReminders.filter(r => r.status === 'approaching').length;
  const okCount = processedReminders.filter(r => r.status === 'ok').length;

  // Trigger CAN-Bus diagnostic scan
  const handleRunFullScan = () => {
    setIsScanning(true);
    setScanMessage(lang === 'fr' ? 'Interrogation des calculateurs CAN-Bus et relevé kilométrique sur 19 véhicules...' : 'جارٍ فحص وحدات التحكم وقراءة العدادات الكيلومترية لـ 19 مركبة...');

    setTimeout(() => {
      setIsScanning(false);
      setScanMessage(
        lang === 'fr'
          ? `Scan achevé : 19 odomètres synchronisés. ${overdueCount} échéance(s) dépassée(s) et ${approachingCount} rappel(s) imminents sous surveillance.`
          : `اكتمل الفحص: تمت مزامنة 19 عداداً مع ${overdueCount} استحقاق متجاوز و ${approachingCount} تنبيه وشيك.`
      );
      setTimeout(() => setScanMessage(null), 7000);
    }, 1800);
  };

  const handleResolveDtc = (id: string) => {
    setDtcCodes(prev => prev.map(d => d.id === id ? { ...d, resolved: true } : d));
  };

  // Trigger simulated odometer maintenance alert
  const handleTriggerOdometerAlert = (reminder: typeof processedReminders[0]) => {
    playAlertChime();

    const isOverdue = reminder.status === 'overdue';
    const overdueKm = Math.abs(reminder.remainingKm);

    const titleFr = isOverdue
      ? `Alerte Critique : Échéance dépassée pour ${reminder.title}`
      : `Échéance d'Entretien Imminente : ${reminder.title}`;
    const titleAr = isOverdue
      ? `تنبيه عاجل: تم تجاوز مسافة ${reminder.titleAr}`
      : `استحقاق صيانة وشيك: ${reminder.titleAr}`;

    const messageFr = isOverdue
      ? `Le véhicule ${reminder.vehiclePlate} (${reminder.vehicleModel}) a dépassé la limite d'entretien de ${overdueKm.toLocaleString()} km (Odomètre actuel: ${reminder.currentOdometer.toLocaleString()} km / Limite fixée: ${reminder.nextDueOdometerKm.toLocaleString()} km). Passage atelier requis immédiatement.`
      : `Le véhicule ${reminder.vehiclePlate} approche de l'échéance kilométrique. Il reste ${reminder.remainingKm.toLocaleString()} km avant la limite (${reminder.nextDueOdometerKm.toLocaleString()} km). Planifiez l'intervention.`;
    const messageAr = isOverdue
      ? `المركبة ${reminder.vehiclePlate} تجاوزت مسافة الصيانة المحددة بـ ${overdueKm} كم (العداد الحالي: ${reminder.currentOdometer} كم). يجب إدخالها للورشة فوراً.`
      : `المركبة ${reminder.vehiclePlate} تقترب من موعد الصيانة. يتبقى ${reminder.remainingKm} كم قبل بلوغ الحد المقرر.`;

    // Local Toast Alert
    setActiveToastAlert({
      title: titleFr,
      message: messageFr,
      plate: reminder.vehiclePlate,
      remainingKm: reminder.remainingKm,
      severity: isOverdue ? 'critical' : 'warning'
    });

    setTimeout(() => {
      setActiveToastAlert(null);
    }, 7000);

    // Dispatch global system alert if handler provided
    if (onTriggerAlert) {
      const alertNotif: AlertNotification = {
        id: `alt-maint-${Date.now()}`,
        type: 'maintenance_due',
        severity: isOverdue ? 'critical' : 'warning',
        vehicleId: reminder.vehicleId,
        vehiclePlate: reminder.vehiclePlate,
        title: titleFr,
        titleAr: titleAr,
        message: messageFr,
        messageAr: messageAr,
        timestamp: "À l'instant",
        latitude: reminder.vehicleDetails?.latitude || 33.5731,
        longitude: reminder.vehicleDetails?.longitude || -7.5898,
        acknowledged: false,
        threshold: `${reminder.intervalKm.toLocaleString()} km`
      };
      onTriggerAlert(alertNotif);
    }
  };

  // Complete maintenance service: resets odometer cycle and logs invoice
  const handleConfirmCompleteService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingReminder) return;

    const veh = vehicleMap.get(completingReminder.vehicleId) || vehicles[0];
    const currentKm = veh?.odometerKm || completingReminder.nextDueOdometerKm;
    const nextOdometer = currentKm + completingReminder.intervalKm;

    // Update reminder in state
    setOdometerReminders(prev => prev.map(r => {
      if (r.id === completingReminder.id) {
        return {
          ...r,
          lastServiceOdometerKm: currentKm,
          nextDueOdometerKm: nextOdometer
        };
      }
      return r;
    }));

    // Add log to completed invoices
    const newLog: MaintenanceLog = {
      id: `log-${Date.now()}`,
      vehiclePlate: completingReminder.vehiclePlate,
      type: completingReminder.title,
      workshopName: completionWorkshop || 'Atelier Central Flotte',
      costMad: Number(completionCost) || completingReminder.costEstimateMad,
      date: new Date().toLocaleDateString('fr-FR'),
      invoiceRef: completionInvoiceRef || `FAC-${Date.now().toString().slice(-4)}`
    };
    setCompletedLogs(prev => [newLog, ...prev]);

    setCompletingReminder(null);
    alert(lang === 'fr' 
      ? `Entretien validé avec succès ! Le compteur a été remis à zéro pour un prochain cycle à ${nextOdometer.toLocaleString()} km.` 
      : 'تم تسجيل الصيانة بنجاح وإعادة ضبط العداد للدورة القادمة.');
  };

  // Create new odometer reminder
  const handleCreateNewReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const veh = vehicleMap.get(newReminderVehicleId) || vehicles[0];
    const lastKm = Number(newReminderLastServiceKm) || veh.odometerKm;
    const interval = Number(newReminderIntervalKm) || 10000;
    const nextDue = lastKm + interval;

    const newReminder: OdometerMaintenanceReminder = {
      id: `rem-${Date.now()}`,
      vehicleId: veh.id,
      vehiclePlate: veh.plate,
      vehicleModel: `${veh.brand} ${veh.model}`,
      title: newReminderTitle,
      titleAr: `تذكير: ${newReminderTitle}`,
      category: newReminderCategory,
      intervalKm: interval,
      lastServiceOdometerKm: lastKm,
      nextDueOdometerKm: nextDue,
      alertThresholdKm: Number(newReminderThresholdKm) || 1000,
      notes: newReminderNotes,
      autoRenew: newReminderAutoRenew,
      costEstimateMad: Number(newReminderCostEstimate) || 2000
    };

    setOdometerReminders(prev => [newReminder, ...prev]);
    setIsAddReminderModalOpen(false);
  };

  // Delete reminder
  const handleDeleteReminder = (id: string, title: string) => {
    if (window.confirm(lang === 'fr' ? `Supprimer le rappel "${title}" ?` : `هل أنت متأكد من حذف التذكير "${title}"؟`)) {
      setOdometerReminders(prev => prev.filter(r => r.id !== id));
    }
  };

  const totalMaintenanceBudgetMonth = completedLogs.reduce((acc, l) => acc + l.costMad, 0);

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      
      {/* Real-time Notification Toast for Odometer Threshold Breaches */}
      {activeToastAlert && (
        <div className="fixed top-5 end-5 z-50 animate-in slide-in-from-top-4 fade-in duration-300 max-w-md w-full">
          <div className={`p-4 rounded-2xl shadow-2xl border-2 text-white flex items-start justify-between gap-3 ${
            activeToastAlert.severity === 'critical'
              ? 'bg-rose-600 border-rose-400'
              : 'bg-amber-600 border-amber-400'
          }`}>
            <div className="flex items-start gap-3">
              <div className="p-2 bg-white/20 rounded-xl mt-0.5">
                <AlertOctagon className="w-5 h-5 animate-pulse text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm tracking-wide">
                    {activeToastAlert.severity === 'critical' ? 'ÉCHÉANCE DÉPASSÉE' : 'RAPPEL KILOMÉTRIQUE'}
                  </span>
                  <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono">ODOMÈTRE</span>
                </div>
                <div className="text-xs font-semibold mt-1 text-white">
                  {activeToastAlert.title}
                </div>
                <div className="text-[11px] text-white/90 mt-1">
                  {activeToastAlert.message}
                </div>
              </div>
            </div>
            <button
              onClick={() => setActiveToastAlert(null)}
              className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 dark:text-amber-400">
              <Wrench className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Maintenance Prédictive & Rappels Kilométriques Odomètre' 
                : lang === 'ar' 
                ? 'الصيانة التنبؤية والتذكير الكيلومتري بالعداد' 
                : 'Predictive Maintenance & Odometer Reminders'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Configurez des rappels périodiques par kilométrage (ex: vidange tous les 10 000 km), recevez des alertes à l\'approche de la limite et suivez l\'usure réelle par CAN-Bus.'
              : lang === 'ar'
              ? 'ضبط مواعيد الصيانة الدورية حسب المسافة المقطوعة (تغيير الزيت كل 10 آلاف كلم)، مع تنبيهات استباقية عند الاقتراب من الحد المقرر.'
              : 'Set odometer-based maintenance cycles (e.g. oil change every 10,000 km), receive alerts when approaching limits, and track vehicle wear.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleRunFullScan}
            disabled={isScanning}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-500 dark:text-amber-400 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? (lang === 'fr' ? 'Scan en cours...' : 'جارٍ الفحص...') : (lang === 'fr' ? 'Lancer Scan CAN-Bus' : 'فحص شامل عبر OBD-II')}</span>
          </button>

          <button
            onClick={() => setIsAddReminderModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-md shadow-emerald-950/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Nouveau Rappel Kilométrique' : lang === 'ar' ? '+ تذكير كيلومتري جديد' : '+ New Odometer Reminder'}</span>
          </button>

          <button
            onClick={() => setIsAddInterventionModalOpen(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>{lang === 'fr' ? 'Facture Atelier' : lang === 'ar' ? 'فاتورة صيانة' : 'Log Invoice'}</span>
          </button>
        </div>
      </div>

      {/* Scan Feedback Banner */}
      {scanMessage && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2 shadow-sm animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
          <span>{scanMessage}</span>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Active DTCs */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Codes DTC OBD-II' : 'رموز الأعطال'}</span>
            <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-500 dark:text-amber-400 font-mono">
            {dtcCodes.filter(d => !d.resolved).length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr' ? '1 anomalie critique active' : '1 حرج'}
          </div>
        </div>

        {/* Overdue Odometer Reminders */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Échéances Dépassées' : 'استحقاقات متجاوزة'}</span>
            <AlertOctagon className="w-4 h-4 text-rose-500 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono">
            {overdueCount}
          </div>
          <div className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1 font-semibold">
            {lang === 'fr' ? 'Passage atelier urgent requis' : 'دخول الورشة فوراً'}
          </div>
        </div>

        {/* Approaching Threshold */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Approche de la Limite' : 'اقتراب الموعد المحدد'}</span>
            <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            {approachingCount}
          </div>
          <div className="text-[11px] text-amber-600/90 dark:text-amber-400/90 mt-1 font-semibold">
            {lang === 'fr' ? 'Alerte dès seuil atteint' : 'تنبيه استباقي مفعل'}
          </div>
        </div>

        {/* Total Reminders Managed */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Cycles sous Surveillance' : 'دورات الصيانة النشطة'}</span>
            <Gauge className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {odometerReminders.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {okCount} {lang === 'fr' ? 'véhicules conformes' : 'حالة ممتازة'}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* MODULE PRINCIPAL : RAPPELS D'ENTRETIEN PAR ODOMÈTRE       */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 lg:p-6 shadow-md space-y-5">
        
        {/* Module Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <Gauge className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Rappels d\'Entretien par Kilométrage Odomètre' : 'تذكيرات الصيانة الدورية حسب عداد الكيلومترات'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-mono">
                  AUTO-ALERT
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'fr'
                  ? 'Suivi précis de l\'usure : le système compare le kilométrage réel remonté par GPS/CAN-Bus et déclenche une alerte sonore et visuelle à l\'approche de la limite.'
                  : 'مراقبة ذكية للمسافة المقطوعة مع إرسال إشعارات فورية وتنبيهات صوتية عند الاقتراب من عتبة الصيانة.'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsAddReminderModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-all cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Ajouter un Rappel' : '+ إضافة تذكير'}</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col lg:flex-row items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 text-xs">
          {/* Search */}
          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={reminderSearchQuery}
              onChange={(e) => setReminderSearchQuery(e.target.value)}
              placeholder={lang === 'fr' ? 'Rechercher matricule, intervention...' : 'بحث عن لوحة، نوع الصيانة...'}
              className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Status Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto">
            <button
              onClick={() => setReminderStatusFilter('all')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer text-[11px] whitespace-nowrap ${
                reminderStatusFilter === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {lang === 'fr' ? 'Tous' : 'الكل'} ({processedReminders.length})
            </button>
            <button
              onClick={() => setReminderStatusFilter('overdue')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer text-[11px] whitespace-nowrap ${
                reminderStatusFilter === 'overdue'
                  ? 'bg-rose-600 text-white'
                  : 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50'
              }`}
            >
              🚨 {lang === 'fr' ? 'Dépassés' : 'متجاوز'} ({overdueCount})
            </button>
            <button
              onClick={() => setReminderStatusFilter('approaching')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer text-[11px] whitespace-nowrap ${
                reminderStatusFilter === 'approaching'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 hover:bg-amber-50'
              }`}
            >
              ⚠️ {lang === 'fr' ? 'Échéance Proche' : 'قريب'} ({approachingCount})
            </button>
            <button
              onClick={() => setReminderStatusFilter('ok')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer text-[11px] whitespace-nowrap ${
                reminderStatusFilter === 'ok'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50'
              }`}
            >
              ✅ {lang === 'fr' ? 'Conformes' : 'مطابق'} ({okCount})
            </button>
          </div>

          {/* Vehicle Dropdown */}
          <select
            value={selectedVehicleFilter}
            onChange={(e) => setSelectedVehicleFilter(e.target.value)}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-800 dark:text-slate-200 font-mono text-xs focus:outline-none w-full lg:w-auto cursor-pointer"
          >
            <option value="all">{lang === 'fr' ? 'Tous les véhicules' : 'جميع المركبات'}</option>
            {vehicles.map(v => (
              <option key={v.id} value={v.id}>{v.plate} — {v.brand} ({v.odometerKm.toLocaleString()} km)</option>
            ))}
          </select>
        </div>

        {/* Reminders Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredReminders.map(reminder => {
            const isOverdue = reminder.status === 'overdue';
            const isApproaching = reminder.status === 'approaching';

            return (
              <div
                key={reminder.id}
                className={`rounded-2xl border p-4.5 transition-all flex flex-col justify-between shadow-xs relative ${
                  isOverdue
                    ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-500/20'
                    : isApproaching
                    ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  {/* Top Row: Plate & Status Badge */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs bg-slate-900 dark:bg-slate-800 text-white px-2 py-0.5 rounded-lg border border-slate-700 shadow-2xs">
                          {reminder.vehiclePlate}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                          {reminder.vehicleModel}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-1.5 flex items-center gap-1.5">
                        <span>{lang === 'ar' ? reminder.titleAr : reminder.title}</span>
                      </h4>
                    </div>

                    {/* Status Pill */}
                    <div>
                      {isOverdue ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-600 text-white animate-pulse shadow-sm">
                          <AlertOctagon className="w-3 h-3" />
                          <span>DÉPASSÉ (+{Math.abs(reminder.remainingKm).toLocaleString()} km)</span>
                        </span>
                      ) : isApproaching ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-500 text-white shadow-sm">
                          <Clock className="w-3 h-3" />
                          <span>RESTE {reminder.remainingKm.toLocaleString()} KM</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>CONFORME ({reminder.remainingKm.toLocaleString()} km)</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar & Mileage Visual */}
                  <div className="space-y-1.5 my-3.5 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800/80">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-500 text-[11px]">
                        {lang === 'fr' ? 'Odomètre actuel :' : 'العداد الحالي :'}
                      </span>
                      <strong className="text-slate-900 dark:text-white">
                        {reminder.currentOdometer.toLocaleString()} km
                      </strong>
                    </div>

                    {/* Visual Progress Bar */}
                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden relative">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          isOverdue 
                            ? 'bg-rose-600' 
                            : isApproaching 
                            ? 'bg-gradient-to-r from-amber-500 to-orange-500' 
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, reminder.progressPct)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>Précédente : {reminder.lastServiceOdometerKm.toLocaleString()} km</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        Limite : {reminder.nextDueOdometerKm.toLocaleString()} km
                      </span>
                    </div>
                  </div>

                  {/* Rule details */}
                  <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-mono mb-3">
                    <div className="bg-slate-100/60 dark:bg-slate-800/60 p-1.5 rounded-lg flex items-center justify-between">
                      <span>Intervalle :</span>
                      <strong className="text-slate-800 dark:text-slate-200">Tous les {reminder.intervalKm.toLocaleString()} km</strong>
                    </div>
                    <div className="bg-slate-100/60 dark:bg-slate-800/60 p-1.5 rounded-lg flex items-center justify-between">
                      <span>Alerte avant :</span>
                      <strong className="text-amber-600 dark:text-amber-400">{reminder.alertThresholdKm.toLocaleString()} km</strong>
                    </div>
                  </div>

                  {reminder.notes && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 italic line-clamp-1 mb-2">
                      💡 {reminder.notes}
                    </p>
                  )}
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  {/* Mark as Completed / Reset button */}
                  <button
                    onClick={() => {
                      setCompletingReminder(reminder);
                      setCompletionCost(reminder.costEstimateMad);
                      setCompletionWorkshop('Atelier Central Bouskoura');
                      setCompletionInvoiceRef(`FAC-${Date.now().toString().slice(-4)}`);
                    }}
                    className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 transition-all cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'fr' ? 'Service Réalisé' : 'تسجيل الإنجاز'}</span>
                  </button>

                  {/* Simulation / Trigger Alert Button */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleTriggerOdometerAlert(reminder)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 text-[11px] font-bold cursor-pointer transition-all hover:scale-105"
                      title={lang === 'fr' ? 'Déclencher l\'alerte kilométrique en direct' : 'محاكاة التنبيه الكيلومتري'}
                    >
                      <Radio className="w-3 h-3 text-rose-600 animate-pulse" />
                      <span>{lang === 'fr' ? 'Tester Alerte' : 'اختبار'}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteReminder(reminder.id, reminder.title)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      title="Supprimer ce rappel"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredReminders.length === 0 && (
            <div className="col-span-full py-10 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 space-y-2">
              <Gauge className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs text-slate-500">
                {lang === 'fr' ? 'Aucun rappel kilométrique ne correspond aux filtres sélectionnés.' : 'لا توجد تذكيرات مطابقة للبحث.'}
              </p>
              <button
                onClick={() => {
                  setReminderStatusFilter('all');
                  setReminderCategoryFilter('all');
                  setSelectedVehicleFilter('all');
                  setReminderSearchQuery('');
                }}
                className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
              >
                {lang === 'fr' ? 'Réinitialiser les filtres' : 'إعادة ضبط الفلاتر'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 2: CODES DÉFAUTS CAN-BUS OBD-II                   */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs dark:shadow-2xl space-y-3">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              {lang === 'fr' ? 'Codes Défauts Actifs (DTC OBD-II) Détectés par Télématique' : lang === 'ar' ? 'رموز الأعطال الإلكترونية النشطة المرصودة عبر أجهزة التتبع' : 'Active OBD-II Diagnostic Trouble Codes'}
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {dtcCodes.filter(d => !d.resolved).length} {lang === 'fr' ? 'anomalies actives' : 'أعطال نشطة'}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 px-4 pb-2">
          {dtcCodes.map((dtc) => (
            <div key={dtc.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 border border-slate-200 dark:border-slate-700">
                    {dtc.code}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {lang === 'ar' ? dtc.systemAr : dtc.system}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    ({dtc.vehiclePlate} — {dtc.vehicleModel})
                  </span>
                  <span className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${
                    dtc.severity === 'critical' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                  }`}>
                    {dtc.severity === 'critical' ? (lang === 'fr' ? 'CRITIQUE' : 'حرج') : (lang === 'fr' ? 'AVERTISSEMENT' : 'تحذير')}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                  {lang === 'ar' ? dtc.descriptionAr : dtc.description}
                </p>
                <p className="text-emerald-600 dark:text-emerald-400 text-[11px] font-medium flex items-center gap-1">
                  <span>💡 {lang === 'fr' ? 'Action préconisée :' : 'الإجراء الموصى به :'}</span>
                  <span>{lang === 'ar' ? dtc.recommendedActionAr : dtc.recommendedAction}</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">{dtc.dateDetected}</span>
                {!dtc.resolved ? (
                  <button
                    onClick={() => handleResolveDtc(dtc.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px] border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    <span>{lang === 'fr' ? 'Acquitter DTC' : 'معالجة العطل'}</span>
                  </button>
                ) : (
                  <span className="text-slate-500 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{lang === 'fr' ? 'Résolu' : 'تم الإصلاح'}</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 3: CALENDRIER CNEH & FACTURES ATELIER             */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Compliance Tasks */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-5 shadow-xs dark:shadow-2xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span>{lang === 'fr' ? 'Visites Techniques & Conformités Légales' : 'الفحص التقني والوثائق القانونية'}</span>
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">CNDP & CNEH</span>
          </div>

          <div className="space-y-2.5">
            {maintenanceSchedule.map((task) => (
              <div key={task.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{task.vehiclePlate}</span>
                    <span className={`px-2 py-0.2 rounded text-[10px] font-bold ${
                      task.urgency === 'urgent' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : task.urgency === 'warning' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {task.dueKmOrDays}
                    </span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300 font-medium">
                    {lang === 'ar' ? task.nameAr : task.name}
                  </div>
                </div>

                <div className="text-end">
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 block">
                    ~{task.costEstimateMad} MAD
                  </span>
                  <span className="text-[10px] text-slate-500">Estimé</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Workshop Invoices History */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-5 shadow-xs dark:shadow-2xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-purple-500 dark:text-purple-400" />
              <span>{lang === 'fr' ? 'Historique des Interventions Facturées' : lang === 'ar' ? 'سجل فواتير الصيانة المنجزة' : 'Completed Maintenance Invoices'}</span>
            </h3>
            <span className="text-[11px] text-purple-600 dark:text-purple-400 font-mono font-bold">{totalMaintenanceBudgetMonth.toLocaleString()} MAD</span>
          </div>

          <div className="space-y-2.5">
            {completedLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{log.vehiclePlate}</span>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{log.invoiceRef}</span>
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{log.type}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{log.workshopName} • {log.date}</div>
                </div>

                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                  {log.costMad.toLocaleString()} MAD
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* MODAL 1: NOUVEAU RAPPEL KILOMÉTRIQUE                      */}
      {/* ========================================================= */}
      {isAddReminderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <Gauge className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'fr' ? 'Définir un Rappel d\'Entretien par Odomètre' : 'إعداد تذكير صيانة بالعداد الكيلومتري'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'fr' ? 'Programmation basée sur la distance kilométrique totale parcourue' : 'جدولة الصيانة حسب إجمالي الكيلومترات'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsAddReminderModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Presets Shortcuts */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                {lang === 'fr' ? 'Préréglages d\'Interventions Rapides :' : 'قوالب سريعة :'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ODOMETER_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setNewReminderTitle(p.title);
                      setNewReminderCategory(p.category);
                      setNewReminderIntervalKm(p.defaultIntervalKm);
                      setNewReminderThresholdKm(p.defaultThresholdKm);
                      setNewReminderCostEstimate(p.costEstimate);
                      setNewReminderNotes(p.description);
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50/50 text-start transition-all cursor-pointer group"
                  >
                    <div className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 line-clamp-1">
                      {p.title.split(' ')[0]} {p.title.split(' ')[1] || ''}
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold mt-0.5">
                      Tous les {p.defaultIntervalKm.toLocaleString()} km
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCreateNewReminder} className="space-y-4 text-xs pt-2">
              {/* Vehicle Selection */}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Véhicule concerné *' : 'المركبة المستهدفة *'}
                </label>
                <select
                  value={newReminderVehicleId}
                  onChange={(e) => {
                    setNewReminderVehicleId(e.target.value);
                    const selected = vehicles.find(v => v.id === e.target.value);
                    if (selected) {
                      setNewReminderLastServiceKm(selected.odometerKm);
                    }
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} (Odomètre actuel : {v.odometerKm.toLocaleString()} km)
                    </option>
                  ))}
                </select>
              </div>

              {/* Title & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Intitulé de l\'intervention *' : 'نوع الصيانة *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newReminderTitle}
                    onChange={(e) => setNewReminderTitle(e.target.value)}
                    placeholder="Ex: Vidange moteur synthétique 10W40"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Catégorie de composant' : 'تصنيف القطعة'}
                  </label>
                  <select
                    value={newReminderCategory}
                    onChange={(e) => setNewReminderCategory(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="oil">🛢️ Vidange Huile Moteur</option>
                    <option value="filters">⛽ Filtres (Gazole, Huile, Air)</option>
                    <option value="brakes">🛑 Freinage (Plaquettes & Disques)</option>
                    <option value="tires">🛞 Pneumatiques & Train</option>
                    <option value="transmission">⚙️ Boîte de vitesses & Pont</option>
                    <option value="general">🔧 Moteur & Distribution Générale</option>
                  </select>
                </div>
              </div>

              {/* Interval & Last Service Km */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Intervalle Récurrent (km) *' : 'المسافة الدورية (كم) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1000"
                    step="500"
                    value={newReminderIntervalKm}
                    onChange={(e) => setNewReminderIntervalKm(Number(e.target.value))}
                    placeholder="10000"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Ex: 10 000 km pour vidange</span>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Dernier entretien fait à (km) *' : 'آخر صيانة عند (كم) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newReminderLastServiceKm}
                    onChange={(e) => setNewReminderLastServiceKm(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Kilométrage de référence</span>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Seuil d\'Alerte Avancée (km)' : 'تنبيه استباقي قبل (كم)'}
                  </label>
                  <select
                    value={newReminderThresholdKm}
                    onChange={(e) => setNewReminderThresholdKm(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="500">500 km avant</option>
                    <option value="1000">1 000 km avant (Recommandé)</option>
                    <option value="1500">1 500 km avant</option>
                    <option value="2000">2 000 km avant</option>
                    <option value="3000">3 000 km avant</option>
                  </select>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 block">Alerte envoyée avant limite</span>
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                <div>
                  <span className="text-emerald-800 dark:text-emerald-300 font-bold block">
                    Calcul automatique de l'échéance :
                  </span>
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                    {newReminderLastServiceKm.toLocaleString()} + {newReminderIntervalKm.toLocaleString()} = <strong>{(newReminderLastServiceKm + newReminderIntervalKm).toLocaleString()} km</strong>
                  </span>
                </div>
                <div className="text-end font-mono">
                  <span className="text-[10px] text-slate-500 block">Alerte déclenchée à</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {(newReminderLastServiceKm + newReminderIntervalKm - newReminderThresholdKm).toLocaleString()} km
                  </span>
                </div>
              </div>

              {/* Auto-renew checkbox */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="autoRenew"
                  checked={newReminderAutoRenew}
                  onChange={(e) => setNewReminderAutoRenew(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="autoRenew" className="text-slate-700 dark:text-slate-300 cursor-pointer font-medium">
                  {lang === 'fr' 
                    ? 'Répéter automatiquement à chaque cycle (dès validation d\'une vidange, le prochain cycle de 10 000 km est programmé)' 
                    : 'تجديد الدورة تلقائياً عند إتمام الصيانة'}
                </label>
              </div>

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddReminderModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer font-medium"
                >
                  {lang === 'fr' ? 'Annuler' : 'إلغاء'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow-md transition-all"
                >
                  {lang === 'fr' ? 'Créer le Rappel' : 'حفظ التذكير'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: CONFIRMER INTERVENTION & REMISE À ZÉRO DU CYCLE  */}
      {/* ========================================================= */}
      {completingReminder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'fr' ? 'Validation de l\'Intervention & Remise à Zéro' : 'تأكيد إنجاز الصيانة وإعادة ضبط الدورة'}
                  </h3>
                  <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                    {completingReminder.vehiclePlate}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setCompletingReminder(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">{completingReminder.title}</div>
              <div className="text-slate-500">
                L'odomètre actuel sera enregistré comme nouvelle référence de départ pour le prochain cycle de {completingReminder.intervalKm.toLocaleString()} km.
              </div>
            </div>

            <form onSubmit={handleConfirmCompleteService} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Atelier / Garage d'intervention *
                </label>
                <input
                  type="text"
                  required
                  value={completionWorkshop}
                  onChange={(e) => setCompletionWorkshop(e.target.value)}
                  placeholder="Ex: Scania Sidi Bernoussi, Atelier Central..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Coût Réel (MAD) *
                  </label>
                  <input
                    type="number"
                    required
                    value={completionCost}
                    onChange={(e) => setCompletionCost(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Réf. Facture / Bon
                  </label>
                  <input
                    type="text"
                    value={completionInvoiceRef}
                    onChange={(e) => setCompletionInvoiceRef(e.target.value)}
                    placeholder="FAC-2026-081"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCompletingReminder(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer font-medium"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow-md"
                >
                  Valider & Réinitialiser Cycle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: ENREGISTRER UNE FACTURE D'ENTRETIEN             */}
      {/* ========================================================= */}
      {isAddInterventionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  <Wrench className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Enregistrer une Intervention d\'Entretien' : 'تسجيل عملية صيانة جديدة'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddInterventionModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setIsAddInterventionModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Véhicule concerné *</label>
                <select className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono cursor-pointer">
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>{v.plate} — {v.brand} {v.model}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Nature de l'intervention *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Vidange moteur, Remplacement plaquettes de frein..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Garage / Atelier *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Scania Sidi Bernoussi"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Coût Total (MAD) *</label>
                  <input
                    type="number"
                    required
                    placeholder="2500"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddInterventionModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer font-medium"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold cursor-pointer shadow-md"
                >
                  Enregistrer l'Intervention
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
