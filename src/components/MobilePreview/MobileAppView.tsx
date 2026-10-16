import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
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
  Clock, 
  Wifi, 
  WifiOff, 
  ChevronRight, 
  Navigation, 
  Search, 
  Phone, 
  Route, 
  Play, 
  Pause, 
  RotateCcw, 
  Layers, 
  ShieldCheck, 
  ShieldAlert, 
  Battery, 
  Key, 
  X, 
  Check, 
  Compass, 
  Share2, 
  Award, 
  Leaf, 
  SlidersHorizontal,
  Sun,
  Moon,
  Radio,
  Power
} from 'lucide-react';
import { Vehicle, AlertNotification, UserRole, User as UserType } from '../../types/fleet';
import { Language } from '../../i18n/translations';
import { FlotteMaestroLogo } from '../Common/FlotteMaestroLogo';

interface MobileAppViewProps {
  vehicles: Vehicle[];
  alerts: AlertNotification[];
  currentUser: UserType;
  currentRole: UserRole;
  lang: Language;
  onToggleLang: () => void;
  onClose: () => void;
}

type MobileTab = 'units' | 'map' | 'trips' | 'alerts' | 'profile';
type UnitFilter = 'all' | 'moving' | 'stopped' | 'offline';

export const MobileAppView: React.FC<MobileAppViewProps> = ({
  vehicles,
  alerts,
  currentUser,
  currentRole,
  lang,
  onToggleLang,
  onClose,
}) => {
  // Mobile Navigation Tab: 5 elements standard
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('units');
  const [selectedMobileVehicle, setSelectedMobileVehicle] = useState<Vehicle | null>(null);
  const [unitFilter, setUnitFilter] = useState<UnitFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [mobileDarkMode, setMobileDarkMode] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Trips tab state
  const [selectedTripVehicleId, setSelectedTripVehicleId] = useState<string>(vehicles[0]?.id || '');
  const [selectedTripDate, setSelectedTripDate] = useState<'today' | 'yesterday'>('today');
  const [isTripPlaying, setIsTripPlaying] = useState(false);
  const [tripProgress, setTripProgress] = useState(35); // 0 to 100%
  const [tripPlaySpeed, setTripPlaySpeed] = useState<1 | 2 | 4>(1);

  // Alerts tab filter
  const [alertFilter, setAlertFilter] = useState<'all' | 'critical' | 'warning'>('all');
  const [acknowledgedAlertIds, setAcknowledgedAlertIds] = useState<string[]>([]);

  // Immobilizer modal confirmation
  const [immobilizerConfirmVehicle, setImmobilizerConfirmVehicle] = useState<Vehicle | null>(null);
  const [immobilizedVehicles, setImmobilizedVehicles] = useState<Record<string, boolean>>({});

  // Leaflet Map Ref inside phone
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const [mapLayerType, setMapLayerType] = useState<'streets' | 'satellite'>('streets');
  const [mapSelectedVehicle, setMapSelectedVehicle] = useState<Vehicle | null>(vehicles[0] || null);

  // Real-time mobile status bar time
  const [deviceTime, setDeviceTime] = useState('09:41');
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setDeviceTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  // Show quick toast notification inside phone
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // Helper counts
  const movingVehicles = vehicles.filter((v) => v.status === 'active' && v.speedKmH > 0);
  const stoppedVehicles = vehicles.filter((v) => v.status === 'stopped' || v.status === 'idle' || (v.status === 'active' && v.speedKmH === 0));
  const offlineVehicles = vehicles.filter((v) => v.status === 'offline');
  const unreadAlerts = alerts.filter((a) => !a.acknowledged && !acknowledgedAlertIds.includes(a.id));

  // Filtered vehicles list for Units Tab
  const filteredVehicles = vehicles.filter((v) => {
    const matchesFilter =
      unitFilter === 'all'
        ? true
        : unitFilter === 'moving'
        ? v.status === 'active' && v.speedKmH > 0
        : unitFilter === 'stopped'
        ? v.status === 'stopped' || v.status === 'idle' || (v.status === 'active' && v.speedKmH === 0)
        : v.status === 'offline';

    const q = searchQuery.toLowerCase().trim();
    const matchesQuery = !q || 
      v.plate.toLowerCase().includes(q) ||
      v.plateCode.toLowerCase().includes(q) ||
      v.brand.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      (v.assignedDriver?.name.toLowerCase().includes(q) ?? false) ||
      v.department.toLowerCase().includes(q);

    return matchesFilter && matchesQuery;
  });

  // Handle Trip Replay animation tick
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isTripPlaying) {
      timer = setInterval(() => {
        setTripProgress((prev) => {
          if (prev >= 100) {
            setIsTripPlaying(false);
            return 100;
          }
          return prev + 1 * tripPlaySpeed;
        });
      }, 300);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isTripPlaying, tripPlaySpeed]);

  // Initialize and update mobile Leaflet map
  useEffect(() => {
    if (activeMobileTab !== 'map' || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([33.5731, -7.5898], 12); // Casablanca / Rabat corridor

      L.tileLayer(
        mapLayerType === 'streets'
          ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(map);

      mapInstanceRef.current = map;
    } else {
      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 150);
    }

    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear old markers
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};

    // Add markers for all vehicles
    const bounds: L.LatLngExpression[] = [];

    vehicles.forEach((veh) => {
      const isMoving = veh.status === 'active' && veh.speedKmH > 0;
      const isStopped = veh.status === 'stopped' || veh.status === 'idle';
      const markerColor = isMoving ? '#10b981' : isStopped ? '#f59e0b' : '#64748b';

      const customIcon = L.divIcon({
        className: 'custom-mobile-marker',
        html: `
          <div style="transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; cursor: pointer;">
            <div style="background-color: ${markerColor}; border: 2px solid #ffffff; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.3); transform: rotate(${veh.headingDeg || 0}deg);">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 19 21 12 17 5 21 12 2"></polygon>
              </svg>
            </div>
            <div style="background: rgba(15, 23, 42, 0.85); color: #ffffff; padding: 2px 6px; border-radius: 6px; font-size: 9px; font-family: monospace; font-weight: bold; margin-top: 3px; white-space: nowrap; border: 1px solid rgba(255,255,255,0.2);">
              ${veh.speedKmH > 0 ? `${veh.speedKmH} km/h` : veh.plateCode.slice(0, 7)}
            </div>
          </div>
        `,
        iconSize: [36, 44],
        iconAnchor: [18, 22],
      });

      const marker = L.marker([veh.latitude, veh.longitude], { icon: customIcon }).addTo(map);
      marker.on('click', () => {
        setMapSelectedVehicle(veh);
        map.panTo([veh.latitude, veh.longitude], { animate: true, duration: 0.8 });
      });

      markersRef.current[veh.id] = marker;
      bounds.push([veh.latitude, veh.longitude]);
    });

    if (bounds.length > 0 && !mapSelectedVehicle) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [30, 30] });
    } else if (mapSelectedVehicle) {
      map.panTo([mapSelectedVehicle.latitude, mapSelectedVehicle.longitude], { animate: true });
    }
  }, [activeMobileTab, mapLayerType, vehicles]);

  // Toggle Immobilizer command handler
  const handleToggleImmobilizer = (v: Vehicle) => {
    const isCurrentlyCut = immobilizedVehicles[v.id] ?? v.immobilizerActive;
    setImmobilizedVehicles((prev) => ({ ...prev, [v.id]: !isCurrentlyCut }));
    setImmobilizerConfirmVehicle(null);
    showToast(
      !isCurrentlyCut
        ? (lang === 'ar' ? 'تم تفعيل أمر قطع المحرك بأمان' : 'Coupure moteur engagée avec succès')
        : (lang === 'ar' ? 'تمت استعادة إمداد الوقود للمحرك' : 'Alimentation moteur rétablie')
    );
  };

  // Switch to Map tab centered on a specific vehicle
  const handleFocusVehicleOnMap = (veh: Vehicle) => {
    setSelectedMobileVehicle(null);
    setMapSelectedVehicle(veh);
    setActiveMobileTab('map');
  };

  // Selected vehicle for trip history tab
  const activeTripVehicle = vehicles.find((v) => v.id === selectedTripVehicleId) || vehicles[0];

  return (
    <div className="flex-1 bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-3 md:p-6 min-h-[calc(100vh-4rem)] transition-colors">
      {/* Top Banner Control Bar outside phone */}
      <div className="mb-3 flex items-center justify-between w-full max-w-[400px] text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <FlotteMaestroLogo size={22} className="rounded-md shadow-2xs" />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'ar' ? 'تطبيق الجوال (FlotteMaestro Mobile)' : 'Application Mobile FlotteMaestro (iOS & Android)'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMobileDarkMode(!mobileDarkMode)}
            title={mobileDarkMode ? 'Passer en thème clair' : 'Passer en thème sombre'}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            {mobileDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
          </button>

          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'الرجوع للبوابة' : 'Quitter l\'aperçu'}
          </button>
        </div>
      </div>

      {/* Realistic Mobile Device Mockup (iPhone 16 Pro styling) */}
      <div className={`w-full max-w-[390px] h-[780px] ${mobileDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} border-[10px] border-slate-800 dark:border-slate-700 rounded-[50px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col relative select-none transition-colors`}>
        
        {/* Hardware Dynamic Island & Phone Top Status Bar */}
        <div className={`h-11 ${mobileDarkMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-100 text-slate-800'} text-[11px] px-6 flex items-center justify-between font-mono pt-1 shrink-0 z-40 transition-colors`}>
          <span className="font-semibold tracking-tight">{deviceTime}</span>

          {/* Dynamic Island Notch */}
          <div className="w-24 h-5 bg-black rounded-full mx-auto flex items-center justify-end px-2 gap-1.5 shadow-inner">
            <div className="w-2 h-2 rounded-full bg-slate-900 border border-slate-800" />
            <div className="w-1.5 h-1.5 rounded-full bg-blue-950" />
          </div>

          <div className="flex items-center gap-1.5">
            {isOfflineMode ? (
              <WifiOff className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-emerald-500" />
            )}
            <span className="text-[10px] font-bold">5G</span>
            <div className="flex items-center gap-0.5">
              <span className="text-[10px]">94%</span>
              <Battery className="w-3.5 h-3.5 text-emerald-500 fill-emerald-500" />
            </div>
          </div>
        </div>

        {/* Offline Mode Banner Warning */}
        {isOfflineMode && (
          <div className="bg-amber-600 text-white text-[10px] py-1 px-3 text-center font-medium shrink-0 flex items-center justify-center gap-1.5 z-30 shadow-xs">
            <WifiOff className="w-3 h-3" />
            <span>
              {lang === 'ar' 
                ? 'وضع دون اتصال: تخزين محلي (مناطق الأطلس والجنوب)' 
                : 'Mode Hors-Ligne : Cache local actif (Haut Atlas & Sud)'}
            </span>
          </div>
        )}

        {/* Mobile App Top Header */}
        <div className={`${mobileDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200'} backdrop-blur-md border-b px-4 py-2.5 flex items-center justify-between shrink-0 z-30 transition-colors`}>
          <div className="flex items-center gap-2.5">
            {selectedMobileVehicle ? (
              <button
                onClick={() => setSelectedMobileVehicle(null)}
                className={`p-1.5 rounded-lg ${mobileDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'} transition-colors cursor-pointer`}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <FlotteMaestroLogo size={32} className="rounded-xl shadow-sm" />
            )}

            <div>
              <div className="text-xs font-bold leading-tight flex items-center gap-1.5">
                <span>{selectedMobileVehicle ? selectedMobileVehicle.plateCode : 'TrakMaroc'}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium">
                  🇲🇦 MA
                </span>
              </div>
              <div className="text-[10px] opacity-70 leading-none mt-0.5">
                {selectedMobileVehicle 
                  ? `${selectedMobileVehicle.brand} ${selectedMobileVehicle.model}`
                  : (lang === 'ar' ? `${vehicles.length} مركبة متصلة` : `${vehicles.length} véhicules suivis`)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Language Switcher FR / AR */}
            <button
              onClick={onToggleLang}
              className={`text-[10px] font-bold px-2 py-1 rounded-lg ${
                mobileDarkMode ? 'bg-slate-800 text-slate-200 border border-slate-700' : 'bg-slate-100 text-slate-800 border border-slate-200'
              } transition-colors cursor-pointer`}
            >
              {lang === 'fr' ? 'عربي' : 'FR'}
            </button>

            {/* Notification bell */}
            <button
              onClick={() => setActiveMobileTab('alerts')}
              className={`relative p-1.5 rounded-lg ${
                mobileDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
              } transition-colors cursor-pointer`}
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-[8px] font-bold text-white flex items-center justify-center">
                  {unreadAlerts.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* In-app Toast message popup */}
        {toastMessage && (
          <div className="absolute top-24 left-4 right-4 z-50 bg-emerald-600 text-white text-xs font-medium px-3.5 py-2 rounded-xl shadow-lg flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)}>
              <X className="w-3.5 h-3.5 opacity-80" />
            </button>
          </div>
        )}

        {/* Confirmation Modal for Engine Immobilizer */}
        {immobilizerConfirmVehicle && (
          <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'} border rounded-3xl p-4.5 max-w-xs w-full shadow-2xl space-y-3`}>
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-500 flex items-center justify-center mx-auto">
                <Power className="w-5 h-5" />
              </div>
              <div className="text-center">
                <div className="text-sm font-bold">
                  {immobilizedVehicles[immobilizerConfirmVehicle.id] ?? immobilizerConfirmVehicle.immobilizerActive
                    ? (lang === 'ar' ? 'استعادة إمداد الوقود؟' : 'Rétablir l\'alimentation moteur ?')
                    : (lang === 'ar' ? 'تفعيل قطع المحرك عن بعد؟' : 'Coupure moteur à distance ?')}
                </div>
                <div className="text-[11px] opacity-75 mt-1">
                  {lang === 'ar'
                    ? `المركبة: ${immobilizerConfirmVehicle.plateCode}. سيتم تطبيق الأمر فوراً عبر بروتوكول Teltonika الآمن.`
                    : `Véhicule: ${immobilizerConfirmVehicle.plateCode}. La commande sécurisée sera transmise instantanément via le protocole Teltonika.`}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => setImmobilizerConfirmVehicle(null)}
                  className={`flex-1 py-2 rounded-xl text-xs font-semibold ${
                    mobileDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {lang === 'ar' ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  onClick={() => handleToggleImmobilizer(immobilizerConfirmVehicle)}
                  className="flex-1 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
                >
                  {lang === 'ar' ? 'تأكيد' : 'Confirmer'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Screen Scrollable Body */}
        <div className="flex-1 overflow-y-auto relative">
          
          {/* ==============================================================
              VIEW 1: VEHICLE DETAIL (When user clicks a vehicle)
             ============================================================== */}
          {selectedMobileVehicle ? (
            <div className="p-3.5 space-y-3">
              {/* License Plate Cartouche & Status */}
              <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-4 space-y-3.5 shadow-sm`}>
                <div className="flex items-center justify-between">
                  {/* Moroccan standard plate display */}
                  <div className="inline-flex items-center border-2 border-slate-400 dark:border-slate-600 rounded-lg px-2.5 py-1 bg-amber-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-sm tracking-wider shadow-inner">
                    <span>{selectedMobileVehicle.plate}</span>
                  </div>

                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                    selectedMobileVehicle.status === 'active' && selectedMobileVehicle.speedKmH > 0
                      ? 'bg-emerald-500/20 text-emerald-500'
                      : selectedMobileVehicle.status === 'idle'
                      ? 'bg-amber-500/20 text-amber-500'
                      : 'bg-slate-500/20 text-slate-400'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      selectedMobileVehicle.status === 'active' && selectedMobileVehicle.speedKmH > 0
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-slate-400'
                    }`} />
                    {selectedMobileVehicle.status === 'active' && selectedMobileVehicle.speedKmH > 0
                      ? (lang === 'ar' ? `متحركة • ${selectedMobileVehicle.speedKmH} كم/س` : `En route • ${selectedMobileVehicle.speedKmH} km/h`)
                      : selectedMobileVehicle.status === 'idle'
                      ? (lang === 'ar' ? 'محتملة / في وضع تشغيل' : 'Ralenti moteur')
                      : (lang === 'ar' ? 'متوقفة' : 'À l\'arrêt')}
                  </span>
                </div>

                <div>
                  <div className="font-bold text-sm">{selectedMobileVehicle.brand} {selectedMobileVehicle.model}</div>
                  <div className="text-[11px] opacity-70">{selectedMobileVehicle.department}</div>
                  <div className="text-[10px] text-emerald-500 dark:text-emerald-400 mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>{selectedMobileVehicle.currentLocationName}</span>
                  </div>
                </div>

                {/* Telemetry Gauge Grid */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-center">
                  <div className={`${mobileDarkMode ? 'bg-slate-800/80' : 'bg-slate-100'} p-2 rounded-2xl`}>
                    <div className="text-[10px] opacity-70 flex items-center justify-center gap-1">
                      <Gauge className="w-3 h-3 text-emerald-500" />
                      {lang === 'ar' ? 'السرعة' : 'Vitesse'}
                    </div>
                    <div className="font-mono font-bold text-emerald-500 text-sm mt-0.5">
                      {selectedMobileVehicle.speedKmH} <span className="text-[9px]">km/h</span>
                    </div>
                  </div>

                  <div className={`${mobileDarkMode ? 'bg-slate-800/80' : 'bg-slate-100'} p-2 rounded-2xl`}>
                    <div className="text-[10px] opacity-70 flex items-center justify-center gap-1">
                      <Fuel className="w-3 h-3 text-amber-500" />
                      {lang === 'ar' ? 'الوقود' : 'Carburant'}
                    </div>
                    <div className="font-mono font-bold text-amber-500 text-sm mt-0.5">
                      {selectedMobileVehicle.fuelLevelPct}%
                    </div>
                  </div>

                  <div className={`${mobileDarkMode ? 'bg-slate-800/80' : 'bg-slate-100'} p-2 rounded-2xl`}>
                    <div className="text-[10px] opacity-70 flex items-center justify-center gap-1">
                      <Battery className="w-3 h-3 text-blue-500" />
                      {lang === 'ar' ? 'البطارية' : 'Batterie'}
                    </div>
                    <div className="font-mono font-bold text-blue-500 text-sm mt-0.5">
                      {selectedMobileVehicle.batteryVoltage}V
                    </div>
                  </div>
                </div>

                {/* Additional metrics */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div className="flex items-center justify-between p-2 rounded-xl bg-slate-100/60 dark:bg-slate-800/40">
                    <span className="opacity-70">{lang === 'ar' ? 'المسافة اليومية' : 'Km Aujourd\'hui'}</span>
                    <span className="font-mono font-bold">{selectedMobileVehicle.todayDistanceKm} km</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-slate-100/60 dark:bg-slate-800/40">
                    <span className="opacity-70">{lang === 'ar' ? 'العداد الإجمالي' : 'Odomètre Total'}</span>
                    <span className="font-mono font-bold">{Math.round(selectedMobileVehicle.odometerKm / 1000)}k km</span>
                  </div>
                </div>
              </div>

              {/* Driver Card */}
              <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-3.5 space-y-2.5 shadow-sm text-xs`}>
                <div className="font-bold text-[10px] uppercase tracking-wider opacity-60">
                  {lang === 'ar' ? 'السائق المعين' : 'Conducteur Assigné'}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xs">
                      {selectedMobileVehicle.assignedDriver?.name.slice(0, 2).toUpperCase() || 'CH'}
                    </div>
                    <div>
                      <div className="font-bold leading-tight">
                        {selectedMobileVehicle.assignedDriver?.name || (lang === 'ar' ? 'غير معين' : 'Non assigné')}
                      </div>
                      <div className="text-[10px] opacity-70 font-mono">
                        CIN: {selectedMobileVehicle.assignedDriver?.cin || 'AB-123456'}
                      </div>
                    </div>
                  </div>

                  {selectedMobileVehicle.assignedDriver?.phone && (
                    <a
                      href={`tel:${selectedMobileVehicle.assignedDriver.phone}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1.5 shadow-sm"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'اتصال' : 'Appeler'}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Fast Security Action Buttons */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => handleFocusVehicleOnMap(selectedMobileVehicle)}
                  className="p-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95 cursor-pointer"
                >
                  <MapPin className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'عرض على الخريطة' : 'Voir sur Carte'}</span>
                </button>

                <button
                  onClick={() => {
                    setSelectedTripVehicleId(selectedMobileVehicle.id);
                    setSelectedMobileVehicle(null);
                    setActiveMobileTab('trips');
                  }}
                  className={`p-3 rounded-2xl font-bold flex items-center justify-center gap-2 border transition-transform active:scale-95 cursor-pointer ${
                    mobileDarkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                  }`}
                >
                  <Route className="w-4 h-4 text-emerald-500" />
                  <span>{lang === 'ar' ? 'سجل الرحلة' : 'Rejouer Trajet'}</span>
                </button>
              </div>

              {/* Remote Immobilizer Action Button */}
              <button
                onClick={() => setImmobilizerConfirmVehicle(selectedMobileVehicle)}
                className={`w-full p-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  immobilizedVehicles[selectedMobileVehicle.id] ?? selectedMobileVehicle.immobilizerActive
                    ? 'bg-rose-600 text-white border-rose-500'
                    : mobileDarkMode
                    ? 'bg-slate-900 border-rose-900/40 text-rose-400 hover:bg-rose-950/30'
                    : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <Power className="w-4 h-4" />
                <span>
                  {immobilizedVehicles[selectedMobileVehicle.id] ?? selectedMobileVehicle.immobilizerActive
                    ? (lang === 'ar' ? 'إعادة تشغيل المحرك (المحرك معطل حالياً)' : 'Rétablir Alimentation Moteur (Coupé)')
                    : (lang === 'ar' ? 'أمر قطع المحرك عن بعد' : 'Coupure Moteur Sécurisée à Distance')}
                </span>
              </button>
            </div>
          ) : (
            <>
              {/* ==============================================================
                  TAB 1: UNITÉS / FLEET (Standard Mobile Units Screen)
                 ============================================================== */}
              {activeMobileTab === 'units' && (
                <div className="p-3 space-y-3">
                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-50" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={lang === 'ar' ? 'بحث بالترقيم، السائق، الطراز...' : 'Rechercher immatriculation, chauffeur...'}
                      className={`w-full pl-9 pr-8 py-2 rounded-2xl text-xs border outline-none transition-colors ${
                        mobileDarkMode 
                          ? 'bg-slate-900 border-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500' 
                          : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500'
                      }`}
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 opacity-60">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Filter Segment Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
                    <button
                      onClick={() => setUnitFilter('all')}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        unitFilter === 'all'
                          ? 'bg-emerald-600 text-white'
                          : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {lang === 'ar' ? 'الكل' : 'Tous'} ({vehicles.length})
                    </button>
                    <button
                      onClick={() => setUnitFilter('moving')}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                        unitFilter === 'moving'
                          ? 'bg-emerald-600 text-white'
                          : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {lang === 'ar' ? 'في حركة' : 'En route'} ({movingVehicles.length})
                    </button>
                    <button
                      onClick={() => setUnitFilter('stopped')}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                        unitFilter === 'stopped'
                          ? 'bg-emerald-600 text-white'
                          : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      {lang === 'ar' ? 'متوقفة' : 'À l\'arrêt'} ({stoppedVehicles.length})
                    </button>
                    <button
                      onClick={() => setUnitFilter('offline')}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                        unitFilter === 'offline'
                          ? 'bg-emerald-600 text-white'
                          : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                      {lang === 'ar' ? 'غير متصلة' : 'Hors-ligne'} ({offlineVehicles.length})
                    </button>
                  </div>

                  {/* Vehicle Units List */}
                  <div className="space-y-2.5">
                    {filteredVehicles.length === 0 ? (
                      <div className="p-8 text-center opacity-60 text-xs">
                        {lang === 'ar' ? 'لا توجد مركبات تطابق البحث' : 'Aucun véhicule ne correspond aux critères'}
                      </div>
                    ) : (
                      filteredVehicles.map((veh) => {
                        const isMoving = veh.status === 'active' && veh.speedKmH > 0;
                        const isCutOff = immobilizedVehicles[veh.id] ?? veh.immobilizerActive;

                        return (
                          <div
                            key={veh.id}
                            className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'} border rounded-2xl p-3.5 space-y-2.5 shadow-2xs transition-all cursor-pointer`}
                            onClick={() => setSelectedMobileVehicle(veh)}
                          >
                            {/* Card Top: Moroccan Plate + Speed Status Badge */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-md bg-amber-500/10 dark:bg-slate-800 text-slate-900 dark:text-amber-400 border border-amber-500/30">
                                  {veh.plate}
                                </div>
                                <span className="text-[10px] opacity-70 font-mono font-semibold">
                                  {veh.plateCode}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isMoving ? (
                                  <span className="font-mono text-emerald-500 font-bold text-xs bg-emerald-500/15 px-2 py-0.5 rounded-full flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    {veh.speedKmH} km/h
                                  </span>
                                ) : (
                                  <span className="text-[10px] opacity-60 bg-slate-500/10 px-2 py-0.5 rounded-full">
                                    {lang === 'ar' ? 'متوقفة' : 'Arrêt'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Vehicle Brand & Model + Location */}
                            <div>
                              <div className="font-bold text-xs flex items-center justify-between">
                                <span>{veh.brand} {veh.model}</span>
                                <span className="text-[10px] opacity-50 font-normal">{veh.department.slice(0, 20)}</span>
                              </div>
                              <div className="text-[10px] text-slate-400 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                                <MapPin className="w-3 h-3 text-emerald-500 shrink-0" />
                                <span className="truncate">{veh.currentLocationName}</span>
                              </div>
                            </div>

                            {/* Telemetry Pills Strip */}
                            <div className="grid grid-cols-4 gap-1.5 text-[10px] pt-1 border-t border-slate-100 dark:border-slate-800/80">
                              <div className="flex items-center gap-1 opacity-80">
                                <Key className={`w-3 h-3 ${veh.ignition ? 'text-emerald-500' : 'text-slate-400'}`} />
                                <span>{veh.ignition ? 'ON' : 'OFF'}</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-80">
                                <Fuel className="w-3 h-3 text-amber-500" />
                                <span>{veh.fuelLevelPct}%</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-80">
                                <Battery className="w-3 h-3 text-blue-500" />
                                <span>{veh.batteryVoltage}V</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-80 justify-end">
                                <span className="font-mono">{veh.todayDistanceKm}km</span>
                              </div>
                            </div>

                            {/* Driver strip & fast map icon */}
                            <div className="flex items-center justify-between pt-1 text-[11px]">
                              <span className="opacity-70 text-[10px]">
                                {veh.assignedDriver?.name || (lang === 'ar' ? 'بدون سائق' : 'Sans chauffeur')}
                              </span>

                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleFocusVehicleOnMap(veh);
                                  }}
                                  className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                                >
                                  <MapPin className="w-3 h-3" />
                                  <span>{lang === 'ar' ? 'تتبع' : 'Localiser'}</span>
                                </button>
                                <ChevronRight className="w-3.5 h-3.5 opacity-50" />
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* ==============================================================
                  TAB 2: CARTE / MAP (Interactive Leaflet Map View)
                 ============================================================== */}
              {activeMobileTab === 'map' && (
                <div className="h-full flex flex-col relative">
                  {/* Floating Top Map Controls */}
                  <div className="absolute top-2 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
                    <div className="bg-slate-900/90 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1.5 rounded-xl border border-slate-700 shadow-md pointer-events-auto flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>{movingVehicles.length} {lang === 'ar' ? 'في حركة' : 'en route'}</span>
                      <span className="text-slate-400">•</span>
                      <span>{stoppedVehicles.length} {lang === 'ar' ? 'متوقفة' : 'arrêt'}</span>
                    </div>

                    <div className="flex items-center gap-1 pointer-events-auto">
                      <button
                        onClick={() => setMapLayerType(mapLayerType === 'streets' ? 'satellite' : 'streets')}
                        title="Basculer satellite"
                        className="p-2 rounded-xl bg-slate-900/90 backdrop-blur-md text-white border border-slate-700 shadow-md hover:bg-slate-800 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (mapInstanceRef.current) {
                            const bounds = vehicles.map((v) => [v.latitude, v.longitude] as [number, number]);
                            mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30] });
                          }
                        }}
                        title="Centrer la flotte"
                        className="p-2 rounded-xl bg-slate-900/90 backdrop-blur-md text-white border border-slate-700 shadow-md hover:bg-slate-800 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-emerald-400" />
                      </button>
                    </div>
                  </div>

                  {/* Leaflet Map DOM Element */}
                  <div ref={mapContainerRef} className="w-full h-full bg-slate-950 z-10" />

                  {/* Floating Bottom Vehicle Drawer on Map */}
                  {mapSelectedVehicle && (
                    <div className={`absolute bottom-2 left-2 right-2 z-20 ${mobileDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200'} backdrop-blur-md border rounded-2xl p-3 shadow-xl space-y-2`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-500">
                            {mapSelectedVehicle.plate}
                          </span>
                          <span className="font-bold text-xs">
                            {mapSelectedVehicle.brand} {mapSelectedVehicle.model}
                          </span>
                        </div>

                        <button onClick={() => setMapSelectedVehicle(null)} className="opacity-60 hover:opacity-100 p-1">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                        <div className="p-1.5 rounded-lg bg-slate-500/10">
                          <div className="opacity-60">{lang === 'ar' ? 'السرعة' : 'Vitesse'}</div>
                          <div className="font-mono font-bold text-emerald-500 text-xs">
                            {mapSelectedVehicle.speedKmH} km/h
                          </div>
                        </div>
                        <div className="p-1.5 rounded-lg bg-slate-500/10">
                          <div className="opacity-60">{lang === 'ar' ? 'الوقود' : 'Carburant'}</div>
                          <div className="font-mono font-bold text-amber-500 text-xs">
                            {mapSelectedVehicle.fuelLevelPct}%
                          </div>
                        </div>
                        <div className="p-1.5 rounded-lg bg-slate-500/10">
                          <div className="opacity-60">{lang === 'ar' ? 'السائق' : 'Chauffeur'}</div>
                          <div className="font-bold truncate text-xs">
                            {mapSelectedVehicle.assignedDriver?.name.split(' ')[0] || 'N/A'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => setSelectedMobileVehicle(mapSelectedVehicle)}
                          className="flex-1 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                        >
                          <Gauge className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'لوحة القيادة' : 'Télématique'}</span>
                        </button>
                        {mapSelectedVehicle.assignedDriver?.phone && (
                          <a
                            href={`tel:${mapSelectedVehicle.assignedDriver.phone}`}
                            className="p-1.5 rounded-xl bg-slate-500/20 hover:bg-slate-500/30 text-emerald-500"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==============================================================
                  TAB 3: TRAJETS / TRIPS & REPLAY
                 ============================================================== */}
              {activeMobileTab === 'trips' && (
                <div className="p-3 space-y-3">
                  {/* Vehicle selector pills */}
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-1.5">
                      {lang === 'ar' ? 'اختيار المركبة' : 'Véhicule'}
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {vehicles.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => {
                            setSelectedTripVehicleId(v.id);
                            setTripProgress(30);
                            setIsTripPlaying(false);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            selectedTripVehicleId === v.id
                              ? 'bg-emerald-600 text-white'
                              : mobileDarkMode ? 'bg-slate-900 text-slate-300 border border-slate-800' : 'bg-white text-slate-700 border border-slate-200'
                          }`}
                        >
                          {v.plateCode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Date selector pills */}
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      onClick={() => setSelectedTripDate('today')}
                      className={`flex-1 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                        selectedTripDate === 'today'
                          ? 'bg-emerald-600 text-white'
                          : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {lang === 'ar' ? 'اليوم' : 'Aujourd\'hui'}
                    </button>
                    <button
                      onClick={() => setSelectedTripDate('yesterday')}
                      className={`flex-1 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                        selectedTripDate === 'yesterday'
                          ? 'bg-emerald-600 text-white'
                          : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {lang === 'ar' ? 'أمس' : 'Hier'}
                    </button>
                  </div>

                  {/* Trip Replay Mini Player Card */}
                  <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-3.5 space-y-3 shadow-sm`}>
                    <div className="flex items-center justify-between text-xs">
                      <div className="font-bold flex items-center gap-1.5">
                        <Route className="w-4 h-4 text-emerald-500" />
                        <span>{lang === 'ar' ? 'محاكاة خط السير' : 'Replay du Trajet'}</span>
                      </div>
                      <span className="font-mono text-emerald-500 font-bold">{tripProgress}%</span>
                    </div>

                    {/* Animated Progress Bar */}
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-200 rounded-full"
                        style={{ width: `${tripProgress}%` }}
                      />
                    </div>

                    {/* Player Controls */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => setTripProgress(0)}
                        className={`p-2 rounded-xl ${mobileDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'} cursor-pointer`}
                        title="Recommencer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => setIsTripPlaying(!isTripPlaying)}
                        className="w-10 h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
                      >
                        {isTripPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>

                      <div className="flex items-center gap-1">
                        {([1, 2, 4] as const).map((spd) => (
                          <button
                            key={spd}
                            onClick={() => setTripPlaySpeed(spd)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                              tripPlaySpeed === spd
                                ? 'bg-emerald-600 text-white'
                                : mobileDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Trip Summary KPIs */}
                  <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
                    <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-2.5 rounded-2xl`}>
                      <div className="text-[9px] opacity-60">{lang === 'ar' ? 'المسافة' : 'Distance'}</div>
                      <div className="font-mono font-bold text-emerald-500 text-xs mt-0.5">
                        {activeTripVehicle.todayDistanceKm} km
                      </div>
                    </div>
                    <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-2.5 rounded-2xl`}>
                      <div className="text-[9px] opacity-60">{lang === 'ar' ? 'المدة' : 'Durée'}</div>
                      <div className="font-mono font-bold text-xs mt-0.5">2h 45m</div>
                    </div>
                    <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-2.5 rounded-2xl`}>
                      <div className="text-[9px] opacity-60">{lang === 'ar' ? 'السرعة القصوى' : 'Vit. Max'}</div>
                      <div className="font-mono font-bold text-amber-500 text-xs mt-0.5">118 km/h</div>
                    </div>
                    <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-2.5 rounded-2xl`}>
                      <div className="text-[9px] opacity-60">{lang === 'ar' ? 'التوقفات' : 'Arrêts'}</div>
                      <div className="font-mono font-bold text-blue-500 text-xs mt-0.5">4</div>
                    </div>
                  </div>

                  {/* Chronological Timeline Stops */}
                  <div className="space-y-2 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                      {lang === 'ar' ? 'سجل المحطات والتوقفات' : 'Chronologie des Étapes'}
                    </div>

                    <div className="space-y-2">
                      <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-3 rounded-2xl flex items-start gap-2.5`}>
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                        <div>
                          <div className="font-bold text-xs">08:15 • Départ Rabat Agdal</div>
                          <div className="text-[10px] opacity-60">Contact allumé (Ignition ON) • Dépôt central</div>
                        </div>
                      </div>

                      <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-3 rounded-2xl flex items-start gap-2.5`}>
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1 shrink-0" />
                        <div>
                          <div className="font-bold text-xs">09:30 • Étape Casablanca Port</div>
                          <div className="text-[10px] opacity-60">Trajet: 87 km • Vit. moyenne 74 km/h</div>
                        </div>
                      </div>

                      <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border p-3 rounded-2xl flex items-start gap-2.5`}>
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-1 shrink-0" />
                        <div>
                          <div className="font-bold text-xs">10:15 • Arrêt Prolongé (45 min)</div>
                          <div className="text-[10px] opacity-60">Livraison administrative • Zone Portuaire</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==============================================================
                  TAB 4: ALERTES / NOTIFICATIONS
                 ============================================================== */}
              {activeMobileTab === 'alerts' && (
                <div className="p-3 space-y-3">
                  {/* Alert Filter Chips */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        onClick={() => setAlertFilter('all')}
                        className={`px-3 py-1 rounded-xl font-bold ${
                          alertFilter === 'all'
                            ? 'bg-emerald-600 text-white'
                            : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        {lang === 'ar' ? 'الكل' : 'Toutes'} ({alerts.length})
                      </button>
                      <button
                        onClick={() => setAlertFilter('critical')}
                        className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 ${
                          alertFilter === 'critical'
                            ? 'bg-rose-600 text-white'
                            : mobileDarkMode ? 'bg-slate-900 text-slate-400' : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                        {lang === 'ar' ? 'حرجة' : 'Critiques'}
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        setAcknowledgedAlertIds(alerts.map((a) => a.id));
                        showToast(lang === 'ar' ? 'تمت معاينة جميع التنبيهات' : 'Toutes les alertes acquittées');
                      }}
                      className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      {lang === 'ar' ? 'معاينة الكل' : 'Tout acquitter'}
                    </button>
                  </div>

                  {/* Alerts List */}
                  <div className="space-y-2.5">
                    {alerts
                      .filter((a) => (alertFilter === 'all' ? true : a.severity === alertFilter))
                      .map((alert) => {
                        const isAck = acknowledgedAlertIds.includes(alert.id) || alert.acknowledged;
                        const isCritical = alert.severity === 'critical';

                        return (
                          <div
                            key={alert.id}
                            className={`p-3.5 rounded-2xl border text-xs transition-all ${
                              isCritical && !isAck
                                ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 animate-pulse'
                                : mobileDarkMode
                                ? 'bg-slate-900 border-slate-800 text-slate-200'
                                : 'bg-white border-slate-200 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold text-xs">
                              <div className="flex items-center gap-1.5">
                                <AlertTriangle className={`w-3.5 h-3.5 ${isCritical ? 'text-rose-500' : 'text-amber-500'}`} />
                                <span className={isCritical ? 'text-rose-500 font-bold' : ''}>
                                  {lang === 'ar' ? alert.titleAr : alert.title}
                                </span>
                              </div>
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-500/20">
                                {alert.vehiclePlate}
                              </span>
                            </div>

                            <div className="text-[11px] opacity-75 mt-1 leading-relaxed">
                              {lang === 'ar' ? alert.messageAr : alert.message}
                            </div>

                            <div className="flex items-center justify-between text-[10px] opacity-60 mt-2 pt-2 border-t border-slate-500/20">
                              <span>{alert.timestamp}</span>

                              {!isAck ? (
                                <button
                                  onClick={() => {
                                    setAcknowledgedAlertIds((prev) => [...prev, alert.id]);
                                    showToast(lang === 'ar' ? 'تم تأكيد المعاينة' : 'Alerte acquittée');
                                  }}
                                  className="font-bold text-emerald-500 hover:underline cursor-pointer"
                                >
                                  {lang === 'ar' ? 'تأكيد المعاينة' : 'Acquitter'}
                                </button>
                              ) : (
                                <span className="text-emerald-500 flex items-center gap-1 font-bold">
                                  <Check className="w-3 h-3" />
                                  {lang === 'ar' ? 'تمت المعاينة' : 'Acquittée'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* ==============================================================
                  TAB 5: PROFIL / SETTINGS & SERVICES
                 ============================================================== */}
              {activeMobileTab === 'profile' && (
                <div className="p-3.5 space-y-3.5 text-xs">
                  {/* User Profile Card */}
                  <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-4 text-center shadow-sm space-y-2`}>
                    <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-lg mx-auto shadow-md">
                      {currentUser.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-sm">{currentUser.name}</div>
                      <div className="text-[11px] opacity-65">{currentUser.department}</div>
                      <div className="mt-1.5 inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                        {currentRole === 'admin' 
                          ? (lang === 'ar' ? 'مدير عام النظام' : 'ADMINISTRATEUR FLOTTE')
                          : currentRole === 'manager'
                          ? (lang === 'ar' ? 'مسير أسطول' : 'RESPONSABLE D\'EXPLOITATION')
                          : (lang === 'ar' ? 'مستشار مراقبة' : 'AUDITEUR CONSULTANT')}
                      </div>
                    </div>
                  </div>

                  {/* Eco-Driving Score Widget */}
                  <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-3.5 space-y-2 shadow-sm`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold">
                        <Leaf className="w-4 h-4 text-emerald-500" />
                        <span>{lang === 'ar' ? 'مؤشر السياقة الاقتصادية' : 'Score Éco-Conduite'}</span>
                      </div>
                      <span className="font-mono font-bold text-sm text-emerald-500">88 / 100</span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] pt-1">
                      <div className="p-1.5 rounded-xl bg-slate-500/10">
                        <div className="opacity-60">{lang === 'ar' ? 'فرملة حادة' : 'Freinages'}</div>
                        <div className="font-bold text-xs mt-0.5">2</div>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-500/10">
                        <div className="opacity-60">{lang === 'ar' ? 'تسارع' : 'Accélérations'}</div>
                        <div className="font-bold text-xs mt-0.5">1</div>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-500/10">
                        <div className="opacity-60">{lang === 'ar' ? 'اقتصاد CO2' : 'CO2 Épargné'}</div>
                        <div className="font-bold text-xs mt-0.5 text-emerald-500">18.4 kg</div>
                      </div>
                    </div>
                  </div>

                  {/* Application Settings & Toggles */}
                  <div className={`${mobileDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-3 space-y-2.5 shadow-sm`}>
                    <div className="flex items-center justify-between py-1">
                      <div className="font-medium">{lang === 'fr' ? 'Langue de l\'application' : 'لغة التطبيق'}</div>
                      <button
                        onClick={onToggleLang}
                        className="font-bold text-emerald-500 px-2 py-0.5 rounded-lg bg-emerald-500/10"
                      >
                        {lang === 'fr' ? 'العربية (AR)' : 'Français (FR)'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between py-1 border-t border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="font-medium">{lang === 'ar' ? 'الوضع المظلم' : 'Thème Sombre'}</div>
                        <div className="text-[10px] opacity-60">{lang === 'ar' ? 'واجهة ليلية' : 'Mode nuit'}</div>
                      </div>
                      <button
                        onClick={() => setMobileDarkMode(!mobileDarkMode)}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                          mobileDarkMode ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          mobileDarkMode ? 'translate-x-4' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between py-1 border-t border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="font-medium">{lang === 'ar' ? 'محاكاة وضع دون اتصال' : 'Simuler Mode Hors-Ligne'}</div>
                        <div className="text-[10px] opacity-60">{lang === 'ar' ? 'مناطق الأطلس المعزولة' : 'Pour zones rurales sans 4G'}</div>
                      </div>
                      <button
                        onClick={() => setIsOfflineMode(!isOfflineMode)}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                          isOfflineMode ? 'bg-amber-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          isOfflineMode ? 'translate-x-4' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>
                  </div>

                  {/* CNDP & Sovereignty badge with official logo */}
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-2">
                    <FlotteMaestroLogo size={44} className="mx-auto rounded-xl shadow-md" />
                    <div className="flex items-center justify-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                      <ShieldCheck className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'تطبيق رسمي مطابق لقوانين CNDP & DGSSI' : 'Application Officielle FlotteMaestro'}</span>
                    </div>
                    <div className="text-[10px] opacity-70">
                      FlotteMaestro Mobile v3.4.0 • Build TrakMaroc GPS
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ==============================================================
            THE 5-ELEMENT MOBILE BOTTOM NAVIGATION BAR
           ============================================================== */}
        <div className={`h-16 ${mobileDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200'} backdrop-blur-md border-t flex items-center justify-around px-2 shrink-0 z-30 transition-colors`}>
          
          {/* Tab 1: Unités / Flotte */}
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('units');
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer ${
              activeMobileTab === 'units'
                ? 'text-emerald-500 dark:text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'units' ? 'bg-emerald-500/15' : ''}`}>
              <Car className="w-4 h-4" />
            </div>
            <span className="text-[10px] leading-none">
              {lang === 'ar' ? 'الوحدات' : 'Unités'}
            </span>
          </button>

          {/* Tab 2: Carte / Map */}
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('map');
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer ${
              activeMobileTab === 'map'
                ? 'text-emerald-500 dark:text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'map' ? 'bg-emerald-500/15' : ''}`}>
              <MapPin className="w-4 h-4" />
            </div>
            <span className="text-[10px] leading-none">
              {lang === 'ar' ? 'الخريطة' : 'Carte'}
            </span>
          </button>

          {/* Tab 3: Trajets / History */}
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('trips');
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer ${
              activeMobileTab === 'trips'
                ? 'text-emerald-500 dark:text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'trips' ? 'bg-emerald-500/15' : ''}`}>
              <Route className="w-4 h-4" />
            </div>
            <span className="text-[10px] leading-none">
              {lang === 'ar' ? 'المسارات' : 'Trajets'}
            </span>
          </button>

          {/* Tab 4: Alertes / Notifications */}
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('alerts');
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 relative transition-all cursor-pointer ${
              activeMobileTab === 'alerts'
                ? 'text-emerald-500 dark:text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl relative transition-colors ${activeMobileTab === 'alerts' ? 'bg-emerald-500/15' : ''}`}>
              <Bell className="w-4 h-4" />
              {unreadAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-[8px] font-bold text-white flex items-center justify-center animate-pulse">
                  {unreadAlerts.length}
                </span>
              )}
            </div>
            <span className="text-[10px] leading-none">
              {lang === 'ar' ? 'التنبيهات' : 'Alertes'}
            </span>
          </button>

          {/* Tab 5: Profil / Services */}
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('profile');
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer ${
              activeMobileTab === 'profile'
                ? 'text-emerald-500 dark:text-emerald-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'profile' ? 'bg-emerald-500/15' : ''}`}>
              <User className="w-4 h-4" />
            </div>
            <span className="text-[10px] leading-none">
              {lang === 'ar' ? 'حسابي' : 'Profil'}
            </span>
          </button>
        </div>

        {/* iPhone Screen Home Indicator Bar */}
        <div className={`h-4 ${mobileDarkMode ? 'bg-slate-900' : 'bg-white'} flex items-center justify-center shrink-0 transition-colors`}>
          <div className="w-28 h-1 bg-slate-400/60 dark:bg-slate-600 rounded-full" />
        </div>

      </div>
    </div>
  );
};
