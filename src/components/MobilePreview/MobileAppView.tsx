import React, { useState } from 'react';
import { 
  Smartphone, 
  MapPin, 
  Bell, 
  Car, 
  User, 
  Fuel, 
  Gauge, 
  ArrowLeft, 
  CheckCircle2, 
  AlertTriangle, 
  Compass, 
  Clock, 
  Wifi, 
  WifiOff, 
  ShieldCheck,
  ChevronRight,
  Navigation,
  Globe
} from 'lucide-react';
import { Vehicle, AlertNotification, UserRole, User as UserType } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';

interface MobileAppViewProps {
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  currentUser: UserType;
  currentRole: UserRole;
  lang: Language;
  onToggleLang: () => void;
  onClose: () => void;
}

export const MobileAppView: React.FC<MobileAppViewProps> = ({
  vehicles,
  alerts,
  currentUser,
  currentRole,
  lang,
  onToggleLang,
  onClose,
}) => {
  const t = translations[lang];

  const [activeMobileTab, setActiveMobileTab] = useState<'dashboard' | 'map' | 'alerts' | 'profile'>('dashboard');
  const [selectedMobileVehicle, setSelectedMobileVehicle] = useState<Vehicle | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  const activeVehicles = vehicles.filter((v) => v.status === 'active');
  const unreadAlerts = alerts.filter((a) => !a.acknowledged);

  return (
    <div className="flex-1 bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 min-h-[calc(100vh-4rem)] transition-colors">
      {/* Device wrapper / header */}
      <div className="mb-4 flex items-center justify-between w-full max-w-sm text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'fr' ? 'Application Mobile FlotteMaestro (PRD Section 5)' : 'تطبيق الجوال فلوت مايسترو'}
          </span>
        </div>

        <button
          onClick={onClose}
          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
        >
          {lang === 'fr' ? 'Fermer l\'aperçu' : 'إغلاق المعاينة'}
        </button>
      </div>

      {/* Smartphone Frame (iPhone 16 / Pixel frame) */}
      <div className="w-full max-w-[380px] h-[720px] bg-slate-900 border-4 border-slate-300 dark:border-slate-700 rounded-[44px] shadow-2xl overflow-hidden flex flex-col relative select-none">
        {/* Device Status Bar */}
        <div className="h-9 bg-slate-950 text-slate-300 text-[11px] px-6 flex items-center justify-between font-mono pt-1 shrink-0 z-30">
          <span>09:45</span>
          {/* Dynamic Island / Notch */}
          <div className="w-20 h-4 bg-black rounded-full mx-auto" />
          <div className="flex items-center gap-1.5">
            {isOfflineMode ? (
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span className="text-[10px]">4G</span>
            <span>98%</span>
          </div>
        </div>

        {/* Offline notice if active */}
        {isOfflineMode && (
          <div className="bg-amber-600/90 text-white text-[10px] py-1 px-3 text-center font-medium shrink-0 flex items-center justify-center gap-1">
            <WifiOff className="w-3 h-3" />
            <span>
              {lang === 'ar' 
                ? 'وضع العمل دون اتصال: البيانات محفوظة محلياً (المناطق القروية)' 
                : 'Mode hors-ligne : Données en cache local (Zone rurale)'}
            </span>
          </div>
        )}

        {/* Mobile App Header */}
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {selectedMobileVehicle ? (
              <button
                onClick={() => setSelectedMobileVehicle(null)}
                className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-7 h-7 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-xs">
                TM
              </div>
            )}
            <div>
              <div className="text-xs font-bold text-white leading-tight">
                {selectedMobileVehicle ? selectedMobileVehicle.plate : 'TrakMaroc Mobile'}
              </div>
              <div className="text-[10px] text-slate-400 leading-none">
                {selectedMobileVehicle ? `${selectedMobileVehicle.brand} ${selectedMobileVehicle.model}` : currentUser.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleLang}
              className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700"
            >
              {lang === 'fr' ? 'عربي' : 'FR'}
            </button>
          </div>
        </div>

        {/* Mobile Screen Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-950 text-slate-200">
          {/* Detail View of a single vehicle */}
          {selectedMobileVehicle ? (
            <div className="space-y-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-white px-2.5 py-1 rounded bg-slate-800 border border-slate-700">
                    {selectedMobileVehicle.plate}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                    {selectedMobileVehicle.status === 'active' 
                      ? (lang === 'ar' ? 'في حركة' : 'En mouvement') 
                      : (lang === 'ar' ? 'متوقفة' : 'À l\'arrêt')}
                  </span>
                </div>

                <div className="text-xs text-slate-300">
                  <div className="font-semibold text-white">{selectedMobileVehicle.brand} {selectedMobileVehicle.model}</div>
                  <div className="text-slate-400 text-[11px]">{selectedMobileVehicle.department}</div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center text-xs">
                  <div className="bg-slate-800/60 p-2 rounded-xl">
                    <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'السرعة' : 'Vitesse'}</div>
                    <div className="font-bold text-emerald-400 font-mono mt-0.5">
                      {selectedMobileVehicle.speedKmH} <span className="text-[9px]">km/h</span>
                    </div>
                  </div>
                  <div className="bg-slate-800/60 p-2 rounded-xl">
                    <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'الوقود' : 'Carburant'}</div>
                    <div className="font-bold text-amber-400 font-mono mt-0.5">
                      {selectedMobileVehicle.fuelLevelPct}%
                    </div>
                  </div>
                  <div className="bg-slate-800/60 p-2 rounded-xl">
                    <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'العداد' : 'Compteur'}</div>
                    <div className="font-bold text-blue-400 font-mono mt-0.5">
                      {Math.round(selectedMobileVehicle.odometerKm / 1000)}k
                    </div>
                  </div>
                </div>
              </div>

              {/* Driver Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-white text-[11px] uppercase tracking-wider text-slate-400">
                  {lang === 'ar' ? 'السائق المسؤول' : 'Conducteur affecté'}
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-200">
                      {selectedMobileVehicle.assignedDriver?.name || (lang === 'ar' ? 'غير مسند' : 'Non assigné')}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      CIN: {selectedMobileVehicle.assignedDriver?.cin || '—'}
                    </div>
                  </div>
                  <a
                    href={`tel:${selectedMobileVehicle.assignedDriver?.phone || ''}`}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold text-[11px]"
                  >
                    {lang === 'ar' ? 'اتصال' : 'Appeler'}
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Tab 1: Mobile Dashboard */}
              {activeMobileTab === 'dashboard' && (
                <div className="space-y-3">
                  {/* Quick KPI pills */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-900 border border-slate-800 p-3 rounded-2xl">
                      <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'المركبات المصرح بها' : 'Véhicules autorisés'}</div>
                      <div className="text-xl font-bold text-white font-mono mt-0.5">
                        {vehicles.length}
                      </div>
                      <div className="text-[10px] text-emerald-400 mt-1">
                        {activeVehicles.length} {lang === 'ar' ? 'في حركة حالياً' : 'en circulation'}
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 p-3 rounded-2xl">
                      <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'التنبيهات النشطة' : 'Alertes actives'}</div>
                      <div className="text-xl font-bold text-rose-400 font-mono mt-0.5">
                        {unreadAlerts.length}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {lang === 'ar' ? 'آخر إشعار منذ 8 د' : 'Dernière il y a 8 min'}
                      </div>
                    </div>
                  </div>

                  {/* Vehicles List */}
                  <div>
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      {lang === 'ar' ? `مركباتي (${vehicles.length})` : `Mes Véhicules (${vehicles.length})`}
                    </div>

                    <div className="space-y-2">
                      {vehicles.map((v) => (
                        <div
                          key={v.id}
                          onClick={() => setSelectedMobileVehicle(v)}
                          className="bg-slate-900 border border-slate-800 hover:border-emerald-500/50 p-3 rounded-2xl flex items-center justify-between cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={`w-2.5 h-2.5 rounded-full ${
                              v.status === 'active' && v.speedKmH > 5 ? 'bg-emerald-400' : 'bg-slate-600'
                            }`} />
                            <div>
                              <div className="font-mono font-bold text-white text-xs">
                                {v.plate}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {v.brand} {v.model} • {v.department.slice(0, 24)}...
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {v.speedKmH > 0 && (
                              <span className="font-mono text-emerald-400 text-xs font-semibold">
                                {v.speedKmH} km/h
                              </span>
                            )}
                            <ChevronRight className="w-4 h-4 text-slate-500" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Mobile Map */}
              {activeMobileTab === 'map' && (
                <div className="h-full flex flex-col space-y-2">
                  <div className="h-80 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden relative flex items-center justify-center">
                    {/* Simulated mobile map view */}
                    <div className="absolute inset-0 bg-slate-900 opacity-90 flex flex-col items-center justify-center p-4 text-center">
                      <Compass className="w-10 h-10 text-emerald-400 animate-spin mb-2" style={{ animationDuration: '10s' }} />
                      <div className="font-bold text-white text-xs">
                        {lang === 'ar' ? 'التتبع المتنقل الرباط - الدار البيضاء' : 'Suivi Mobile Rabat-Casablanca'}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {vehicles.length} {lang === 'ar' ? 'مركبة محددة الموقع مباشرة' : 'véhicules géo-localisés en direct'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {vehicles.slice(0, 3).map((v) => (
                      <div
                        key={v.id}
                        onClick={() => setSelectedMobileVehicle(v)}
                        className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <span className="font-mono font-bold text-white">{v.plate}</span>
                        <span className="text-emerald-400 font-mono">{v.speedKmH} km/h</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 3: Mobile Push Alerts */}
              {activeMobileTab === 'alerts' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    {lang === 'ar' ? 'التنبيهات الفورية المستلمة' : 'Alertes Push Reçues'}
                  </div>

                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className={`p-3 rounded-2xl border text-xs ${
                        a.severity === 'critical'
                          ? 'bg-rose-950/30 border-rose-800/60 text-rose-200'
                          : 'bg-amber-950/30 border-amber-800/60 text-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-white text-xs">
                        <span>{lang === 'ar' ? a.titleAr : a.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-1">
                        {lang === 'ar' ? a.messageAr : a.message}
                      </div>
                      <div className="text-[10px] opacity-70 mt-1.5 flex items-center justify-between">
                        <span>{a.vehiclePlate}</span>
                        <span>{a.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 4: Mobile Profile & Settings */}
              {activeMobileTab === 'profile' && (
                <div className="space-y-3 text-xs">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-base mx-auto mb-2">
                      {currentUser.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="font-bold text-white text-sm">{currentUser.name}</div>
                    <div className="text-[11px] text-slate-400">{currentUser.department}</div>
                    <div className="mt-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 inline-block">
                      {lang === 'ar' ? 'الصلاحية: ' : 'Profil: '}
                      {currentRole === 'admin' 
                        ? (lang === 'ar' ? 'مدير عام' : 'ADMINISTRATEUR')
                        : currentRole === 'manager'
                        ? (lang === 'ar' ? 'مسير أسطول' : 'RESPONSABLE FLOTTE')
                        : (lang === 'ar' ? 'مشاهد' : 'CONSULTANT')}
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between py-1">
                      <span>{lang === 'fr' ? 'Langue' : 'اللغة'}</span>
                      <button
                        onClick={onToggleLang}
                        className="font-bold text-emerald-400"
                      >
                        {lang === 'fr' ? 'العربية (AR)' : 'Français (FR)'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between py-1 border-t border-slate-800">
                      <span>{lang === 'ar' ? 'محاكاة وضع دون اتصال' : 'Simuler mode hors-ligne'}</span>
                      <button
                        onClick={() => setIsOfflineMode(!isOfflineMode)}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                          isOfflineMode ? 'bg-amber-600' : 'bg-slate-700'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          isOfflineMode ? 'translate-x-4' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <div className="h-16 bg-slate-900 border-t border-slate-800 flex items-center justify-around px-2 shrink-0 z-30">
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('dashboard');
            }}
            className={`flex flex-col items-center gap-1 text-[10px] ${
              activeMobileTab === 'dashboard' ? 'text-emerald-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Car className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الرئيسية' : 'Tableau'}</span>
          </button>

          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('map');
            }}
            className={`flex flex-col items-center gap-1 text-[10px] ${
              activeMobileTab === 'map' ? 'text-emerald-400 font-bold' : 'text-slate-400'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الخريطة' : 'Carte'}</span>
          </button>

          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('alerts');
            }}
            className={`flex flex-col items-center gap-1 text-[10px] relative ${
              activeMobileTab === 'alerts' ? 'text-emerald-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Bell className="w-4 h-4" />
            {unreadAlerts.length > 0 && (
              <span className="absolute -top-1 end-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-[8px] font-bold text-white flex items-center justify-center">
                {unreadAlerts.length}
              </span>
            )}
            <span>{lang === 'ar' ? 'التنبيهات' : 'Alertes'}</span>
          </button>

          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('profile');
            }}
            className={`flex flex-col items-center gap-1 text-[10px] ${
              activeMobileTab === 'profile' ? 'text-emerald-400 font-bold' : 'text-slate-400'
            }`}
          >
            <User className="w-4 h-4" />
            <span>{lang === 'ar' ? 'حسابي' : 'Profil'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
