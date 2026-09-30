import React, { useState } from 'react';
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
  Filter
} from 'lucide-react';
import { Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface DiagnosticTroubleCode {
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

interface MaintenanceTask {
  id: string;
  name: string;
  nameAr: string;
  category: 'engine' | 'brakes' | 'tires' | 'inspection' | 'tax';
  vehiclePlate: string;
  dueKmOrDays: string;
  urgency: 'urgent' | 'warning' | 'ok';
  costEstimateMad: number;
}

interface MaintenanceLog {
  id: string;
  vehiclePlate: string;
  type: string;
  workshopName: string;
  costMad: number;
  date: string;
  invoiceRef: string;
}

interface PredictiveMaintenanceViewProps {
  vehicles: Vehicle[];
  lang: Language;
}

export const PredictiveMaintenanceView: React.FC<PredictiveMaintenanceViewProps> = ({
  vehicles,
  lang,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [isAddInterventionModalOpen, setIsAddInterventionModalOpen] = useState(false);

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

  // Scheduled Maintenance Intervals
  const [maintenanceSchedule, setMaintenanceSchedule] = useState<MaintenanceTask[]>([
    {
      id: 'task-1',
      name: 'Vidange Huile Moteur Synthétique 10W40 & 3 Filtres',
      nameAr: 'تغيير زيت المحرك 10W40 والفلاتر الثلاثة',
      category: 'engine',
      vehiclePlate: '12345-A-1',
      dueKmOrDays: 'Dans 1 200 km',
      urgency: 'urgent',
      costEstimateMad: 2800
    },
    {
      id: 'task-2',
      name: 'Remplacement Plaquettes de Frein Essieu Arrière',
      nameAr: 'استبدال صفائح الفرامل للمحور الخلفي',
      category: 'brakes',
      vehiclePlate: '54321-A-1',
      dueKmOrDays: 'Dans 2 400 km',
      urgency: 'warning',
      costEstimateMad: 1900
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

  // Trigger CAN-Bus diagnostic scan
  const handleRunFullScan = () => {
    setIsScanning(true);
    setScanMessage(lang === 'fr' ? 'Interrogation des calculateurs CAN-Bus sur 19 véhicules...' : 'جارٍ فحص وحدات التحكم الإلكترونية عبر شبكة CAN-Bus...');

    setTimeout(() => {
      setIsScanning(false);
      setScanMessage(
        lang === 'fr'
          ? 'Scan OBD-II achevé avec succès : 19 boîtiers télématiques interrogés, 3 anomalies actives sous surveillance.'
          : 'اكتمل الفحص بنجاح: تم فحص 19 مركبة عبر بروتوكول OBD-II مع 3 تنبيهات فنية نشطة.'
      );
      setTimeout(() => setScanMessage(null), 6000);
    }, 1800);
  };

  const handleResolveDtc = (id: string) => {
    setDtcCodes(prev => prev.map(d => d.id === id ? { ...d, resolved: true } : d));
  };

  const totalMaintenanceBudgetMonth = completedLogs.reduce((acc, l) => acc + l.costMad, 0);

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 dark:text-amber-400">
              <Wrench className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Maintenance Prédictive & Diagnostic Télématique OBD-II' 
                : lang === 'ar' 
                ? 'فاحص الأعطال الذاتي والتنبؤي OBD-II / CAN-Bus' 
                : 'Predictive Maintenance & OBD-II Diagnostics'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Surveillance des codes défauts (DTC), compteurs d\'échéance d\'entretien (vidange, freins) et maîtrise des coûts d\'atelier.'
              : lang === 'ar'
              ? 'قراءة رموز الأعطال التشخيصية (DTC)، وجداول الصيانة الدورية وتتبع نفقات الإصلاح.'
              : 'CAN-Bus Diagnostic Trouble Codes (DTC), maintenance countdowns, and workshop expense monitoring.'}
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
            onClick={() => setIsAddInterventionModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-xs font-bold shadow-md shadow-amber-950/20 border border-amber-500/40 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Enregistrer Entretien' : lang === 'ar' ? '+ تسجيل عملية صيانة' : '+ Log Service'}</span>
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Codes DTC Actifs' : lang === 'ar' ? 'رموز الأعطال المسجلة' : 'Active DTCs'}</span>
            <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-500 dark:text-amber-400 font-mono">
            {dtcCodes.filter(d => !d.resolved).length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            1 {lang === 'fr' ? 'critique (SCR / AdBlue)' : 'حرج'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Santé Globale Flotte' : lang === 'ar' ? 'المؤشر الفني العام' : 'Fleet Health'}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            94.8%
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            {lang === 'fr' ? '16 véhicules conformes' : lang === 'ar' ? '16 مركبة بحالة ممتازة' : '16 units fully compliant'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Dépenses Atelier (Mois)' : lang === 'ar' ? 'مصاريف الصيانة هذا الشهر' : 'Maintenance Cost'}</span>
            <DollarSign className="w-4 h-4 text-purple-500 dark:text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 font-mono">
            {totalMaintenanceBudgetMonth.toLocaleString()} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">MAD</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            2 {lang === 'fr' ? 'interventions facturées' : 'عمليات مسجلة'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Échéances Imminentes' : lang === 'ar' ? 'استحقاقات قريبة' : 'Due Services'}</span>
            <Clock className="w-4 h-4 text-blue-500 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {maintenanceSchedule.filter(t => t.urgency === 'urgent' || t.urgency === 'warning').length}
          </div>
          <div className="text-[11px] text-blue-600 dark:text-blue-400 mt-1">
            {lang === 'fr' ? 'Vidange & Contrôle technique' : 'تغيير الزيت والفحص'}
          </div>
        </div>
      </div>

      {/* Section 1: Active DTC Fault Codes */}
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

      {/* Section 2: Predictive Maintenance Schedule Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Schedule Countdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-5 shadow-xs dark:shadow-2xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              <span>{lang === 'fr' ? 'Échéancier Prédictif des Entretiens' : lang === 'ar' ? 'الجدول التنبؤي لعمليات الصيانة القادمة' : 'Upcoming Maintenance Tasks'}</span>
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Calculé par GPS</span>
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

      {/* Modal: Add Maintenance Intervention */}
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
