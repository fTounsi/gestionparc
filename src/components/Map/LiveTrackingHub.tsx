import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { 
  Radio, 
  Building2, 
  Plus, 
  Layers, 
  Crosshair, 
  ArrowRight, 
  Search, 
  Filter, 
  ArrowUpDown, 
  Activity, 
  Clock, 
  MapPin, 
  Navigation, 
  Gauge, 
  Battery, 
  Fuel, 
  Lock, 
  Unlock, 
  Eye, 
  Play, 
  ChevronDown,
  Truck,
  Car,
  AlertTriangle,
  CheckCircle2,
  X
} from 'lucide-react';
import { Vehicle, ViewLayoutMode, GeofenceZone } from '../../types/fleet';
import { Language, translations } from '../../i18n/translations';

interface LiveTrackingHubProps {
  vehicles: Vehicle[];
  geofences: GeofenceZone[];
  selectedVehicleId: string;
  onSelectVehicle: (id: string) => void;
  onOpenReplay: (vehicleId: string) => void;
  onAddVehicle: () => void;
  onToggleImmobilizer: (vehicleId: string) => void;
  lang: Language;
  simulationTick: number;
}

export const LiveTrackingHub: React.FC<LiveTrackingHubProps> = ({
  vehicles,
  geofences,
  selectedVehicleId,
  onSelectVehicle,
  onOpenReplay,
  onAddVehicle,
  onToggleImmobilizer,
  lang,
  simulationTick,
}) => {
  const t = translations[lang];

  // View state
  const [layoutMode, setLayoutMode] = useState<ViewLayoutMode>('split');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'moving' | 'idle' | 'stopped' | 'offline'>('all');
  const [selectedFleetGroup, setSelectedFleetGroup] = useState('all');
  const [sortBy, setSortBy] = useState<'plate' | 'speed' | 'fuel' | 'km'>('plate');
  const [enableClusters, setEnableClusters] = useState(true);
  const [mapTileStyle, setMapTileStyle] = useState<'standard' | 'satellite' | 'dark'>('standard');
  const [inspectionVehicle, setInspectionVehicle] = useState<Vehicle | null>(null);

  // Selected vehicle object
  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Counts
  const movingCount = vehicles.filter((v) => v.status === 'active' && v.speedKmH > 5).length;
  const idleCount = vehicles.filter((v) => v.status === 'idle' || (v.ignition && v.speedKmH <= 5)).length;
  const stoppedCount = vehicles.filter((v) => v.status === 'stopped' || (!v.ignition && v.speedKmH === 0 && v.status !== 'offline')).length;
  const offlineCount = vehicles.filter((v) => v.status === 'offline').length;
  const totalFleetDistanceToday = vehicles.reduce((sum, v) => sum + v.todayDistanceKm, 0);
  const avgFleetSpeed = Math.round(
    vehicles.filter((v) => v.speedKmH > 0).reduce((sum, v) => sum + v.speedKmH, 0) / (movingCount || 1)
  );

  // Filtering vehicles
  const filteredVehicles = vehicles
    .filter((v) => {
      const matchSearch =
        v.plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.plateCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (v.assignedDriver?.name.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
        v.currentLocationName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'moving'
          ? v.status === 'active' && v.speedKmH > 5
          : statusFilter === 'idle'
          ? v.status === 'idle' || (v.ignition && v.speedKmH <= 5)
          : statusFilter === 'stopped'
          ? v.status === 'stopped' || (!v.ignition && v.status !== 'offline')
          : v.status === 'offline';

      return matchSearch && matchStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'plate') return a.plateCode.localeCompare(b.plateCode);
      if (sortBy === 'speed') return b.speedKmH - a.speedKmH;
      if (sortBy === 'fuel') return b.fuelLevelPct - a.fuelLevelPct;
      if (sortBy === 'km') return b.todayDistanceKm - a.todayDistanceKm;
      return 0;
    });

  // Map Initialization
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapRef.current) {
      // Centered on Casablanca, Morocco
      const map = L.map(mapContainerRef.current, {
        center: [33.5731, -7.5898],
        zoom: 11,
        zoomControl: false,
      });

      // Custom zoom control in bottom-right corner as shown in screenshot
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      // Tile layers
      const tile = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      tileLayerRef.current = tile;
      markersLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update Map Tile Layer based on tile style
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    mapRef.current.removeLayer(tileLayerRef.current);

    let newUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    if (mapTileStyle === 'satellite') {
      newUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    } else if (mapTileStyle === 'dark') {
      newUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
    }

    const newTile = L.tileLayer(newUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(mapRef.current);

    tileLayerRef.current = newTile;
  }, [mapTileStyle]);

  // Update Markers
  useEffect(() => {
    if (!markersLayerRef.current || !mapRef.current) return;
    markersLayerRef.current.clearLayers();

    // 1. Draw Simulated Clusters in Casablanca city core if enabled
    if (enableClusters) {
      // 5 UNITS Cluster in Central Casablanca
      const cluster5Icon = L.divIcon({
        className: 'custom-vehicle-marker',
        html: `
          <div class="flex items-center justify-center cursor-pointer">
            <div class="w-12 h-12 rounded-full bg-teal-800 text-white font-black text-xs flex flex-col items-center justify-center shadow-lg border-2 border-white ring-4 ring-teal-500/30">
              <span class="text-sm font-black leading-none">5</span>
              <span class="text-[8px] uppercase tracking-wider font-semibold opacity-90">${lang === 'ar' ? 'مركبات' : 'UNITÉS'}</span>
            </div>
          </div>
        `,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
      });
      const cluster5 = L.marker([33.5680, -7.6180], { icon: cluster5Icon });
      cluster5.on('click', () => {
        mapRef.current?.setView([33.5680, -7.6180], 14, { animate: true });
      });
      markersLayerRef.current.addLayer(cluster5);

      // 2 UNITS Cluster near Bouskoura
      const cluster2Icon = L.divIcon({
        className: 'custom-vehicle-marker',
        html: `
          <div class="flex items-center justify-center cursor-pointer">
            <div class="w-11 h-11 rounded-full bg-emerald-700 text-white font-black text-xs flex flex-col items-center justify-center shadow-lg border-2 border-white ring-4 ring-emerald-500/30">
              <span class="text-sm font-black leading-none">2</span>
              <span class="text-[8px] uppercase tracking-wider font-semibold opacity-90">${lang === 'ar' ? 'مركبات' : 'UNITÉS'}</span>
            </div>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });
      const cluster2 = L.marker([33.5120, -7.6490], { icon: cluster2Icon });
      cluster2.on('click', () => {
        mapRef.current?.setView([33.5120, -7.6490], 14, { animate: true });
      });
      markersLayerRef.current.addLayer(cluster2);
    }

    // 2. Individual Vehicle Markers
    vehicles.forEach((v) => {
      const isSelected = v.id === selectedVehicleId;
      const isMoving = v.status === 'active' && v.speedKmH > 5;
      const isIdle = v.status === 'idle' || (v.ignition && v.speedKmH <= 5);
      const isStopped = v.status === 'stopped' || (!v.ignition && v.status !== 'offline');
      const isOffline = v.status === 'offline';

      const statusColor = isMoving
        ? 'bg-emerald-500'
        : isIdle
        ? 'bg-amber-500'
        : isStopped
        ? 'bg-slate-600'
        : 'bg-rose-500';

      const markerHtml = `
        <div class="relative flex items-center justify-center cursor-pointer select-none group">
          ${isSelected ? '<div class="absolute -inset-2 rounded-full bg-emerald-500/30 animate-ping"></div>' : ''}
          <div class="relative flex items-center gap-1.5 px-2 py-1 rounded-full bg-white shadow-xl border ${
            isSelected ? 'border-emerald-500 ring-2 ring-emerald-400/60' : 'border-slate-300'
          } transition-transform hover:scale-110">
            <!-- Heading Indicator / Icon -->
            <div class="w-6 h-6 rounded-full ${statusColor} text-white flex items-center justify-center shadow-xs" style="transform: rotate(${v.headingDeg}deg);">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L4 20l8-4 8 4L12 2z"/>
              </svg>
            </div>

            <!-- Plate Code Badge -->
            <div class="flex items-center gap-1">
              <span class="text-[11px] font-mono font-bold text-slate-800 whitespace-nowrap">
                ${v.plateCode}
              </span>
              ${v.speedKmH > 0 ? `
                <span class="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ${v.speedKmH}k
                </span>
              ` : ''}
            </div>
          </div>
        </div>
      `;

      const icon = L.divIcon({
        className: 'custom-vehicle-marker',
        html: markerHtml,
        iconSize: [110, 36],
        iconAnchor: [55, 18],
      });

      const marker = L.marker([v.latitude, v.longitude], { icon });

      marker.on('click', () => {
        onSelectVehicle(v.id);
        setInspectionVehicle(v);
        mapRef.current?.panTo([v.latitude, v.longitude], { animate: true });
      });

      markersLayerRef.current?.addLayer(marker);
    });
  }, [vehicles, selectedVehicleId, enableClusters, simulationTick]);

  // Fit all vehicles in view
  const handleFitFleet = () => {
    if (!mapRef.current || vehicles.length === 0) return;
    const bounds = L.latLngBounds(vehicles.map((v) => [v.latitude, v.longitude]));
    mapRef.current.fitBounds(bounds, { padding: [60, 60] });
  };

  return (
    <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-100">
      {/* 1. Header Toolbar Bar above KPI cards */}
      <div className="px-4 lg:px-6 pt-5 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left Title with Pulse & Badges */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100/70 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-2xs">
            <Radio className="w-5 h-5 text-emerald-600 dark:text-emerald-400 animate-pulse" />
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase tracking-wider">
                {t.liveTelematicsHub}
              </span>
              <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <Building2 className="w-3 h-3 text-slate-400" />
                {t.companyName}
              </span>
            </div>

            <h1 className="text-xl lg:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span>{t.liveGpsMapTitle}</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-extrabold font-mono">
                ({vehicles.length} {t.fleetUnitsPill})
              </span>
            </h1>
          </div>
        </div>

        {/* Right Action Tools: Fleet Selector + View Mode Switcher + Add Vehicle */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Fleet Dropdown */}
          <div className="relative">
            <button className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs cursor-pointer">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>{t.companyName} ({vehicles.length} {lang === 'ar' ? 'مركبة' : 'Véh.'})</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
          </div>

          {/* View Mode Switcher (Split Map & Table | Full Data Table | Map Only) */}
          <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 shadow-2xs text-xs font-semibold">
            <button
              onClick={() => setLayoutMode('split')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                layoutMode === 'split'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold border border-slate-200/80 dark:border-slate-700 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t.splitMapTable}</span>
            </button>

            <button
              onClick={() => setLayoutMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                layoutMode === 'table'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold border border-slate-200/80 dark:border-slate-700 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Navigation className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{t.fullDataTable}</span>
            </button>

            <button
              onClick={() => setLayoutMode('map')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                layoutMode === 'map'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold border border-slate-200/80 dark:border-slate-700 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{t.mapOnly}</span>
            </button>
          </div>

          {/* Add Vehicle Button */}
          <button
            onClick={onAddVehicle}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addVehicle}</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Cards Row (6 horizontal cards matching screenshot) */}
      <div className="px-4 lg:px-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
        {/* Card 1: FLEET UNITS */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs">
          <div>
            <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.kpiFleetUnits}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-0.5">
              {vehicles.length}
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
            <Radio className="w-4 h-4" />
          </div>
        </div>

        {/* Card 2: MOVING NOW */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs">
          <div>
            <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.kpiMovingNow}
            </div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
              {movingCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/80 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Activity className="w-4 h-4" />
          </div>
        </div>

        {/* Card 3: ENGINE IDLE */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs">
          <div>
            <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.kpiEngineIdle}
            </div>
            <div className="text-2xl font-black text-amber-500 dark:text-amber-400 font-mono mt-0.5">
              {idleCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-100 dark:border-amber-800/80 flex items-center justify-center text-amber-500 dark:text-amber-400">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        {/* Card 4: PARKED / STOPPED */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs">
          <div>
            <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.kpiParkedStopped}
            </div>
            <div className="text-2xl font-black text-slate-700 dark:text-slate-300 font-mono mt-0.5">
              {stoppedCount}
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
            <MapPin className="w-4 h-4" />
          </div>
        </div>

        {/* Card 5: FLEET DISTANCE TODAY */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs">
          <div>
            <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.kpiFleetDistanceToday}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-0.5 flex items-baseline gap-1">
              <span>{totalFleetDistanceToday.toLocaleString()}</span>
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">km</span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800/80 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <Navigation className="w-4 h-4" />
          </div>
        </div>

        {/* Card 6: AVG FLEET SPEED */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs">
          <div>
            <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.kpiAvgFleetSpeed}
            </div>
            <div className="text-2xl font-black text-purple-600 dark:text-purple-400 font-mono mt-0.5 flex items-baseline gap-1">
              <span>{avgFleetSpeed}</span>
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">km/h</span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-purple-50 dark:bg-purple-950/60 border border-purple-100 dark:border-purple-800/80 flex items-center justify-center text-purple-600 dark:text-purple-400">
            <Gauge className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* 3. The Map Container (shown in split & map modes) */}
      {(layoutMode === 'split' || layoutMode === 'map') && (
        <div className={`px-4 lg:px-6 ${layoutMode === 'map' ? 'flex-1 mb-4' : 'h-[390px] mb-4'}`}>
          <div className="w-full h-full relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm bg-slate-100 dark:bg-slate-900">
            {/* Top-Left Map Floating Toolbar */}
            <div className="absolute top-3 start-3 z-20 flex items-center gap-2">
              {/* Fit Fleet button */}
              <button
                onClick={handleFitFleet}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-md transition-all cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {t.fitFleet} ({vehicles.length})
                </span>
              </button>

              {/* Clusters Toggle Button */}
              <button
                onClick={() => setEnableClusters(!enableClusters)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-md border text-xs font-bold shadow-md transition-all cursor-pointer ${
                  enableClusters
                    ? 'bg-emerald-50/95 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                    : 'bg-white/95 dark:bg-slate-900/95 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
                title={t.clustersTooltip}
              >
                <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t.clusters}</span>
              </button>

              {/* Layer Style Switcher (Map | Satellite | Dark) */}
              <div className="flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full p-0.5 border border-slate-200 dark:border-slate-800 text-xs font-bold shadow-md">
                <button
                  onClick={() => setMapTileStyle('standard')}
                  className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                    mapTileStyle === 'standard' ? 'bg-slate-900 dark:bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.mapLayerStandard}
                </button>
                <button
                  onClick={() => setMapTileStyle('satellite')}
                  className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                    mapTileStyle === 'satellite' ? 'bg-slate-900 dark:bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.mapLayerSatellite}
                </button>
                <button
                  onClick={() => setMapTileStyle('dark')}
                  className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                    mapTileStyle === 'dark' ? 'bg-slate-900 dark:bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.mapLayerDark}
                </button>
              </div>
            </div>

            {/* Top-Right Floating Vehicle Inspection Badge */}
            {activeVehicle && (
              <div className="absolute top-3 end-3 z-20 flex items-center gap-2 p-1.5 ps-3 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 shadow-md text-xs">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono font-bold text-slate-900 dark:text-white">{activeVehicle.plateCode}</span>
                <span className="text-slate-500 dark:text-slate-400 truncate max-w-[160px] hidden sm:inline">
                  {activeVehicle.brand} {activeVehicle.model}
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {activeVehicle.speedKmH} km/h
                </span>

                <button
                  onClick={() => setInspectionVehicle(activeVehicle)}
                  className="flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer"
                >
                  <span>{t.inspectVehicle}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Leaflet Map DOM Element */}
            <div ref={mapContainerRef} className="w-full h-full" />
          </div>
        </div>
      )}

      {/* 4. Split Table Below the Map (shown in split & table modes) */}
      {(layoutMode === 'split' || layoutMode === 'table') && (
        <div className="px-4 lg:px-6 pb-8 space-y-3">
          {/* Table Filters & Search Bar Row */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
            {/* Search Input */}
            <div className="relative w-full md:w-96">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl ps-9 pe-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:bg-white dark:focus:bg-slate-900"
              />
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
            </div>

            {/* Status Pills: All (19) | Moving (13) | Idle (3) | Stopped (2) | Offline (1) */}
            <div className="flex items-center gap-1 overflow-x-auto w-full md:w-auto text-xs font-semibold">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.filterAll} ({vehicles.length})
              </button>

              <button
                onClick={() => setStatusFilter('moving')}
                className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === 'moving'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.filterMoving} ({movingCount})
              </button>

              <button
                onClick={() => setStatusFilter('idle')}
                className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === 'idle'
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.filterIdle} ({idleCount})
              </button>

              <button
                onClick={() => setStatusFilter('stopped')}
                className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === 'stopped'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.filterStopped} ({stoppedCount})
              </button>

              <button
                onClick={() => setStatusFilter('offline')}
                className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === 'offline'
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.filterOffline} ({offlineCount})
              </button>
            </div>

            {/* Dropdown Filters (Fleets + Sorting) */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={selectedFleetGroup}
                onChange={(e) => setSelectedFleetGroup(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="all">{t.dropdownAllFleets}</option>
                <option value="heavy">{lang === 'ar' ? 'خط النقل الثقيل' : 'Flotte Ligne Poids Lourds'}</option>
                <option value="urban">{lang === 'ar' ? 'الأسطول الحضري والتوزيع' : 'Flotte Urbaine & Messagerie'}</option>
                <option value="freight">{lang === 'ar' ? 'أسطول الشحن التجاري' : 'Flotte Fret & Marchandises'}</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="plate">{t.dropdownPlateSort}</option>
                <option value="speed">{t.sortSpeed}</option>
                <option value="fuel">{t.sortFuel}</option>
                <option value="km">{t.sortKm}</option>
              </select>
            </div>
          </div>

          {/* Full Data Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50/80 dark:bg-slate-950/80 text-slate-400 dark:text-slate-500 text-[10px] font-mono font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 text-start w-10">
                      <input type="checkbox" className="rounded text-emerald-600 focus:ring-emerald-500" />
                    </th>
                    <th className="px-4 py-3 text-start">{t.colVehiclePlate}</th>
                    <th className="px-4 py-3 text-start">{t.colDriver}</th>
                    <th className="px-4 py-3 text-start">{t.colLiveStatus}</th>
                    <th className="px-4 py-3 text-start">{t.colSpeed}</th>
                    <th className="px-4 py-3 text-start">{t.colBattery}</th>
                    <th className="px-4 py-3 text-start">{t.colFuel}</th>
                    <th className="px-4 py-3 text-start">{t.colTodaysKm}</th>
                    <th className="px-4 py-3 text-start">{t.colCurrentLocation}</th>
                    <th className="px-4 py-3 text-start">{t.colImmobilizer}</th>
                    <th className="px-4 py-3 text-end">{lang === 'ar' ? 'الإجراءات' : 'ACTIONS'}</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredVehicles.map((v) => {
                    const isSelected = v.id === selectedVehicleId;
                    const isMoving = v.status === 'active' && v.speedKmH > 5;
                    const isIdle = v.status === 'idle' || (v.ignition && v.speedKmH <= 5);
                    const isStopped = v.status === 'stopped' || (!v.ignition && v.status !== 'offline');
                    const isOffline = v.status === 'offline';

                    return (
                      <tr
                        key={v.id}
                        onClick={() => onSelectVehicle(v.id)}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer ${
                          isSelected ? 'bg-emerald-50/40 dark:bg-emerald-950/30' : ''
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" className="rounded text-emerald-600 focus:ring-emerald-500" />
                        </td>

                        {/* Vehicle & Plate */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                              {v.type === 'truck' ? <Truck className="w-4 h-4" /> : <Car className="w-4 h-4" />}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                                  {v.plateCode}
                                </span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                  ({v.plate})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {v.brand} {v.model}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Driver */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {v.assignedDriver?.name || (lang === 'fr' ? 'Non assigné' : 'غير مسند')}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                              {v.assignedDriver?.phone}
                            </div>
                          </div>
                        </td>

                        {/* Live Status */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              isMoving
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : isIdle
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                : isStopped
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isMoving
                                  ? 'bg-emerald-500 animate-pulse'
                                  : isIdle
                                  ? 'bg-amber-500'
                                  : isStopped
                                  ? 'bg-slate-400 dark:bg-slate-500'
                                  : 'bg-rose-500'
                              }`}
                            />
                            <span>
                              {isMoving && (lang === 'fr' ? `En route (${v.speedKmH} km/h)` : `متحركة (${v.speedKmH} كم/س)`)}
                              {isIdle && (lang === 'fr' ? 'Moteur au ralenti' : 'توقف مع تشغيل المحرك')}
                              {isStopped && (lang === 'fr' ? 'À l’arrêt / Stationné' : 'متوقفة تماماً')}
                              {isOffline && (lang === 'fr' ? 'Hors ligne / Aucun signal' : 'غير متصلة / لا توجد إشارة')}
                            </span>
                          </span>
                        </td>

                        {/* Speed */}
                        <td className="px-4 py-3.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {v.speedKmH} <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">km/h</span>
                        </td>

                        {/* Battery */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                            <Battery className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{v.batteryLevelPct}%</span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500">({v.batteryVoltage}V)</span>
                          </div>
                        </td>

                        {/* Fuel */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  v.fuelLevelPct > 50 ? 'bg-emerald-500' : v.fuelLevelPct > 25 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${v.fuelLevelPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">{v.fuelLevelPct}%</span>
                          </div>
                        </td>

                        {/* Today's KM */}
                        <td className="px-4 py-3.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {v.todayDistanceKm} <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">km</span>
                        </td>

                        {/* Current Location */}
                        <td className="px-4 py-3.5 max-w-xs truncate text-xs text-slate-600 dark:text-slate-300">
                          {v.currentLocationName}
                        </td>

                        {/* Immobilizer Toggle (Engine Remote Kill Switch) */}
                        <td className="px-4 py-3.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onToggleImmobilizer(v.id)}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all shadow-2xs cursor-pointer ${
                              v.immobilizerActive
                                ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700'
                                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {v.immobilizerActive ? (
                              <>
                                <Lock className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span>{t.immobilizerCutOff}</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                <span>{t.immobilizerActive}</span>
                              </>
                            )}
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3.5 text-end whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setInspectionVehicle(v)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                              title={lang === 'fr' ? 'Diagnostic et Télémétrie' : 'الفحص والتشخيص'}
                            >
                              <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            </button>

                            <button
                              onClick={() => onOpenReplay(v.id)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                              title={lang === 'fr' ? 'Rejouer le trajet' : 'إعادة تشغيل المسار'}
                            >
                              <Play className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 fill-current" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Vehicle Inspection Diagnostic Drawer / Modal */}
      {inspectionVehicle && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl p-6 text-slate-800 dark:text-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white font-mono">
                      {inspectionVehicle.plateCode}
                    </h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {lang === 'fr' ? 'TÉLÉMÉTRIE CAN-BUS EN DIRECT' : 'بيانات CAN-BUS المباشرة'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {inspectionVehicle.brand} {inspectionVehicle.model} ({inspectionVehicle.year}) • {inspectionVehicle.department}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setInspectionVehicle(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sensor Telemetry Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase">
                  {lang === 'fr' ? 'Vitesse' : 'السرعة'}
                </span>
                <div className="text-xl font-black text-slate-900 dark:text-white font-mono mt-0.5">
                  {inspectionVehicle.speedKmH} <span className="text-xs font-normal">km/h</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase">
                  {lang === 'fr' ? 'Réservoir' : 'خزان الوقود'}
                </span>
                <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
                  {inspectionVehicle.fuelLevelPct}%
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase">
                  {lang === 'fr' ? 'Batterie' : 'البطارية'}
                </span>
                <div className="text-xl font-black text-blue-600 dark:text-blue-400 font-mono mt-0.5">
                  {inspectionVehicle.batteryVoltage}V
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase">
                  {lang === 'fr' ? 'Score Éco' : 'المؤشر البيئي'}
                </span>
                <div className="text-xl font-black text-purple-600 dark:text-purple-400 font-mono mt-0.5">
                  {inspectionVehicle.ecoScore || 92}/100
                </div>
              </div>
            </div>

            {/* Diagnostic Details */}
            <div className="space-y-3 text-xs bg-slate-50/80 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{lang === 'fr' ? 'Chauffeur en service :' : 'السائق المسؤول:'}</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{inspectionVehicle.assignedDriver?.name} ({inspectionVehicle.assignedDriver?.cin})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{lang === 'fr' ? 'Position géographique :' : 'الموقع الجغرافي:'}</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{inspectionVehicle.currentLocationName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{lang === 'fr' ? 'Coordonnées GPS :' : 'إحداثيات GPS:'}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{inspectionVehicle.latitude.toFixed(5)}, {inspectionVehicle.longitude.toFixed(5)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{lang === 'fr' ? 'État Contact & Moteur :' : 'حالة المحرك والإشعال:'}</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {inspectionVehicle.ignition 
                    ? (lang === 'fr' ? 'Moteur Allumé (Contact ON)' : 'المحرك يعمل (Contact ON)')
                    : (lang === 'fr' ? 'Contact Coupé (Arrêt OFF)' : 'المحرك متوقف (OFF)')}
                </span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  onOpenReplay(inspectionVehicle.id);
                  setInspectionVehicle(null);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'fr' ? 'Rejouer le trajet du jour' : 'إعادة تشغيل مسار اليوم'}</span>
              </button>

              <button
                onClick={() => setInspectionVehicle(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white font-bold text-xs hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors cursor-pointer"
              >
                <span>{lang === 'fr' ? 'Fermer' : 'إغلاق'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
