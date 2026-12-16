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
  const mobileTileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const [mapLayerType, setMapLayerType] = useState<'streets' | 'satellite'>('streets');
  const [mapSelectedVehicle, setMapSelectedVehicle] = useState<Vehicle | null>(vehicles[0] || null);
  const [selectedAlertOnMap, setSelectedAlertOnMap] = useState<AlertNotification | null>(null);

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

  // Initialize and update mobile Leaflet map (only displays the selected vehicle)
  useEffect(() => {
    if (activeMobileTab !== 'map' || !mapContainerRef.current) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        mobileTileLayerRef.current = null;
        markersRef.current = {};
      }
      return;
    }

    const activeVeh = mapSelectedVehicle || vehicles[0];
    const centerLat = activeVeh ? activeVeh.latitude : 33.5731;
    const centerLng = activeVeh ? activeVeh.longitude : -7.5898;

    // Re-create map if container changed or not initialized
    if (!mapInstanceRef.current || mapInstanceRef.current.getContainer() !== mapContainerRef.current) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
      }
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([centerLat, centerLng], 15);

      const tile = L.tileLayer(
        mapLayerType === 'streets'
          ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(map);

      mobileTileLayerRef.current = tile;
      mapInstanceRef.current = map;
    } else {
      if (mobileTileLayerRef.current) {
        mapInstanceRef.current.removeLayer(mobileTileLayerRef.current);
      }
      const newTile = L.tileLayer(
        mapLayerType === 'streets'
          ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19 }
      ).addTo(mapInstanceRef.current);
      mobileTileLayerRef.current = newTile;

      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 100);
    }

    const map = mapInstanceRef.current;
    if (!map || !activeVeh) return;

    // Clear old markers so ONLY the selected vehicle is shown on the map
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};

    const isAlertFocus = Boolean(selectedAlertOnMap);
    const isCriticalAlert = selectedAlertOnMap?.severity === 'critical';
    const isMoving = activeVeh.status === 'active' && activeVeh.speedKmH > 0;
    const isStopped = activeVeh.status === 'stopped' || activeVeh.status === 'idle';
    const markerColor = isAlertFocus
      ? isCriticalAlert
        ? '#e11d48'
        : '#d97706'
      : isMoving
      ? '#10b981'
      : isStopped
      ? '#f59e0b'
      : '#64748b';

    const pulseRingHtml = isAlertFocus
      ? `<div style="position: absolute; width: 54px; height: 54px; border-radius: 50%; background: ${
          isCriticalAlert ? 'rgba(225, 29, 72, 0.28)' : 'rgba(217, 119, 6, 0.28)'
        }; border: 2px solid ${markerColor}; top: -11px; left: -11px;"></div>`
      : '';

    const customIcon = L.divIcon({
      className: 'custom-mobile-marker',
      html: `
        <div style="transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; cursor: pointer; position: relative;">
          <div style="position: relative; width: 34px; height: 34px;">
            ${pulseRingHtml}
            <div style="position: relative; background-color: ${markerColor}; border: 2.5px solid #ffffff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 6px 14px rgba(0,0,0,0.35); transform: rotate(${activeVeh.headingDeg || 0}deg);">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 19 21 12 17 5 21 12 2"></polygon>
              </svg>
            </div>
          </div>
          <div style="background: rgba(15, 23, 42, 0.92); color: #ffffff; padding: 2px 7px; border-radius: 6px; font-size: 9px; font-family: monospace; font-weight: bold; margin-top: 4px; white-space: nowrap; border: 1px solid rgba(255,255,255,0.25); box-shadow: 0 2px 6px rgba(0,0,0,0.25);">
            ${activeVeh.plate} • ${activeVeh.speedKmH} km/h
          </div>
        </div>
      `,
      iconSize: [44, 52],
      iconAnchor: [22, 26],
    });

    const marker = L.marker([activeVeh.latitude, activeVeh.longitude], { icon: customIcon }).addTo(map);
    if (selectedAlertOnMap) {
      marker.bindPopup(
        `<div style="font-family: sans-serif; font-size: 11px; line-height: 1.35; color: #0f172a;">
          <div style="font-weight: 700; color: ${isCriticalAlert ? '#e11d48' : '#d97706'}; margin-bottom: 2px;">
            ${lang === 'ar' ? selectedAlertOnMap.titleAr : selectedAlertOnMap.title}
          </div>
          <div style="font-weight: 600;">${activeVeh.plate} (${activeVeh.brand} ${activeVeh.model})</div>
          <div style="font-family: monospace; font-size: 10px; color: #475569; margin-top: 2px;">
            GPS: ${activeVeh.latitude.toFixed(4)}, ${activeVeh.longitude.toFixed(4)}
          </div>
        </div>`,
        { closeButton: false, offset: [0, -14] }
      ).openPopup();
    }

    markersRef.current[activeVeh.id] = marker;
    map.setView([activeVeh.latitude, activeVeh.longitude], 15, { animate: true });
  }, [activeMobileTab, mapLayerType, vehicles, mapSelectedVehicle, selectedAlertOnMap, lang]);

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

  // Switch to Map tab centered on a specific vehicle (shows only that vehicle)
  const handleFocusVehicleOnMap = (veh: Vehicle) => {
    setSelectedMobileVehicle(null);
    setSelectedAlertOnMap(null);
    setMapSelectedVehicle(veh);
    setActiveMobileTab('map');
  };

  // Click on a notification: redirect to Map with marker at exact place where the vehicle was
  const handleFocusAlertOnMap = (alert: AlertNotification) => {
    const matchedVeh =
      vehicles.find((v) => v.id === alert.vehicleId || v.plate === alert.vehiclePlate) ||
      vehicles[0];
    if (!matchedVeh) return;

    const exactLat = typeof alert.latitude === 'number' ? alert.latitude : matchedVeh.latitude;
    const exactLng = typeof alert.longitude === 'number' ? alert.longitude : matchedVeh.longitude;
    const exactSpeed = typeof alert.speed === 'number' ? alert.speed : matchedVeh.speedKmH;

    const vehicleAtAlertPosition: Vehicle = {
      ...matchedVeh,
      latitude: exactLat,
      longitude: exactLng,
      speedKmH: exactSpeed,
    };

    setSelectedMobileVehicle(null);
    setSelectedAlertOnMap(alert);
    setMapSelectedVehicle(vehicleAtAlertPosition);
    setActiveMobileTab('map');
  };

  // Selected vehicle for trip history tab
  const activeTripVehicle = vehicles.find((v) => v.id === selectedTripVehicleId) || vehicles[0];

  return (
    <div
      style={{ colorScheme: 'light' }}
      className="flex-1 bg-slate-100 text-slate-900 flex flex-col items-center justify-center p-3 md:p-6 min-h-[calc(100vh-4rem)] transition-colors"
    >
      {/* Top Banner Control Bar outside phone */}
      <div className="mb-3 flex items-center justify-between w-full max-w-[400px] text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <FlotteMaestroLogo size={22} className="rounded-md shadow-2xs" />
          <span className="font-semibold text-slate-800">
            {lang === 'ar' ? 'تطبيق الجوال (FlotteMaestro Mobile)' : 'Application Mobile FlotteMaestro (iOS & Android)'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
            <Sun className="w-3 h-3 text-amber-500" />
            <span>{lang === 'ar' ? 'الوضع النهاري' : 'Mode Clair'}</span>
          </span>

          <button
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs border border-slate-200 shadow-2xs transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'الرجوع للبوابة' : 'Quitter l\'aperçu'}
          </button>
        </div>
      </div>

      {/* Realistic Mobile Device Mockup (iPhone 16 Pro styling - Permanent Light Mode) */}
      <div className="w-full max-w-[390px] h-[780px] bg-slate-50 text-slate-900 border-[10px] border-slate-800 rounded-[50px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col relative select-none">
        
        {/* Hardware Dynamic Island & Phone Top Status Bar */}
        <div className="h-11 bg-white text-slate-800 text-[11px] px-6 flex items-center justify-between font-mono pt-1 shrink-0 z-40">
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
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span className="text-[10px] font-bold">5G</span>
            <div className="flex items-center gap-0.5">
              <span className="text-[10px]">94%</span>
              <Battery className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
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
        <div className="bg-white/95 border-slate-200 backdrop-blur-md border-b px-4 py-2.5 flex items-center justify-between shrink-0 z-30">
          <div className="flex items-center gap-2.5">
            {selectedMobileVehicle ? (
              <button
                onClick={() => setSelectedMobileVehicle(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <FlotteMaestroLogo size={32} className="rounded-xl shadow-sm" />
            )}

            <div>
              <div className="text-xs font-bold leading-tight flex items-center gap-1.5 text-slate-900">
                <span>{selectedMobileVehicle ? selectedMobileVehicle.plateCode : 'FlotteMaestro'}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 font-medium">
                  🇲🇦 MA
                </span>
              </div>
              <div className="text-[10px] text-slate-500 leading-none mt-0.5">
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
              className="text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {lang === 'fr' ? 'عربي' : 'FR'}
            </button>

            {/* Notification bell */}
            <button
              onClick={() => setActiveMobileTab('alerts')}
              className="relative p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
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
          <div className="absolute inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border-slate-200 text-slate-900 border rounded-3xl p-4.5 max-w-xs w-full shadow-2xl space-y-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <Power className="w-5 h-5" />
              </div>
              <div className="text-center">
                <div className="text-sm font-bold text-slate-900">
                  {immobilizedVehicles[immobilizerConfirmVehicle.id] ?? immobilizerConfirmVehicle.immobilizerActive
                    ? (lang === 'ar' ? 'استعادة إمداد الوقود؟' : 'Rétablir l\'alimentation moteur ?')
                    : (lang === 'ar' ? 'تفعيل قطع المحرك عن بعد؟' : 'Coupure moteur à distance ?')}
                </div>
                <div className="text-[11px] text-slate-600 mt-1">
                  {lang === 'ar'
                    ? `المركبة: ${immobilizerConfirmVehicle.plateCode}. سيتم تطبيق الأمر فوراً عبر بروتوكول Teltonika الآمن.`
                    : `Véhicule: ${immobilizerConfirmVehicle.plateCode}. La commande sécurisée sera transmise instantanément via le protocole Teltonika.`}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => setImmobilizerConfirmVehicle(null)}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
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
        <div className="flex-1 overflow-y-auto relative bg-slate-50 text-slate-900">
          
          {/* ==============================================================
              VIEW 1: VEHICLE DETAIL (When user clicks a vehicle)
             ============================================================== */}
          {selectedMobileVehicle ? (
            <div className="p-3.5 space-y-3">
              {/* License Plate Cartouche & Status */}
              <div className="bg-white border-slate-200 border rounded-3xl p-4 space-y-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  {/* Moroccan standard plate display */}
                  <div className="inline-flex items-center border-2 border-slate-400 rounded-lg px-2.5 py-1 bg-amber-50 text-slate-900 font-mono font-bold text-sm tracking-wider shadow-inner">
                    <span>{selectedMobileVehicle.plate}</span>
                  </div>

                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                    selectedMobileVehicle.status === 'active' && selectedMobileVehicle.speedKmH > 0
                      ? 'bg-emerald-100 text-emerald-700'
                      : selectedMobileVehicle.status === 'idle'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      selectedMobileVehicle.status === 'active' && selectedMobileVehicle.speedKmH > 0
                        ? 'bg-emerald-600 animate-pulse'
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
                  <div className="font-bold text-sm text-slate-900">{selectedMobileVehicle.brand} {selectedMobileVehicle.model}</div>
                  <div className="text-[11px] text-slate-500">{selectedMobileVehicle.department}</div>
                  <div className="text-[10px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                    <MapPin className="w-3 h-3" />
                    <span>{selectedMobileVehicle.currentLocationName}</span>
                  </div>
                </div>

                {/* Telemetry Gauge Grid */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-center">
                  <div className="bg-slate-100 p-2 rounded-2xl">
                    <div className="text-[10px] text-slate-600 flex items-center justify-center gap-1">
                      <Gauge className="w-3 h-3 text-emerald-600" />
                      {lang === 'ar' ? 'السرعة' : 'Vitesse'}
                    </div>
                    <div className="font-mono font-bold text-emerald-600 text-sm mt-0.5">
                      {selectedMobileVehicle.speedKmH} <span className="text-[9px]">km/h</span>
                    </div>
                  </div>

                  <div className="bg-slate-100 p-2 rounded-2xl">
                    <div className="text-[10px] text-slate-600 flex items-center justify-center gap-1">
                      <Fuel className="w-3 h-3 text-amber-600" />
                      {lang === 'ar' ? 'الوقود' : 'Carburant'}
                    </div>
                    <div className="font-mono font-bold text-amber-600 text-sm mt-0.5">
                      {selectedMobileVehicle.fuelLevelPct}%
                    </div>
                  </div>

                  <div className="bg-slate-100 p-2 rounded-2xl">
                    <div className="text-[10px] text-slate-600 flex items-center justify-center gap-1">
                      <Battery className="w-3 h-3 text-blue-600" />
                      {lang === 'ar' ? 'البطارية' : 'Batterie'}
                    </div>
                    <div className="font-mono font-bold text-blue-600 text-sm mt-0.5">
                      {selectedMobileVehicle.batteryVoltage}V
                    </div>
                  </div>
                </div>

                {/* Additional metrics */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div className="flex items-center justify-between p-2 rounded-xl bg-slate-100 text-slate-800">
                    <span className="text-slate-500">{lang === 'ar' ? 'المسافة اليومية' : 'Km Aujourd\'hui'}</span>
                    <span className="font-mono font-bold">{selectedMobileVehicle.todayDistanceKm} km</span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-xl bg-slate-100 text-slate-800">
                    <span className="text-slate-500">{lang === 'ar' ? 'العداد الإجمالي' : 'Odomètre Total'}</span>
                    <span className="font-mono font-bold">{Math.round(selectedMobileVehicle.odometerKm / 1000)}k km</span>
                  </div>
                </div>
              </div>

              {/* Driver Card */}
              <div className="bg-white border-slate-200 border rounded-3xl p-3.5 space-y-2.5 shadow-sm text-xs">
                <div className="font-bold text-[10px] uppercase tracking-wider text-slate-500">
                  {lang === 'ar' ? 'السائق المعين' : 'Conducteur Assigné'}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center text-xs">
                      {selectedMobileVehicle.assignedDriver?.name.slice(0, 2).toUpperCase() || 'CH'}
                    </div>
                    <div>
                      <div className="font-bold leading-tight text-slate-900">
                        {selectedMobileVehicle.assignedDriver?.name || (lang === 'ar' ? 'غير معين' : 'Non assigné')}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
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
                  className="p-3 rounded-2xl font-bold flex items-center justify-center gap-2 border transition-transform active:scale-95 cursor-pointer bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                >
                  <Route className="w-4 h-4 text-emerald-600" />
                  <span>{lang === 'ar' ? 'سجل الرحلة' : 'Rejouer Trajet'}</span>
                </button>
              </div>

              {/* Remote Immobilizer Action Button */}
              <button
                onClick={() => setImmobilizerConfirmVehicle(selectedMobileVehicle)}
                className={`w-full p-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  immobilizedVehicles[selectedMobileVehicle.id] ?? selectedMobileVehicle.immobilizerActive
                    ? 'bg-rose-600 text-white border-rose-500'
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
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={lang === 'ar' ? 'بحث بالترقيم، السائق، الطراز...' : 'Rechercher immatriculation, chauffeur...'}
                      className="w-full pl-9 pr-8 py-2 rounded-2xl text-xs border outline-none transition-colors bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500"
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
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
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lang === 'ar' ? 'الكل' : 'Tous'} ({vehicles.length})
                    </button>
                    <button
                      onClick={() => setUnitFilter('moving')}
                      className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                        unitFilter === 'moving'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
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
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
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
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      {lang === 'ar' ? 'غير متصلة' : 'Hors-ligne'} ({offlineVehicles.length})
                    </button>
                  </div>

                  {/* Vehicle Units List */}
                  <div className="space-y-2.5">
                    {filteredVehicles.length === 0 ? (
                      <div className="p-8 text-center text-slate-500 text-xs">
                        {lang === 'ar' ? 'لا توجد مركبات تطابق البحث' : 'Aucun véhicule ne correspond aux critères'}
                      </div>
                    ) : (
                      filteredVehicles.map((veh) => {
                        const isMoving = veh.status === 'active' && veh.speedKmH > 0;

                        return (
                          <div
                            key={veh.id}
                            className="bg-white border-slate-200 hover:border-emerald-300 border rounded-2xl p-3.5 space-y-2.5 shadow-2xs transition-all cursor-pointer"
                            onClick={() => setSelectedMobileVehicle(veh)}
                          >
                            {/* Card Top: Moroccan Plate + Speed Status Badge */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-md bg-amber-50 text-slate-900 border border-amber-300">
                                  {veh.plate}
                                </div>
                                <span className="text-[10px] text-slate-500 font-mono font-semibold">
                                  {veh.plateCode}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isMoving ? (
                                  <span className="font-mono text-emerald-700 font-bold text-xs bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                                    {veh.speedKmH} km/h
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
                                    {lang === 'ar' ? 'متوقفة' : 'Arrêt'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Vehicle Brand & Model + Location */}
                            <div>
                              <div className="font-bold text-xs flex items-center justify-between text-slate-900">
                                <span>{veh.brand} {veh.model}</span>
                                <span className="text-[10px] text-slate-500 font-normal">{veh.department.slice(0, 20)}</span>
                              </div>
                              <div className="text-[10px] text-slate-600 flex items-center gap-1 mt-0.5 truncate">
                                <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span className="truncate">{veh.currentLocationName}</span>
                              </div>
                            </div>

                            {/* Telemetry Pills Strip */}
                            <div className="grid grid-cols-4 gap-1.5 text-[10px] pt-1 border-t border-slate-100 text-slate-700">
                              <div className="flex items-center gap-1">
                                <Key className={`w-3 h-3 ${veh.ignition ? 'text-emerald-600' : 'text-slate-400'}`} />
                                <span>{veh.ignition ? 'ON' : 'OFF'}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Fuel className="w-3 h-3 text-amber-600" />
                                <span>{veh.fuelLevelPct}%</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Battery className="w-3 h-3 text-blue-600" />
                                <span>{veh.batteryVoltage}V</span>
                              </div>
                              <div className="flex items-center gap-1 justify-end">
                                <span className="font-mono">{veh.todayDistanceKm}km</span>
                              </div>
                            </div>

                            {/* Driver strip & fast map icon */}
                            <div className="flex items-center justify-between pt-1 text-[11px]">
                              <span className="text-slate-500 text-[10px]">
                                {veh.assignedDriver?.name || (lang === 'ar' ? 'بدون سائق' : 'Sans chauffeur')}
                              </span>

                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleFocusVehicleOnMap(veh);
                                  }}
                                  className="text-[10px] font-bold text-emerald-600 hover:underline flex items-center gap-1"
                                >
                                  <MapPin className="w-3 h-3" />
                                  <span>{lang === 'ar' ? 'تتبع' : 'Localiser'}</span>
                                </button>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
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
                  TAB 2: CARTE / MAP (Interactive Single-Vehicle Leaflet Map View)
                 ============================================================== */}
              {activeMobileTab === 'map' && (
                <div className="h-full flex flex-col relative">
                  {/* Floating Top Map Controls: Selected Vehicle Indicator & Layer/Center Controls */}
                  <div className="absolute top-2 left-3 right-3 z-20 flex flex-col gap-1.5 pointer-events-none">
                    <div className="flex items-center justify-between">
                      <div className="bg-white/95 backdrop-blur-md text-slate-900 text-[10px] font-bold px-3 py-1.5 rounded-xl border border-slate-200 shadow-md pointer-events-auto flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${selectedAlertOnMap ? 'bg-rose-500 animate-ping' : 'bg-emerald-500 animate-pulse'}`} />
                        <span className="font-mono">{(mapSelectedVehicle || vehicles[0])?.plate}</span>
                        <span className="text-slate-400">•</span>
                        <span>
                          {selectedAlertOnMap
                            ? (lang === 'ar' ? 'موقع التنبيه الدقيق' : 'Position exacte de l\'alerte')
                            : (lang === 'ar' ? 'تتبع المركبة المحددة' : 'Véhicule sélectionné')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 pointer-events-auto">
                        <button
                          onClick={() => setMapLayerType(mapLayerType === 'streets' ? 'satellite' : 'streets')}
                          title="Basculer satellite"
                          className="p-2 rounded-xl bg-white/95 backdrop-blur-md text-slate-800 border border-slate-200 shadow-md hover:bg-slate-50 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            const activeVeh = mapSelectedVehicle || vehicles[0];
                            if (mapInstanceRef.current && activeVeh) {
                              mapInstanceRef.current.setView([activeVeh.latitude, activeVeh.longitude], 15, { animate: true });
                            }
                          }}
                          title="Centrer sur le véhicule"
                          className="p-2 rounded-xl bg-white/95 backdrop-blur-md text-slate-800 border border-slate-200 shadow-md hover:bg-slate-50 cursor-pointer"
                        >
                          <Compass className="w-3.5 h-3.5 text-emerald-600" />
                        </button>
                      </div>
                    </div>

                    {/* Quick Single-Vehicle Selector Strip so user can switch which vehicle is displayed */}
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar pointer-events-auto">
                      {vehicles.map((v) => {
                        const isSelected = (mapSelectedVehicle || vehicles[0])?.id === v.id;
                        return (
                          <button
                            key={v.id}
                            onClick={() => {
                              setSelectedAlertOnMap(null);
                              setMapSelectedVehicle(v);
                            }}
                            className={`px-2 py-1 rounded-lg text-[9px] font-mono font-bold whitespace-nowrap shadow-xs border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {v.plate}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Leaflet Map DOM Element */}
                  <div ref={mapContainerRef} className="w-full h-full bg-slate-200 z-10" />

                  {/* Floating Bottom Vehicle & Alert Context Drawer on Map */}
                  {(mapSelectedVehicle || vehicles[0]) && (() => {
                    const currentMapVeh = mapSelectedVehicle || vehicles[0];
                    return (
                      <div className="absolute bottom-2 left-2 right-2 z-20 bg-white/95 border-slate-200 text-slate-900 backdrop-blur-md border rounded-2xl p-3 shadow-xl space-y-2">
                        {selectedAlertOnMap && (
                          <div className={`px-2.5 py-1.5 rounded-xl border text-[10px] flex items-start justify-between gap-2 ${
                            selectedAlertOnMap.severity === 'critical'
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}>
                            <div className="space-y-0.5">
                              <div className="font-bold flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>{lang === 'ar' ? selectedAlertOnMap.titleAr : selectedAlertOnMap.title}</span>
                              </div>
                              <div className="opacity-80 font-mono text-[9px]">
                                GPS: {currentMapVeh.latitude.toFixed(4)}, {currentMapVeh.longitude.toFixed(4)} • {selectedAlertOnMap.timestamp}
                              </div>
                            </div>
                            <button
                              onClick={() => setSelectedAlertOnMap(null)}
                              className="opacity-60 hover:opacity-100 p-0.5 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
                              {currentMapVeh.plate}
                            </span>
                            <span className="font-bold text-xs text-slate-900">
                              {currentMapVeh.brand} {currentMapVeh.model}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 truncate max-w-[130px]">
                            {currentMapVeh.currentLocationName}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                          <div className="p-1.5 rounded-lg bg-slate-100">
                            <div className="text-slate-500">{lang === 'ar' ? 'السرعة' : 'Vitesse'}</div>
                            <div className="font-mono font-bold text-emerald-600 text-xs">
                              {currentMapVeh.speedKmH} km/h
                            </div>
                          </div>
                          <div className="p-1.5 rounded-lg bg-slate-100">
                            <div className="text-slate-500">{lang === 'ar' ? 'الوقود' : 'Carburant'}</div>
                            <div className="font-mono font-bold text-amber-600 text-xs">
                              {currentMapVeh.fuelLevelPct}%
                            </div>
                          </div>
                          <div className="p-1.5 rounded-lg bg-slate-100">
                            <div className="text-slate-500">{lang === 'ar' ? 'السائق' : 'Chauffeur'}</div>
                            <div className="font-bold truncate text-xs text-slate-800">
                              {currentMapVeh.assignedDriver?.name.split(' ')[0] || 'N/A'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => setSelectedMobileVehicle(currentMapVeh)}
                            className="flex-1 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Gauge className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'لوحة القيادة' : 'Télématique'}</span>
                          </button>
                          {currentMapVeh.assignedDriver?.phone && (
                            <a
                              href={`tel:${currentMapVeh.assignedDriver.phone}`}
                              className="p-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* ==============================================================
                  TAB 3: TRAJETS / TRIPS & REPLAY
                 ============================================================== */}
              {activeMobileTab === 'trips' && (
                <div className="p-3 space-y-3">
                  {/* Vehicle selector pills */}
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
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
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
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
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lang === 'ar' ? 'اليوم' : 'Aujourd\'hui'}
                    </button>
                    <button
                      onClick={() => setSelectedTripDate('yesterday')}
                      className={`flex-1 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                        selectedTripDate === 'yesterday'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lang === 'ar' ? 'أمس' : 'Hier'}
                    </button>
                  </div>

                  {/* Trip Replay Mini Player Card */}
                  <div className="bg-white border-slate-200 border rounded-3xl p-3.5 space-y-3 shadow-sm">
                    <div className="flex items-center justify-between text-xs">
                      <div className="font-bold flex items-center gap-1.5 text-slate-900">
                        <Route className="w-4 h-4 text-emerald-600" />
                        <span>{lang === 'ar' ? 'محاكاة خط السير' : 'Replay du Trajet'}</span>
                      </div>
                      <span className="font-mono text-emerald-600 font-bold">{tripProgress}%</span>
                    </div>

                    {/* Animated Progress Bar */}
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-200 rounded-full"
                        style={{ width: `${tripProgress}%` }}
                      />
                    </div>

                    {/* Player Controls */}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() => setTripProgress(0)}
                        className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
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
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                              tripPlaySpeed === spd
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
                    <div className="bg-white border-slate-200 border p-2.5 rounded-2xl">
                      <div className="text-[9px] text-slate-500">{lang === 'ar' ? 'المسافة' : 'Distance'}</div>
                      <div className="font-mono font-bold text-emerald-600 text-xs mt-0.5">
                        {activeTripVehicle.todayDistanceKm} km
                      </div>
                    </div>
                    <div className="bg-white border-slate-200 border p-2.5 rounded-2xl">
                      <div className="text-[9px] text-slate-500">{lang === 'ar' ? 'المدة' : 'Durée'}</div>
                      <div className="font-mono font-bold text-slate-900 text-xs mt-0.5">2h 45m</div>
                    </div>
                    <div className="bg-white border-slate-200 border p-2.5 rounded-2xl">
                      <div className="text-[9px] text-slate-500">{lang === 'ar' ? 'السرعة القصوى' : 'Vit. Max'}</div>
                      <div className="font-mono font-bold text-amber-600 text-xs mt-0.5">118 km/h</div>
                    </div>
                    <div className="bg-white border-slate-200 border p-2.5 rounded-2xl">
                      <div className="text-[9px] text-slate-500">{lang === 'ar' ? 'التوقفات' : 'Arrêts'}</div>
                      <div className="font-mono font-bold text-blue-600 text-xs mt-0.5">4</div>
                    </div>
                  </div>

                  {/* Chronological Timeline Stops */}
                  <div className="space-y-2 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {lang === 'ar' ? 'سجل المحطات والتوقفات' : 'Chronologie des Étapes'}
                    </div>

                    <div className="space-y-2">
                      <div className="bg-white border-slate-200 border p-3 rounded-2xl flex items-start gap-2.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                        <div>
                          <div className="font-bold text-xs text-slate-900">08:15 • Départ Rabat Agdal</div>
                          <div className="text-[10px] text-slate-500">Contact allumé (Ignition ON) • Dépôt central</div>
                        </div>
                      </div>

                      <div className="bg-white border-slate-200 border p-3 rounded-2xl flex items-start gap-2.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1 shrink-0" />
                        <div>
                          <div className="font-bold text-xs text-slate-900">09:30 • Étape Casablanca Port</div>
                          <div className="text-[10px] text-slate-500">Trajet: 87 km • Vit. moyenne 74 km/h</div>
                        </div>
                      </div>

                      <div className="bg-white border-slate-200 border p-3 rounded-2xl flex items-start gap-2.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-1 shrink-0" />
                        <div>
                          <div className="font-bold text-xs text-slate-900">10:15 • Arrêt Prolongé (45 min)</div>
                          <div className="text-[10px] text-slate-500">Livraison administrative • Zone Portuaire</div>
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
                        className={`px-3 py-1 rounded-xl font-bold cursor-pointer ${
                          alertFilter === 'all'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {lang === 'ar' ? 'الكل' : 'Toutes'} ({alerts.length})
                      </button>
                      <button
                        onClick={() => setAlertFilter('critical')}
                        className={`px-3 py-1 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
                          alertFilter === 'critical'
                            ? 'bg-rose-600 text-white'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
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
                      className="text-[10px] font-bold text-emerald-600 hover:underline cursor-pointer"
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
                            onClick={() => handleFocusAlertOnMap(alert)}
                            className={`p-3.5 rounded-2xl border text-xs transition-all cursor-pointer hover:shadow-md active:scale-[0.99] ${
                              isCritical && !isAck
                                ? 'bg-rose-50 border-rose-300 text-rose-900'
                                : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-300'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold text-xs gap-2">
                              <div className="flex items-center gap-1.5">
                                <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${isCritical ? 'text-rose-600' : 'text-amber-600'}`} />
                                <span className={isCritical ? 'text-rose-700 font-bold' : 'text-slate-900'}>
                                  {lang === 'ar' ? alert.titleAr : alert.title}
                                </span>
                              </div>
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                                {alert.vehiclePlate}
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                              {lang === 'ar' ? alert.messageAr : alert.message}
                            </div>

                            {/* Exact GPS Coordinates & Map Redirect Link */}
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/80 text-[10px]">
                              <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>
                                  {lang === 'ar' ? 'عرض موقع الحدث على الخريطة' : 'Voir le lieu exact sur la carte'}
                                </span>
                                <span className="font-mono text-slate-500">
                                  ({alert.latitude.toFixed(3)}, {alert.longitude.toFixed(3)})
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
                              <span>{alert.timestamp}</span>

                              {!isAck ? (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAcknowledgedAlertIds((prev) => [...prev, alert.id]);
                                    showToast(lang === 'ar' ? 'تم تأكيد المعاينة' : 'Alerte acquittée');
                                  }}
                                  className="font-bold text-emerald-600 hover:underline cursor-pointer"
                                >
                                  {lang === 'ar' ? 'تأكيد المعاينة' : 'Acquitter'}
                                </button>
                              ) : (
                                <span className="text-emerald-600 flex items-center gap-1 font-bold">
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
                  <div className="bg-white border-slate-200 border rounded-3xl p-4 text-center shadow-sm space-y-2">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-lg mx-auto shadow-md">
                      {currentUser.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-slate-900">{currentUser.name}</div>
                      <div className="text-[11px] text-slate-500">{currentUser.department}</div>
                      <div className="mt-1.5 inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        {currentRole === 'admin' 
                          ? (lang === 'ar' ? 'مدير عام النظام' : 'ADMINISTRATEUR FLOTTE')
                          : currentRole === 'manager'
                          ? (lang === 'ar' ? 'مسير أسطول' : 'RESPONSABLE D\'EXPLOITATION')
                          : (lang === 'ar' ? 'مستشار مراقبة' : 'AUDITEUR CONSULTANT')}
                      </div>
                    </div>
                  </div>

                  {/* Eco-Driving Score Widget */}
                  <div className="bg-white border-slate-200 border rounded-3xl p-3.5 space-y-2 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <Leaf className="w-4 h-4 text-emerald-600" />
                        <span>{lang === 'ar' ? 'مؤشر السياقة الاقتصادية' : 'Score Éco-Conduite'}</span>
                      </div>
                      <span className="font-mono font-bold text-sm text-emerald-600">88 / 100</span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] pt-1">
                      <div className="p-1.5 rounded-xl bg-slate-100">
                        <div className="text-slate-500">{lang === 'ar' ? 'فرملة حادة' : 'Freinages'}</div>
                        <div className="font-bold text-xs mt-0.5 text-slate-900">2</div>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-100">
                        <div className="text-slate-500">{lang === 'ar' ? 'تسارع' : 'Accélérations'}</div>
                        <div className="font-bold text-xs mt-0.5 text-slate-900">1</div>
                      </div>
                      <div className="p-1.5 rounded-xl bg-slate-100">
                        <div className="text-slate-500">{lang === 'ar' ? 'اقتصاد CO2' : 'CO2 Épargné'}</div>
                        <div className="font-bold text-xs mt-0.5 text-emerald-600">18.4 kg</div>
                      </div>
                    </div>
                  </div>

                  {/* Application Settings & Toggles */}
                  <div className="bg-white border-slate-200 border rounded-3xl p-3 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between py-1">
                      <div className="font-medium text-slate-800">{lang === 'fr' ? 'Langue de l\'application' : 'لغة التطبيق'}</div>
                      <button
                        onClick={onToggleLang}
                        className="font-bold text-emerald-700 px-2.5 py-0.5 rounded-lg bg-emerald-100 cursor-pointer"
                      >
                        {lang === 'fr' ? 'العربية (AR)' : 'Français (FR)'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between py-1 border-t border-slate-200">
                      <div>
                        <div className="font-medium text-slate-800">{lang === 'ar' ? 'الوضع النهاري الدائم' : 'Thème Clair Permanent'}</div>
                        <div className="text-[10px] text-slate-500">{lang === 'ar' ? 'وضوح عالي تحت أشعة الشمس' : 'Lisibilité optimale garantie'}</div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                        <Sun className="w-3 h-3 text-amber-500" />
                        <span>{lang === 'ar' ? 'مفعل' : 'Actif'}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-1 border-t border-slate-200">
                      <div>
                        <div className="font-medium text-slate-800">{lang === 'ar' ? 'محاكاة وضع دون اتصال' : 'Simuler Mode Hors-Ligne'}</div>
                        <div className="text-[10px] text-slate-500">{lang === 'ar' ? 'مناطق الأطلس المعزولة' : 'Pour zones rurales sans 4G'}</div>
                      </div>
                      <button
                        onClick={() => setIsOfflineMode(!isOfflineMode)}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                          isOfflineMode ? 'bg-amber-600' : 'bg-slate-300'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          isOfflineMode ? 'translate-x-4' : 'translate-x-0'
                        }`} />
                      </button>
                    </div>
                  </div>

                  {/* CNDP & Sovereignty badge with official logo */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                    <FlotteMaestroLogo size={44} className="mx-auto rounded-xl shadow-md" />
                    <div className="flex items-center justify-center gap-1.5 text-emerald-700 font-bold text-[11px]">
                      <ShieldCheck className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'تطبيق رسمي مطابق لقوانين CNDP & DGSSI' : 'Application Officielle FlotteMaestro'}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      FlotteMaestro Mobile v3.4.0 • Build FlotteMaestro GPS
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
        <div className="h-16 bg-white/95 border-slate-200 backdrop-blur-md border-t flex items-center justify-around px-2 shrink-0 z-30">
          
          {/* Tab 1: Unités / Flotte */}
          <button
            onClick={() => {
              setSelectedMobileVehicle(null);
              setActiveMobileTab('units');
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-1 py-1 transition-all cursor-pointer ${
              activeMobileTab === 'units'
                ? 'text-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'units' ? 'bg-emerald-100' : ''}`}>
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
                ? 'text-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'map' ? 'bg-emerald-100' : ''}`}>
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
                ? 'text-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'trips' ? 'bg-emerald-100' : ''}`}>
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
                ? 'text-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className={`p-1 rounded-xl relative transition-colors ${activeMobileTab === 'alerts' ? 'bg-emerald-100' : ''}`}>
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
                ? 'text-emerald-600 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${activeMobileTab === 'profile' ? 'bg-emerald-100' : ''}`}>
              <User className="w-4 h-4" />
            </div>
            <span className="text-[10px] leading-none">
              {lang === 'ar' ? 'حسابي' : 'Profil'}
            </span>
          </button>
        </div>

        {/* iPhone Screen Home Indicator Bar */}
        <div className="h-4 bg-white flex items-center justify-center shrink-0">
          <div className="w-28 h-1 bg-slate-300 rounded-full" />
        </div>

      </div>
    </div>
  );
};
