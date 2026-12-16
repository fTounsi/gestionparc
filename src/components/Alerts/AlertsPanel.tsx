import React, { useState } from 'react';
import { 
  ShieldAlert, 
  MapPin, 
  Gauge, 
  Clock, 
  Check, 
  AlertTriangle, 
  Layers, 
  Sliders, 
  Bell, 
  ShieldCheck,
  CheckCircle2,
  AlertOctagon,
  BatteryWarning,
  PowerOff,
  BellRing,
  Volume2,
  Sparkles,
  Wrench
} from 'lucide-react';
import { AlertNotification, GeofenceZone, UserRole } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';

interface AlertsPanelProps {
  alerts: AlertNotification[];
  geofences: GeofenceZone[];
  currentRole: UserRole;
  lang: Language;
  onAcknowledgeAlert: (id: string) => void;
  onViewVehicleOnMap: (vehicleId: string) => void;
  notificationPermission?: NotificationPermission;
  onRequestNotificationPermission?: () => void;
  onTriggerTestAlert?: () => void;
}

export const AlertsPanel: React.FC<AlertsPanelProps> = ({
  alerts,
  geofences,
  currentRole,
  lang,
  onAcknowledgeAlert,
  onViewVehicleOnMap,
  notificationPermission,
  onRequestNotificationPermission,
  onTriggerTestAlert,
}) => {
  const t = translations[lang];

  const [activeSubTab, setActiveSubTab] = useState<'alerts' | 'geofences' | 'rules'>('alerts');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning'>('all');
  const [rulesSavedNotice, setRulesSavedNotice] = useState(false);

  // Configurable rules state (Admin) persisted in localStorage
  const [speedThreshold, setSpeedThreshold] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('flottemaestro_rules_v1');
      if (saved) return JSON.parse(saved).speedThreshold ?? 100;
    } catch {}
    return 100;
  });
  const [serviceHourStart, setServiceHourStart] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('flottemaestro_rules_v1');
      if (saved) return JSON.parse(saved).serviceHourStart ?? '07:30';
    } catch {}
    return '07:30';
  });
  const [serviceHourEnd, setServiceHourEnd] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('flottemaestro_rules_v1');
      if (saved) return JSON.parse(saved).serviceHourEnd ?? '18:30';
    } catch {}
    return '18:30';
  });
  const [idleStopLimitMin, setIdleStopLimitMin] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('flottemaestro_rules_v1');
      if (saved) return JSON.parse(saved).idleStopLimitMin ?? 30;
    } catch {}
    return 30;
  });

  const handleSaveRules = () => {
    try {
      localStorage.setItem(
        'flottemaestro_rules_v1',
        JSON.stringify({
          speedThreshold,
          serviceHourStart,
          serviceHourEnd,
          idleStopLimitMin,
        })
      );
      setRulesSavedNotice(true);
      setTimeout(() => setRulesSavedNotice(false), 3500);
    } catch {}
  };

  const handleAcknowledgeAll = () => {
    alerts.forEach((a) => {
      if (!a.acknowledged) {
        onAcknowledgeAlert(a.id);
      }
    });
  };

  const filteredAlerts = alerts.filter((a) => {
    if (severityFilter === 'all') return true;
    return a.severity === severityFilter;
  });

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'overspeed': return <Gauge className="w-4 h-4 text-rose-400" />;
      case 'geofence_exit': return <AlertOctagon className="w-4 h-4 text-rose-400" />;
      case 'off_hours': return <Clock className="w-4 h-4 text-amber-400" />;
      case 'prolonged_stop': return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'power_cut': return <PowerOff className="w-4 h-4 text-rose-400" />;
      case 'maintenance_due': return <Wrench className="w-4 h-4 text-amber-400" />;
      default: return <Bell className="w-4 h-4 text-emerald-400" />;
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-rose-500 dark:text-rose-400" />
            <span>{t.geofencesTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.geofencesSubtitle}
          </p>
        </div>

        {/* Sub-tabs switcher */}
        <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs shadow-2xs">
          <button
            onClick={() => setActiveSubTab('alerts')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeSubTab === 'alerts' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.activeAlertsFeed} ({alerts.filter(a => !a.acknowledged).length})
          </button>
          <button
            onClick={() => setActiveSubTab('geofences')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
              activeSubTab === 'geofences' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'Périmètres Géofencing' : 'النطاقات الجغرافية'} ({geofences.length})
          </button>
          {currentRole === 'admin' && (
            <button
              onClick={() => setActiveSubTab('rules')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                activeSubTab === 'rules' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'fr' ? 'Règles de Détection' : 'قواعد الرصد والإنذار'}
            </button>
          )}
        </div>
      </div>

      {/* SubTab 1: Alerts List */}
      {activeSubTab === 'alerts' && (
        <div className="space-y-4">
          {/* Browser Notifications Control Strip */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm dark:shadow-md">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                notificationPermission === 'granted'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
              }`}>
                <BellRing className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'إشعارات المتصفح في الخلفية' : 'Notifications Bureau & Arrière-plan'}
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                    notificationPermission === 'granted'
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : notificationPermission === 'denied'
                      ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                  }`}>
                    {notificationPermission === 'granted'
                      ? (lang === 'ar' ? 'مفعلة ✅' : 'Actif • Autorisé')
                      : notificationPermission === 'denied'
                      ? (lang === 'ar' ? 'محظورة في المتصفح' : 'Bloqué par le navigateur')
                      : (lang === 'ar' ? 'في انتظار الإذن' : 'En attente d\'autorisation')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'ar'
                    ? 'يتم إصدار رنين صوتي وإشعار نظام فوري عند وقوع أحداث طارئة (سرقة، كسر نطاق، سحب وقود) حتى عند تصغير النافذة.'
                    : 'Alerte sonore et notification système native en cas de vol, franchissement de zone ou siphonnage même si l\'onglet est minimisé.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {notificationPermission !== 'granted' && onRequestNotificationPermission && (
                <button
                  type="button"
                  onClick={onRequestNotificationPermission}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تفعيل الإشعارات' : 'Autoriser les alertes'}</span>
                </button>
              )}

              {alerts.some((a) => !a.acknowledged) && (
                <button
                  type="button"
                  onClick={handleAcknowledgeAll}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar' ? 'تأكيد قراءة الكل' : 'Tout acquitter'} (
                    {alerts.filter((a) => !a.acknowledged).length})
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs shadow-2xs">
            <span className="text-slate-500 dark:text-slate-400 text-[11px] font-medium ms-1">
              {lang === 'fr' ? 'Filtrer par sévérité :' : 'تصفية حسب الأهمية:'}
            </span>
            <button
              onClick={() => setSeverityFilter('all')}
              className={`px-2.5 py-1 rounded-lg ${
                severityFilter === 'all' ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'fr' ? 'Toutes' : 'الكل'} ({alerts.length})
            </button>
            <button
              onClick={() => setSeverityFilter('critical')}
              className={`px-2.5 py-1 rounded-lg ${
                severityFilter === 'critical' ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 font-bold border border-rose-300 dark:border-rose-700' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.criticalSeverity} ({alerts.filter(a => a.severity === 'critical').length})
            </button>
            <button
              onClick={() => setSeverityFilter('warning')}
              className={`px-2.5 py-1 rounded-lg ${
                severityFilter === 'warning' ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-bold border border-amber-300 dark:border-amber-700' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.warningSeverity} ({alerts.filter(a => a.severity === 'warning').length})
            </button>
          </div>

          {/* Alerts Feed */}
          <div className="space-y-3">
            {filteredAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 rounded-2xl border transition-all ${
                  alert.acknowledged
                    ? 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-70'
                    : alert.severity === 'critical'
                    ? 'bg-rose-500/10 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800/80 shadow-xs dark:shadow-lg animate-pulse'
                    : 'bg-amber-500/10 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/80 shadow-xs dark:shadow-lg'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      alert.severity === 'critical' ? 'bg-rose-100 dark:bg-rose-900/40 border border-rose-300 dark:border-rose-700' : 'bg-amber-100 dark:bg-amber-900/40 border border-amber-300 dark:border-amber-700'
                    }`}>
                      {getAlertIcon(alert.type)}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">
                          {lang === 'ar' ? alert.titleAr : alert.title}
                        </span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          {alert.vehiclePlate}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          alert.severity === 'critical'
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                            : 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                        }`}>
                          {alert.severity === 'critical' ? t.criticalSeverity : t.warningSeverity}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {lang === 'ar' ? alert.messageAr : alert.message}
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-2 font-mono">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                          <span>{alert.timestamp}</span>
                        </span>
                        {alert.speed && (
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            {lang === 'ar' 
                              ? `السرعة : ${alert.speed} كم/س (الحد الأقصى : ${alert.threshold})` 
                              : `Vitesse : ${alert.speed} km/h (Seuil : ${alert.threshold})`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      onClick={() => onViewVehicleOnMap(alert.vehicleId)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-medium transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{lang === 'fr' ? 'Localiser' : 'تحديد الموقع'}</span>
                    </button>

                    {!alert.acknowledged ? (
                      <button
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-colors flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.acknowledgeAlert}</span>
                      </button>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400 text-xs font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-500" />
                        <span>{t.acknowledged}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SubTab 2: Geofencing Zones */}
      {activeSubTab === 'geofences' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {geofences.map((zone) => (
            <div
              key={zone.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-sm dark:shadow-xl"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                    style={{ backgroundColor: zone.color }}
                  />
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                      {lang === 'ar' ? zone.nameAr : zone.name}
                    </h4>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                      {zone.type === 'allowed' && (lang === 'fr' ? 'Périmètre Autorisé' : 'نطاق مصرح به')}
                      {zone.type === 'restricted' && (lang === 'fr' ? 'Zone Interdite / Surveillance' : 'منطقة محظورة')}
                      {zone.type === 'depot' && (lang === 'fr' ? 'Dépôt Central Obligatoire' : 'مستودع إلزامي')}
                    </span>
                  </div>
                </div>

                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                  style={{
                    backgroundColor: `${zone.color}20`,
                    color: zone.color,
                    border: `1px solid ${zone.color}40`,
                  }}
                >
                  {zone.type}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar' ? zone.descriptionAr : zone.description}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                <span>
                  {zone.assignedVehicleIds?.length || 0} {lang === 'ar' ? 'مركبة مرتبطة' : 'véhicules affectés'}
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-sans font-semibold">
                  {zone.ruleType === 'must_stay_inside' 
                    ? (lang === 'ar' ? 'ممنوع الخروج' : 'Confinement obligatoire')
                    : zone.ruleType === 'forbidden_to_enter'
                    ? (lang === 'ar' ? 'منطقة محظورة' : 'Interdiction d\'accès')
                    : (lang === 'ar' ? 'المراقبة نشطة' : 'Surveillance active')}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SubTab 3: Alert Rules Configuration (Admin Only) */}
      {activeSubTab === 'rules' && currentRole === 'admin' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-6">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Sliders className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                {lang === 'fr' ? 'Seuils et Paramètres des Alertes' : 'إعدادات وحدود التنبيهات التلقائية'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'fr'
                  ? 'Ces règles sont analysées en temps réel sur le flux télématique entrant.'
                  : 'تُطبق هذه المعايير لحظياً على البيانات المتدفقة من أجهزة التتبع.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Speed rule */}
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
              <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>{t.alertOverspeed}</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono">{speedThreshold} km/h</span>
              </label>
              <input
                type="range"
                min={60}
                max={140}
                step={5}
                value={speedThreshold}
                onChange={(e) => setSpeedThreshold(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' 
                  ? 'إرسال إشعار فوري عند تجاوز المركبة للسرعة القصوى المحددة.' 
                  : 'Déclenche une notification d\'excès de vitesse dès que le traceur émet une vitesse supérieure.'}
              </p>
            </div>

            {/* Off hours rule */}
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
              <label className="text-xs font-bold text-slate-900 dark:text-white block">
                {t.alertOffHours} ({lang === 'ar' ? 'ساعات العمل المصرح بها' : 'Horaires autorisés'})
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={serviceHourStart}
                  onChange={(e) => setServiceHourStart(e.target.value)}
                  className="bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                />
                <span className="text-slate-500 dark:text-slate-400 text-xs">{lang === 'ar' ? 'إلى' : 'à'}</span>
                <input
                  type="time"
                  value={serviceHourEnd}
                  onChange={(e) => setServiceHourEnd(e.target.value)}
                  className="bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' 
                  ? 'تنبيه آلي عند تشغيل محرك مركبة المصلحة خارج نطاق هذه الساعات المحددة.' 
                  : 'Alerte automatique si le contact d\'un véhicule de service est allumé en dehors de cette plage horaire.'}
              </p>
            </div>

            {/* Idle prolonged stop */}
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
              <label className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>{t.alertProlongedStop}</span>
                <span className="text-amber-600 dark:text-amber-400 font-mono">{idleStopLimitMin} min</span>
              </label>
              <input
                type="range"
                min={10}
                max={60}
                step={5}
                value={idleStopLimitMin}
                onChange={(e) => setIdleStopLimitMin(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar' 
                  ? 'رصد إهدار الوقود والانبعاثات الزائدة عند ترك المحرك يعمل أثناء التوقف.' 
                  : 'Détecte les gaspillages de carburant et émissions inutiles quand le moteur tourne à l\'arrêt.'}
              </p>
            </div>

            {/* Geofence exit alert toggle */}
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  {t.alertGeofenceExit}
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'ar' 
                    ? 'المراقبة الجغرافية اللحظية عبر حسابات PostGIS لخروج المركبات من النطاقات المحددة.' 
                    : 'Surveillance par calcul spatial PostGIS en temps réel du franchissement des frontières autorisées.'}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400"></span>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {lang === 'ar' ? 'مفعل (إشعار فوري)' : 'Activé (Envoi d\'alerte instantanée)'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            {rulesSavedNotice ? (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'تم حفظ قواعد الرصد بنجاح'
                    : 'Seuils et paramètres enregistrés avec succès'}
                </span>
              </span>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'يتم حفظ الإعدادات تلقائياً لبوابة الأسطول.'
                  : 'Les modifications sont appliquées à l’ensemble du parc véhicules.'}
              </span>
            )}

            <button
              type="button"
              onClick={handleSaveRules}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{lang === 'ar' ? 'حفظ الإعدادات' : 'Enregistrer les règles'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
