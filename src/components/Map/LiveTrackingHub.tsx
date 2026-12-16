import React, { useEffect, useRef, useState } from 'react';
import L from '../../utils/leafletInit';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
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
  X,
  Maximize2,
  Minimize2,
  Monitor,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  ShieldAlert,
  Check,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Globe,
  Mountain
} from 'lucide-react';
import { Vehicle, ViewLayoutMode, GeofenceZone, AlertNotification } from '../../types/fleet';
import { Language, translations } from '../../i18n/translations';
import { LiveClientDemoBar } from './LiveClientDemoBar';

// Format minutes from midnight (0..1440) to "HH:MM"
function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

// Compute each vehicle's operational shift window and historical positions across a 24h timeline
function projectVehiclesForTimeRange(
  allVehicles: Vehicle[],
  startMin: number,
  endMin: number
): {
  activeVehiclesInWindow: Vehicle[];
  trailsByVehicleId: Record<string, [number, number][]>;
} {
  const isFullRange = startMin <= 0 && endMin >= 1440;
  if (isFullRange) {
    return {
      activeVehiclesInWindow: allVehicles,
      trailsByVehicleId: {},
    };
  }

  const activeVehiclesInWindow: Vehicle[] = [];
  const trailsByVehicleId: Record<string, [number, number][]> = {};

  allVehicles.forEach((v, idx) => {
    // Deterministic daily activity window per vehicle based on type and index
    let shiftStart = 360; // 06:00
    let shiftEnd = 1320; // 22:00

    if (v.type === 'truck') {
      shiftStart = (idx % 3) * 120; // 00:00, 02:00, or 04:00
      shiftEnd = Math.min(1440, shiftStart + 1080); // 18h corridor window
    } else if (v.type === 'van' || v.type === 'pickup') {
      shiftStart = 360 + (idx % 3) * 60; // 06:00, 07:00, 08:00
      shiftEnd = 1140 + (idx % 3) * 60; // 19:00, 20:00, 21:00
    } else {
      shiftStart = 450 + (idx % 2) * 30; // 07:30, 08:00
      shiftEnd = 1080 + (idx % 3) * 60; // 18:00, 19:00, 20:00
    }

    // Check if the vehicle reported positions during [startMin, endMin]
    const overlapStart = Math.max(startMin, shiftStart);
    const overlapEnd = Math.min(endMin, shiftEnd);
    if (overlapEnd < overlapStart) {
      return;
    }

    // Calculate historical position offset at overlapStart, mid, and overlapEnd
    const headingRad = ((v.headingDeg || 45) * Math.PI) / 180;
    const maxDailyRadiusDeg = v.type === 'truck' ? 0.085 : 0.042;
    const shiftSpan = Math.max(60, shiftEnd - shiftStart);

    const progressStart = Math.max(0, Math.min(1, (overlapStart - shiftStart) / shiftSpan));
    const progressMid = Math.max(0, Math.min(1, ((overlapStart + overlapEnd) / 2 - shiftStart) / shiftSpan));
    const progressEnd = Math.max(0, Math.min(1, (overlapEnd - shiftStart) / shiftSpan));

    const pointAtProgress = (p: number): [number, number] => {
      // At p = 1.0, vehicle reaches its latest live position [v.latitude, v.longitude]
      const delta = (1 - p) * maxDailyRadiusDeg;
      const curveOffset = Math.sin(p * Math.PI) * (maxDailyRadiusDeg * 0.22);
      const lat = Number((v.latitude - Math.cos(headingRad) * delta + Math.sin(headingRad) * curveOffset).toFixed(5));
      const lng = Number((v.longitude - Math.sin(headingRad) * delta - Math.cos(headingRad) * curveOffset).toFixed(5));
      return [lat, lng];
    };

    const startCoord = pointAtProgress(progressStart);
    const midCoord = pointAtProgress(progressMid);
    const endCoord = pointAtProgress(progressEnd);

    trailsByVehicleId[v.id] = [startCoord, midCoord, endCoord];

    const speedFactor = 0.75 + 0.25 * Math.sin(progressEnd * Math.PI);
    const projectedSpeed =
      v.status === 'offline'
        ? 0
        : v.speedKmH > 0
        ? Math.max(12, Math.round(v.speedKmH * speedFactor))
        : idx % 2 === 0
        ? 48
        : 0;

    activeVehiclesInWindow.push({
      ...v,
      latitude: endCoord[0],
      longitude: endCoord[1],
      speedKmH: projectedSpeed,
      status: projectedSpeed > 5 ? 'active' : v.status === 'offline' ? 'offline' : 'idle',
      lastUpdate: `${formatMinutesToHHMM(overlapEnd)} (${formatMinutesToHHMM(startMin)}–${formatMinutesToHHMM(endMin)})`,
    });
  });

  return {
    activeVehiclesInWindow,
    trailsByVehicleId,
  };
}

interface LiveTrackingHubProps {
  vehicles: Vehicle[];
  geofences: GeofenceZone[];
  selectedVehicleId: string;
  onSelectVehicle: (id: string) => void;
  onOpenReplay: (vehicleId: string) => void;
  onAddVehicle: () => void;
  onToggleImmobilizer: (vehicleId: string) => void;
  onUpdateVehicleTelemetry?: (vehicleId: string, patch: Partial<Vehicle>) => void;
  onTriggerDemoAlert?: (alert: AlertNotification) => void;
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
  onUpdateVehicleTelemetry,
  onTriggerDemoAlert,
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
  const [showIdleVehicles, setShowIdleVehicles] = useState(true);
  const [mapZoom, setMapZoom] = useState(11);
  const [mapMoveTick, setMapMoveTick] = useState(0);
  const [mapTileStyle, setMapTileStyle] = useState<'standard' | 'satellite' | 'topographic'>('standard');
  const [inspectionVehicle, setInspectionVehicle] = useState<Vehicle | null>(null);
  const [activeDemoRoutePolyline, setActiveDemoRoutePolyline] = useState<[number, number][]>([]);

  // Time Range Slider State (in minutes from 00:00 = 0 to 24:00 = 1440)
  const [timeRangeStart, setTimeRangeStart] = useState<number>(0);
  const [timeRangeEnd, setTimeRangeEnd] = useState<number>(1440);
  const [isTimePlaying, setIsTimePlaying] = useState<boolean>(false);

  // Fullscreen & Control Room State
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFullscreenHUDOpen, setIsFullscreenHUDOpen] = useState(true);
  const [controlRoomTime, setControlRoomTime] = useState<string>('');
  const [controlRoomDate, setControlRoomDate] = useState<string>('');
  const [controlRoomSearch, setControlRoomSearch] = useState<string>('');
  const fullscreenContainerRef = useRef<HTMLDivElement>(null);
  const previousLayoutModeRef = useRef<ViewLayoutMode>('split');

  // Project vehicles for the active Time Range Slider interval
  const isFullTimeRange = timeRangeStart === 0 && timeRangeEnd === 1440;
  const { activeVehiclesInWindow: timeFilteredVehicles, trailsByVehicleId } = React.useMemo(
    () => projectVehiclesForTimeRange(vehicles, timeRangeStart, timeRangeEnd),
    [vehicles, timeRangeStart, timeRangeEnd]
  );

  // Animate Time Range Slider window when Play is active
  useEffect(() => {
    if (!isTimePlaying) return;
    const interval = setInterval(() => {
      setTimeRangeStart((prevStart) => {
        const windowSize = 180; // 3-hour moving window
        const nextStart = prevStart + 60 >= 1440 - windowSize ? 0 : prevStart + 60;
        setTimeRangeEnd(nextStart + windowSize);
        return nextStart;
      });
    }, 1400);
    return () => clearInterval(interval);
  }, [isTimePlaying]);

  // Selected vehicle object
  const activeVehicle = timeFilteredVehicles.find((v) => v.id === selectedVehicleId) || timeFilteredVehicles[0] || vehicles[0];

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);
  const unclusteredLayerRef = useRef<L.LayerGroup | null>(null);
  const geofencesLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkersMapRef = useRef<Record<string, L.Marker>>({});
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Live Control Room Clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setControlRoomTime(
        now.toLocaleTimeString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
      setControlRoomDate(
        now.toLocaleDateString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, [lang]);

  // Fullscreen Handlers
  const enterFullscreen = async () => {
    previousLayoutModeRef.current = layoutMode;
    setIsFullscreen(true);
    try {
      if (fullscreenContainerRef.current?.requestFullscreen) {
        await fullscreenContainerRef.current.requestFullscreen();
      } else if ((fullscreenContainerRef.current as any)?.webkitRequestFullscreen) {
        await (fullscreenContainerRef.current as any).webkitRequestFullscreen();
      }
    } catch {
      // Graceful CSS fixed viewport fallback active
    }
  };

  const exitFullscreen = async () => {
    setIsFullscreen(false);
    if (layoutMode === 'table') {
      setLayoutMode(previousLayoutModeRef.current);
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if ((document as any).webkitFullscreenElement) {
        await (document as any).webkitExitFullscreen();
      }
    } catch {}
  };

  const toggleFullscreen = () => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  };

  // Keyboard shortcut (F / Escape) & document fullscreenchange sync
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isDocFullscreen = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
      if (!isDocFullscreen && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (!isInput) {
        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          toggleFullscreen();
        } else if (e.key === 'Escape' && isFullscreen) {
          e.preventDefault();
          exitFullscreen();
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  // Invalidate Leaflet Map Size upon entering/exiting fullscreen or toggling HUD
  useEffect(() => {
    const timer1 = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 100);
    const timer2 = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 350);
    const timer3 = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 700);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [isFullscreen, layoutMode, isFullscreenHUDOpen]);

  // Fly to vehicle on map (unclustering / spiderfying via Leaflet MarkerCluster if needed)
  const handleFlyToVehicle = (v: Vehicle) => {
    onSelectVehicle(v.id);
    const targetMarker = vehicleMarkersMapRef.current[v.id];
    if (enableClusters && clusterGroupRef.current && targetMarker && mapRef.current?.hasLayer(clusterGroupRef.current)) {
      clusterGroupRef.current.zoomToShowLayer(targetMarker, () => {
        mapRef.current?.flyTo([v.latitude, v.longitude], Math.max(mapRef.current.getZoom(), 16), {
          animate: true,
          duration: 0.9,
        });
      });
    } else {
      mapRef.current?.flyTo([v.latitude, v.longitude], 16, { animate: true, duration: 1.2 });
    }
  };

  // Counts (reflecting vehicles active in the selected time range)
  const movingCount = timeFilteredVehicles.filter((v) => v.status === 'active' && v.speedKmH > 5).length;
  const idleCount = timeFilteredVehicles.filter((v) => v.status === 'idle' || (v.ignition && v.speedKmH <= 5)).length;
  const stoppedCount = timeFilteredVehicles.filter((v) => v.status === 'stopped' || (!v.ignition && v.speedKmH === 0 && v.status !== 'offline')).length;
  const offlineCount = timeFilteredVehicles.filter((v) => v.status === 'offline').length;
  const totalFleetDistanceToday = timeFilteredVehicles.reduce((sum, v) => sum + v.todayDistanceKm, 0);
  const avgFleetSpeed = Math.round(
    timeFilteredVehicles.filter((v) => v.speedKmH > 0).reduce((sum, v) => sum + v.speedKmH, 0) / (movingCount || 1)
  );

  // Filtering vehicles (respecting Time Range Slider + Search + Status Filter)
  const filteredVehicles = timeFilteredVehicles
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

  // Filtered vehicles for control room HUD
  const controlRoomVehicles = timeFilteredVehicles.filter((v) => {
    if (!controlRoomSearch.trim()) return true;
    const q = controlRoomSearch.toLowerCase();
    return (
      v.plate.toLowerCase().includes(q) ||
      v.plateCode.toLowerCase().includes(q) ||
      v.brand.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      (v.assignedDriver?.name.toLowerCase().includes(q) ?? false) ||
      v.currentLocationName.toLowerCase().includes(q)
    );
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
      const tile = L.tileLayer(
        mapTileStyle === 'satellite'
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
          : mapTileStyle === 'topographic'
          ? 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'
          : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: mapTileStyle === 'topographic' ? 17 : 19,
        }
      ).addTo(map);

      tileLayerRef.current = tile;
      geofencesLayerRef.current = L.layerGroup().addTo(map);
      unclusteredLayerRef.current = L.layerGroup();

      // Create Leaflet MarkerClusterGroup instance with custom fleet telematics cluster icon
      const createClusterGroup = () =>
        L.markerClusterGroup({
          maxClusterRadius: 70,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: true,
          zoomToBoundsOnClick: true,
          animate: true,
          animateAddingMarkers: false,
          disableClusteringAtZoom: 16,
          chunkedLoading: true,
          polygonOptions: {
            fillColor: '#10b981',
            color: '#059669',
            weight: 2,
            opacity: 0.75,
            fillOpacity: 0.14,
            dashArray: '4, 4',
          },
          iconCreateFunction: (cluster) => {
            const childMarkers = cluster.getAllChildMarkers() as (L.Marker & { vehicleData?: Vehicle })[];
            const count = cluster.getChildCount();
            const clusterVehicles = childMarkers
              .map((m) => m.vehicleData)
              .filter((v): v is Vehicle => Boolean(v));

            const movingInCluster = clusterVehicles.filter((v) => v.status === 'active' && v.speedKmH > 5).length;
            const idleInCluster = clusterVehicles.filter(
              (v) => v.status === 'idle' || (v.ignition && v.speedKmH <= 5)
            ).length;

            let themeGradient = 'bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800';
            let ringColor = 'ring-emerald-500/40 text-emerald-400';
            let haloColor = 'bg-emerald-500/20';

            if (movingInCluster === 0 && idleInCluster > 0) {
              themeGradient = 'bg-gradient-to-br from-amber-500 to-amber-700';
              ringColor = 'ring-amber-500/40 text-amber-300';
              haloColor = 'bg-amber-500/20';
            } else if (movingInCluster === 0 && idleInCluster === 0) {
              themeGradient = 'bg-gradient-to-br from-slate-700 to-slate-900';
              ringColor = 'ring-slate-500/40 text-slate-300';
              haloColor = 'bg-slate-500/20';
            }

            const sizePx = count < 5 ? 44 : count < 15 ? 50 : 56;
            const samplePlates = clusterVehicles.slice(0, 4).map((v) => v.plateCode).join(', ');
            const moreText = clusterVehicles.length > 4 ? ` +${clusterVehicles.length - 4}` : '';

            const clusterHtml = `
              <div class="relative flex items-center justify-center cursor-pointer select-none group" title="${count} véhicules (${samplePlates}${moreText})">
                <div class="absolute -inset-2 rounded-full ${haloColor} animate-pulse"></div>
                <div class="relative flex flex-col items-center justify-center rounded-full ${themeGradient} text-white shadow-2xl border-2 border-white ring-4 ${ringColor} transition-transform hover:scale-115 active:scale-95" style="width: ${sizePx}px; height: ${sizePx}px;">
                  <span class="text-base font-black font-mono leading-none tracking-tight">${count}</span>
                  <span class="text-[8px] uppercase tracking-wider font-extrabold opacity-90">UNITÉS</span>
                  ${
                    movingInCluster > 0
                      ? `<span class="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-emerald-400 text-slate-950 font-mono text-[9px] font-black border border-white shadow-xs">${movingInCluster}</span>`
                      : ''
                  }
                </div>
              </div>
            `;

            return L.divIcon({
              className: 'custom-vehicle-cluster-marker',
              html: clusterHtml,
              iconSize: L.point(sizePx, sizePx),
              iconAnchor: L.point(sizePx / 2, sizePx / 2),
            });
          },
        });

      clusterGroupRef.current = createClusterGroup().addTo(map);

      map.on('zoomend', () => {
        setMapZoom(map.getZoom());
      });
      map.on('moveend', () => {
        setMapMoveTick((prev) => prev + 1);
      });

      mapRef.current = map;
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        clusterGroupRef.current = null;
        unclusteredLayerRef.current = null;
        geofencesLayerRef.current = null;
      }
    };
  }, []);

  // Update Map Tile Layer based on tile style ('standard' | 'satellite' | 'topographic')
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    mapRef.current.removeLayer(tileLayerRef.current);

    let newUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    let tileClassName = '';
    let maxZoom = 19;
    let tileAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

    if (mapTileStyle === 'satellite') {
      newUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      tileAttribution = 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP';
    } else if (mapTileStyle === 'topographic') {
      newUrl = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      maxZoom = 17;
      tileAttribution = 'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)';
    }

    const newTile = L.tileLayer(newUrl, {
      attribution: tileAttribution,
      maxZoom,
      className: tileClassName,
    }).addTo(mapRef.current);

    // Fallback to Esri World Topographic Map if OpenTopoMap tile server is unreachable at high zoom
    if (mapTileStyle === 'topographic') {
      let switchedToFallback = false;
      newTile.on('tileerror', () => {
        if (!switchedToFallback && mapRef.current) {
          switchedToFallback = true;
          newTile.setUrl('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}');
        }
      });
    }

    tileLayerRef.current = newTile;
  }, [mapTileStyle]);

  // Update Markers with Leaflet MarkerCluster (L.MarkerClusterGroup) and Idle Filter
  useEffect(() => {
    const map = mapRef.current;
    const clusterGroup = clusterGroupRef.current;
    const unclusteredLayer = unclusteredLayerRef.current;
    const geofencesLayer = geofencesLayerRef.current;
    if (!map || !clusterGroup || !unclusteredLayer || !geofencesLayer) return;

    clusterGroup.clearLayers();
    unclusteredLayer.clearLayers();
    geofencesLayer.clearLayers();
    vehicleMarkersMapRef.current = {};

    // Filter vehicles to show on map respecting Time Range Slider and showIdleVehicles toggle
    const mapVehicles = timeFilteredVehicles.filter((v) => {
      const isIdle = v.status === 'idle' || (v.ignition && v.speedKmH <= 5);
      if (!showIdleVehicles && isIdle) {
        return false;
      }
      return true;
    });

    // If a custom time interval is selected, draw historical movement trails on the map
    if (!isFullTimeRange) {
      mapVehicles.forEach((v) => {
        const trail = trailsByVehicleId[v.id];
        if (trail && trail.length >= 2) {
          const isSelected = v.id === selectedVehicleId;
          const trailLine = L.polyline(trail, {
            color: isSelected ? '#10b981' : '#0284c7',
            weight: isSelected ? 3.5 : 2,
            opacity: isSelected ? 0.85 : 0.5,
            dashArray: '5, 5',
          });
          geofencesLayer.addLayer(trailLine);
        }
      });
    }

    // If an active OSRM road route or 60s guided scenario polyline is loaded, draw it on the map
    if (activeDemoRoutePolyline.length >= 2) {
      const routeLine = L.polyline(activeDemoRoutePolyline, {
        color: '#059669',
        weight: 4,
        opacity: 0.78,
        dashArray: '8, 6',
      });
      geofencesLayer.addLayer(routeLine);
    }

    // Build Individual Vehicle Markers
    const createdMarkers: L.Marker[] = [];

    mapVehicles.forEach((v) => {
      const isSelected = v.id === selectedVehicleId;
      const isMoving = v.status === 'active' && v.speedKmH > 5;
      const isIdle = v.status === 'idle' || (v.ignition && v.speedKmH <= 5);
      const isStopped = v.status === 'stopped' || (!v.ignition && v.status !== 'offline');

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

      const marker = L.marker([v.latitude, v.longitude], { icon }) as L.Marker & { vehicleData?: Vehicle };
      marker.vehicleData = v;

      marker.on('click', () => {
        onSelectVehicle(v.id);
        setInspectionVehicle(v);
        map.panTo([v.latitude, v.longitude], { animate: true });
      });

      vehicleMarkersMapRef.current[v.id] = marker;
      createdMarkers.push(marker);
    });

    // Add markers either to Leaflet MarkerClusterGroup or unclustered LayerGroup based on toggle
    if (enableClusters) {
      if (map.hasLayer(unclusteredLayer)) {
        map.removeLayer(unclusteredLayer);
      }
      if (!map.hasLayer(clusterGroup)) {
        map.addLayer(clusterGroup);
      }
      clusterGroup.addLayers(createdMarkers);
    } else {
      if (map.hasLayer(clusterGroup)) {
        map.removeLayer(clusterGroup);
      }
      if (!map.hasLayer(unclusteredLayer)) {
        map.addLayer(unclusteredLayer);
      }
      createdMarkers.forEach((m) => unclusteredLayer.addLayer(m));
    }

    // Draw Geofence Perimeters on Map (including Moroccan multi-polygon / regional boundaries)
    geofences.forEach((zone) => {
      const isRestricted = zone.type === 'restricted';
      const isDepot = zone.type === 'depot';
      const zoneColor = zone.color || (isRestricted ? '#ef4444' : isDepot ? '#2563eb' : '#059669');
      const tooltipHtml = `<b>${zone.name}</b><br/><span style="font-size:10px">${zone.assignedVehicleIds?.length || 0} véhicules affectés</span>`;

      if (zone.shapeType === 'circle' && zone.center && zone.radiusMeters) {
        const circle = L.circle(zone.center, {
          radius: zone.radiusMeters,
          color: zoneColor,
          weight: 2,
          fillColor: zoneColor,
          fillOpacity: 0.12,
          dashArray: isRestricted ? '5, 5' : undefined,
        });
        circle.bindTooltip(tooltipHtml, { sticky: true });
        geofencesLayer.addLayer(circle);
      } else if (zone.multiPolygons && zone.multiPolygons.length > 0) {
        zone.multiPolygons.forEach((ring) => {
          if (ring.length >= 3) {
            const poly = L.polygon(ring, {
              color: zoneColor,
              weight: 2,
              fillColor: zoneColor,
              fillOpacity: 0.12,
              dashArray: isRestricted ? '5, 5' : undefined,
            });
            poly.bindTooltip(tooltipHtml, { sticky: true });
            geofencesLayer.addLayer(poly);
          }
        });
      } else if (zone.coordinates && zone.coordinates.length >= 3) {
        const poly = L.polygon(zone.coordinates, {
          color: zoneColor,
          weight: 2,
          fillColor: zoneColor,
          fillOpacity: 0.12,
          dashArray: isRestricted ? '5, 5' : undefined,
        });
        poly.bindTooltip(tooltipHtml, { sticky: true });
        geofencesLayer.addLayer(poly);
      }
    });
  }, [timeFilteredVehicles, trailsByVehicleId, isFullTimeRange, activeDemoRoutePolyline, geofences, selectedVehicleId, enableClusters, showIdleVehicles, simulationTick, lang]);

  // Fit all active vehicles in view
  const handleFitFleet = () => {
    if (!mapRef.current || timeFilteredVehicles.length === 0) return;
    const bounds = L.latLngBounds(timeFilteredVehicles.map((v) => [v.latitude, v.longitude]));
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

          {/* Control Room Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 hover:from-emerald-500 hover:to-cyan-600 text-white text-xs font-bold shadow-md shadow-emerald-950/20 border border-emerald-400/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            title={lang === 'fr' ? 'Activer le mode plein écran pour salle de contrôle (Touche F)' : lang === 'ar' ? 'عرض ملء الشاشة لقاعة المراقبة (زر F)' : 'Fullscreen Control Room Mode (Key F)'}
          >
            <Maximize2 className="w-4 h-4" />
            <span>{t.fullscreenMode}</span>
          </button>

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

      {/* 1.25. LIVE CLIENT DEMONSTRATION SUITE (OSRM Real Roads, Direct Device GPS, 60s Guided Storyline) */}
      <LiveClientDemoBar
        vehicles={vehicles}
        selectedVehicleId={selectedVehicleId}
        onSelectVehicle={onSelectVehicle}
        onUpdateVehicleTelemetry={(vehId, patch, routePoly) => {
          if (routePoly !== undefined) {
            setActiveDemoRoutePolyline(routePoly);
          }
          if (Object.keys(patch).length > 0) {
            onUpdateVehicleTelemetry?.(vehId, patch);
          }
        }}
        onTriggerDemoAlert={(alert) => onTriggerDemoAlert?.(alert)}
        onPanMapTo={(lat, lng, zoom) => {
          if (mapRef.current) {
            if (zoom) {
              mapRef.current.setView([lat, lng], zoom, { animate: true });
            } else {
              mapRef.current.panTo([lat, lng], { animate: true });
            }
          }
        }}
        lang={lang}
      />

      {/* 1.5. BARRE DE DÉFILEMENT TEMPORELLE (Time Range Slider) above LiveTrackingHub */}
      <div className="px-4 lg:px-6 mb-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs flex flex-col gap-3">
          {/* Top Row: Label, Active Time Window Badge, Vehicle Count, and Quick Presets */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {lang === 'ar'
                      ? 'شريط النطاق الزمني لمواقع المركبات (Time Range Slider)'
                      : lang === 'en'
                      ? 'Vehicle Positions Time Range Slider'
                      : 'Barre de Défilement Temporelle des Positions (Time Range)'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold border ${
                      isFullTimeRange
                        ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                    }`}
                  >
                    {formatMinutesToHHMM(timeRangeStart)} → {formatMinutesToHHMM(timeRangeEnd)}
                    {isFullTimeRange
                      ? lang === 'ar'
                        ? ' • مباشر (24 ساعة)'
                        : ' • Temps Réel (24h)'
                      : ` • ${Math.round(((timeRangeEnd - timeRangeStart) / 60) * 10) / 10}h`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? `عرض المركبات النشطة خلال الفترة المحددة: ${timeFilteredVehicles.length} من أصل ${vehicles.length} مركبة`
                    : `Visualisation filtrée sur l'intervalle : ${timeFilteredVehicles.length} sur ${vehicles.length} véhicules ayant transmis une position`}
                </p>
              </div>
            </div>

            {/* Right Quick Time Presets + Play/Reset Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: lang === 'ar' ? '24س (مباشر)' : '24h (Direct)', start: 0, end: 1440 },
                { label: lang === 'ar' ? 'الصباح (06-12)' : 'Matin (06h–12h)', start: 360, end: 720 },
                { label: lang === 'ar' ? 'الظهيرة (12-18)' : 'Après-midi (12h–18h)', start: 720, end: 1080 },
                { label: lang === 'ar' ? 'المساء (18-24)' : 'Soir / Nuit (18h–24h)', start: 1080, end: 1440 },
                { label: lang === 'ar' ? 'ذروة (08-14)' : 'Pointe (08h–14h)', start: 480, end: 840 },
              ].map((preset) => {
                const isActive = timeRangeStart === preset.start && timeRangeEnd === preset.end;
                return (
                  <button
                    key={preset.label}
                    onClick={() => {
                      setIsTimePlaying(false);
                      setTimeRangeStart(preset.start);
                      setTimeRangeEnd(preset.end);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              {/* Play / Animate Time Window Button */}
              <button
                onClick={() => {
                  if (!isTimePlaying && isFullTimeRange) {
                    setTimeRangeStart(360);
                    setTimeRangeEnd(540);
                  }
                  setIsTimePlaying(!isTimePlaying);
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  isTimePlaying
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                }`}
                title={lang === 'ar' ? 'تحريك النطاق الزمني تلقائياً' : 'Animer le défilement temporel'}
              >
                {isTimePlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isTimePlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'تحريك' : 'Animer')}</span>
              </button>

              {!isFullTimeRange && (
                <button
                  onClick={() => {
                    setIsTimePlaying(false);
                    setTimeRangeStart(0);
                    setTimeRangeEnd(1440);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Réinitialiser sur 24h"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Dual Range Sliders & Visual Timeline Track */}
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center gap-3">
              {/* Start Time Input Control */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {lang === 'ar' ? 'من' : 'Début'}
                </span>
                <input
                  type="range"
                  min={0}
                  max={1410}
                  step={30}
                  value={timeRangeStart}
                  aria-label="Heure de début"
                  onChange={(e) => {
                    setIsTimePlaying(false);
                    const val = Number(e.target.value);
                    setTimeRangeStart(Math.min(val, timeRangeEnd - 30));
                  }}
                  className="w-28 sm:w-40 accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg"
                />
                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 min-w-[40px]">
                  {formatMinutesToHHMM(timeRangeStart)}
                </span>
              </div>

              {/* Visual Active Interval Bar */}
              <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full relative overflow-hidden border border-slate-200/80 dark:border-slate-700/80">
                <div
                  className="absolute top-0 bottom-0 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 rounded-full transition-all duration-150"
                  style={{
                    left: `${(timeRangeStart / 1440) * 100}%`,
                    width: `${Math.max(2, ((timeRangeEnd - timeRangeStart) / 1440) * 100)}%`,
                  }}
                />
              </div>

              {/* End Time Input Control */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {lang === 'ar' ? 'إلى' : 'Fin'}
                </span>
                <input
                  type="range"
                  min={30}
                  max={1440}
                  step={30}
                  value={timeRangeEnd}
                  aria-label="Heure de fin"
                  onChange={(e) => {
                    setIsTimePlaying(false);
                    const val = Number(e.target.value);
                    setTimeRangeEnd(Math.max(val, timeRangeStart + 30));
                  }}
                  className="w-28 sm:w-40 accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg"
                />
                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 min-w-[40px]">
                  {formatMinutesToHHMM(timeRangeEnd)}
                </span>
              </div>
            </div>

            {/* 24-Hour Timeline Scale Ticks */}
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 dark:text-slate-500 px-1 select-none">
              {[0, 240, 480, 720, 960, 1200, 1440].map((tickMin) => {
                const isInside = tickMin >= timeRangeStart && tickMin <= timeRangeEnd;
                return (
                  <button
                    key={tickMin}
                    type="button"
                    onClick={() => {
                      setIsTimePlaying(false);
                      const halfWindow = 120;
                      const newStart = Math.max(0, Math.min(1200, tickMin - halfWindow));
                      const newEnd = Math.min(1440, newStart + 240);
                      setTimeRangeStart(newStart);
                      setTimeRangeEnd(newEnd);
                    }}
                    className={`cursor-pointer transition-colors hover:text-emerald-600 ${
                      isInside ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''
                    }`}
                    title="Cliquer pour centrer une fenêtre de 4h autour de cet horaire"
                  >
                    {formatMinutesToHHMM(tickMin)}
                  </button>
                );
              })}
            </div>
          </div>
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

        {/* Card 3: ENGINE IDLE (Interactive Toggle for Show/Hide Idle Vehicles) */}
        <div 
          onClick={() => setShowIdleVehicles(!showIdleVehicles)}
          className={`bg-white dark:bg-slate-900 border rounded-2xl p-3.5 flex items-center justify-between shadow-2xs cursor-pointer transition-all hover:scale-[1.02] ${
            !showIdleVehicles 
              ? 'border-amber-500/80 ring-2 ring-amber-500/20 bg-amber-50/20 dark:bg-amber-950/20' 
              : 'border-slate-200 dark:border-slate-800'
          }`}
          title={lang === 'ar' ? 'انقر لإظهار أو إخفاء المركبات في وضع الخمول' : 'Cliquer pour afficher/masquer les véhicules au ralenti'}
        >
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span>{t.kpiEngineIdle}</span>
              <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full ${
                !showIdleVehicles 
                  ? 'bg-amber-500 text-white' 
                  : 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400'
              }`}>
                {!showIdleVehicles ? (lang === 'ar' ? 'مخفي' : 'Masqué') : (lang === 'ar' ? 'مرئي' : 'Visible')}
              </span>
            </div>
            <div className="text-2xl font-black text-amber-500 dark:text-amber-400 font-mono mt-0.5">
              {idleCount}
            </div>
          </div>
          <div className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
            !showIdleVehicles
              ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
              : 'bg-amber-50 dark:bg-amber-950/60 border-amber-100 dark:border-amber-800/80 text-amber-500 dark:text-amber-400'
          }`}>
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

      {/* 3. The Map Container (shown in split & map modes, or always when in Fullscreen Control Room mode) */}
      {(layoutMode === 'split' || layoutMode === 'map' || isFullscreen) && (
        <div
          ref={fullscreenContainerRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-50 w-screen h-screen flex flex-col bg-slate-950 text-white overflow-hidden select-none animate-in fade-in"
              : `px-4 lg:px-6 ${layoutMode === 'map' ? 'flex-1 mb-4' : 'h-[390px] mb-4'}`
          }
        >
          <div
            className={`w-full h-full relative overflow-hidden flex flex-col ${
              isFullscreen
                ? "bg-slate-950"
                : "rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm bg-slate-100 dark:bg-slate-900"
            }`}
          >
            {/* FULLSCREEN CONTROL ROOM TOP COMMAND BAR (Visible only in Fullscreen) */}
            {isFullscreen && (
              <div className="h-14 bg-slate-900/95 border-b border-slate-800 backdrop-blur-md px-4 flex items-center justify-between gap-3 z-30 shrink-0 text-xs">
                {/* Left: Brand, Live Radar, & Real-time Operations Clock */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center justify-center">
                      <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping absolute" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 relative" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-black text-xs tracking-wider text-white uppercase flex items-center gap-1.5 font-mono">
                        FLOTTEMAESTRO
                        <span className="text-[10px] text-emerald-400 font-bold px-1.5 py-0.2 rounded bg-emerald-950/80 border border-emerald-800/80">
                          {t.controlRoomTitle || 'POSTE DE COMMANDEMENT'}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Live Clock Display */}
                  <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-xl bg-slate-950/70 border border-slate-800 font-mono text-[11px] text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                    <span className="font-bold text-white tracking-widest">{controlRoomTime}</span>
                    <span className="text-slate-500 text-[10px]">|</span>
                    <span className="text-slate-400 text-[10px]">{controlRoomDate}</span>
                  </div>

                  {/* Micro KPI Capsules */}
                  <div className="hidden xl:flex items-center gap-1.5 font-mono text-[11px]">
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-950/70 border border-emerald-800/70 text-emerald-300 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {movingCount} {lang === 'ar' ? 'سير' : 'En route'}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-950/70 border border-amber-800/70 text-amber-300 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      {idleCount} {lang === 'ar' ? 'تباطؤ' : 'Ralenti'}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-bold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      {stoppedCount} {lang === 'ar' ? 'توقف' : 'Arrêt'}
                    </span>
                  </div>
                </div>

                {/* Center: Fast Vehicle Locator Search */}
                <div className="relative w-48 sm:w-64 md:w-80">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={controlRoomSearch}
                    onChange={(e) => setControlRoomSearch(e.target.value)}
                    placeholder={t.controlRoomSearch || (lang === 'fr' ? 'Localiser un véhicule sur le mur...' : 'بحث سريع عن مركبة...')}
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl ps-9 pe-8 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/80 focus:border-emerald-500/80"
                  />
                  {controlRoomSearch && (
                    <button
                      onClick={() => setControlRoomSearch('')}
                      className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Right: Map Controls + HUD Toggle + Exit Button */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Map Layer Switcher (Standard | Satellite | Topographic) */}
                  <div className="flex items-center bg-slate-950/80 rounded-xl p-0.5 border border-slate-800 text-[11px] font-bold">
                    <button
                      onClick={() => setMapTileStyle('standard')}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        mapTileStyle === 'standard' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Standard Street Map"
                    >
                      <Layers className="w-3 h-3" />
                      <span>{t.mapLayerStandard}</span>
                    </button>
                    <button
                      onClick={() => setMapTileStyle('satellite')}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        mapTileStyle === 'satellite' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                      title="High-Resolution Satellite Imagery"
                    >
                      <Globe className="w-3 h-3" />
                      <span>{t.mapLayerSatellite}</span>
                    </button>
                    <button
                      onClick={() => setMapTileStyle('topographic')}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        mapTileStyle === 'topographic' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Topographic Terrain & Elevation Relief"
                    >
                      <Mountain className="w-3 h-3" />
                      <span>{t.mapLayerTopographic}</span>
                    </button>
                  </div>

                  {/* Fit Fleet Button */}
                  <button
                    onClick={handleFitFleet}
                    className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-all cursor-pointer"
                    title={t.fitFleet}
                  >
                    <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden lg:inline">{t.fitFleet}</span>
                  </button>

                  {/* Clusters Toggle Button */}
                  <button
                    onClick={() => setEnableClusters(!enableClusters)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      enableClusters
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                        : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                    }`}
                    title={t.clustersTooltip}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{t.clusters}</span>
                  </button>

                  {/* Show/Hide Idle Vehicles Toggle Button in Fullscreen */}
                  <button
                    onClick={() => setShowIdleVehicles(!showIdleVehicles)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      !showIdleVehicles
                        ? 'bg-amber-500 text-white border-amber-600 font-bold shadow-xs'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                    }`}
                    title={
                      lang === 'ar'
                        ? (showIdleVehicles ? 'إخفاء المركبات في وضع الخمول' : 'إظهار المركبات في وضع الخمول')
                        : (showIdleVehicles ? 'Masquer les véhicules au ralenti' : 'Afficher les véhicules au ralenti')
                    }
                  >
                    <Clock className={`w-3.5 h-3.5 ${!showIdleVehicles ? 'text-white' : 'text-amber-400'}`} />
                    <span className="hidden lg:inline">
                      {!showIdleVehicles
                        ? (lang === 'ar' ? 'الخمول مخفي' : 'Ralenti Masqué')
                        : (lang === 'ar' ? `الخمول (${idleCount})` : `Ralenti (${idleCount})`)}
                    </span>
                  </button>

                  {/* Toggle Side Telemetry HUD */}
                  <button
                    onClick={() => setIsFullscreenHUDOpen(!isFullscreenHUDOpen)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isFullscreenHUDOpen
                        ? 'bg-slate-800 text-emerald-300 border-slate-700'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                    title={t.controlRoomToggleHUD || 'Afficher/Masquer le volet télématique'}
                  >
                    {isFullscreenHUDOpen ? (
                      <PanelRightClose className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <PanelRightOpen className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden xl:inline">HUD</span>
                  </button>

                  {/* Exit Fullscreen Button */}
                  <button
                    onClick={exitFullscreen}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-md shadow-rose-950/50 border border-rose-400/40 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    title={lang === 'fr' ? 'Quitter le mode plein écran (Touche Échap)' : 'إنهاء الشاشة الكاملة (ESC)'}
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>{lang === 'fr' ? 'Quitter (Échap)' : lang === 'ar' ? 'خروج (ESC)' : 'Exit (ESC)'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Map Canvas and Floating Overlays Area */}
            <div className="relative flex-1 w-full h-full overflow-hidden">
              {/* NORMAL VIEW FLOATING OVERLAYS (When NOT in Fullscreen) */}
              {!isFullscreen && (
                <>
                  {/* Top-Left Map Floating Toolbar */}
                  <div className="absolute top-3 start-3 z-20 flex items-center gap-2">
                    {/* Control Room Fullscreen Button */}
                    <button
                      onClick={toggleFullscreen}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 shadow-md transition-all cursor-pointer"
                      title={lang === 'fr' ? 'Mode Plein Écran / Mur Vidéo Salle de Contrôle (Touche F)' : lang === 'ar' ? 'عرض ملء الشاشة لقاعة المراقبة (F)' : 'Control Room Fullscreen Wall (F)'}
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="hidden md:inline">{lang === 'fr' ? 'Salle de Contrôle' : lang === 'ar' ? 'قاعة المراقبة' : 'Control Room'}</span>
                    </button>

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

                    {/* Toggle Show/Hide Idle Vehicles Button */}
                    <button
                      onClick={() => setShowIdleVehicles(!showIdleVehicles)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-md border text-xs font-bold shadow-md transition-all cursor-pointer ${
                        !showIdleVehicles
                          ? 'bg-amber-500 text-white border-amber-600 shadow-amber-500/25 ring-2 ring-amber-400/40'
                          : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                      title={
                        lang === 'ar'
                          ? (showIdleVehicles ? 'إخفاء المركبات في وضع الخمول' : 'إظهار المركبات في وضع الخمول')
                          : (showIdleVehicles ? 'Masquer les véhicules au ralenti' : 'Afficher les véhicules au ralenti')
                      }
                    >
                      <Clock className={`w-3.5 h-3.5 ${!showIdleVehicles ? 'text-white' : 'text-amber-500'}`} />
                      <span>
                        {!showIdleVehicles
                          ? (lang === 'ar' ? 'الخمول مخفي' : 'Ralenti Masqué')
                          : (lang === 'ar' ? `Ralenti (${idleCount})` : `Ralenti (${idleCount})`)}
                      </span>
                    </button>

                    {/* Layer Style Switcher (Standard | Satellite | Topographic) */}
                    <div
                      role="group"
                      aria-label="Map Layer Control"
                      className="flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full p-0.5 border border-slate-200 dark:border-slate-800 text-xs font-bold shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => setMapTileStyle('standard')}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                          mapTileStyle === 'standard'
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title={lang === 'fr' ? 'Vue Standard (Routière)' : 'Standard Map View'}
                      >
                        <Layers className="w-3 h-3" />
                        <span>{t.mapLayerStandard}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapTileStyle('satellite')}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                          mapTileStyle === 'satellite'
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title={lang === 'fr' ? 'Vue Imagerie Satellite' : 'Satellite Imagery View'}
                      >
                        <Globe className="w-3 h-3" />
                        <span>{t.mapLayerSatellite}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapTileStyle('topographic')}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                          mapTileStyle === 'topographic'
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title={lang === 'fr' ? 'Vue Topographique (Relief & Altitude)' : 'Topographic Terrain View'}
                      >
                        <Mountain className="w-3 h-3" />
                        <span>{t.mapLayerTopographic}</span>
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
                </>
              )}

              {/* FULLSCREEN CONTROL ROOM FLOATING HUD DRAWER (Right Side) */}
              {isFullscreen && isFullscreenHUDOpen && (
                <div className="absolute top-3 end-3 bottom-3 w-80 sm:w-96 bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-3xl p-3.5 shadow-2xl flex flex-col gap-3 text-white z-20 overflow-hidden animate-in slide-in-from-right duration-300">
                  {/* HUD Header */}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                      <span className="font-bold text-xs tracking-wider uppercase font-mono text-emerald-400">
                        {lang === 'ar' ? 'وحدات الأسطول الحية' : 'FLOTTE OPÉRATIONNELLE'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        ({controlRoomVehicles.length})
                      </span>
                    </div>

                    <button
                      onClick={() => setIsFullscreenHUDOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Masquer le volet"
                    >
                      <PanelRightClose className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scrollable Vehicle Cards Feed */}
                  <div className="flex-1 overflow-y-auto space-y-2 pe-1">
                    {controlRoomVehicles.map((v) => {
                      const isSelected = v.id === selectedVehicleId;
                      const isMoving = v.status === 'active' && v.speedKmH > 5;
                      const isIdle = v.status === 'idle' || (v.ignition && v.speedKmH <= 5);
                      const isStopped = v.status === 'stopped' || (!v.ignition && v.status !== 'offline');

                      return (
                        <div
                          key={v.id}
                          onClick={() => handleFlyToVehicle(v)}
                          className={`p-2.5 rounded-2xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-950/50 border-emerald-500 shadow-md ring-1 ring-emerald-500/50'
                              : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800/80 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${
                                  isMoving
                                    ? 'bg-emerald-500 animate-pulse'
                                    : isIdle
                                    ? 'bg-amber-400'
                                    : isStopped
                                    ? 'bg-slate-500'
                                    : 'bg-rose-500'
                                }`}
                              />
                              <span className="font-mono font-bold text-xs text-white">
                                {v.plate}
                              </span>
                              <span className="text-[11px] text-slate-400 truncate max-w-[120px]">
                                {v.brand} {v.model}
                              </span>
                            </div>

                            <span
                              className={`font-mono text-xs font-bold ${
                                isMoving ? 'text-emerald-400' : 'text-slate-400'
                              }`}
                            >
                              {v.speedKmH} km/h
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/80 text-[10px] text-slate-400 font-mono">
                            <span className="truncate max-w-[140px]">
                              👤 {v.assignedDriver?.name || 'Non assigné'}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-amber-400 flex items-center gap-0.5">
                                <Fuel className="w-3 h-3" />
                                {v.fuelLevelPct}%
                              </span>
                              <span className="text-blue-400 flex items-center gap-0.5">
                                <Battery className="w-3 h-3" />
                                {v.batteryVoltage}V
                              </span>
                            </div>
                          </div>

                          {/* Quick Action Icons */}
                          <div className="flex items-center justify-end gap-1.5 mt-2 pt-1 border-t border-slate-800/40">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleFlyToVehicle(v);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                              title="Centrer la caméra sur ce véhicule"
                            >
                              <Crosshair className="w-3 h-3" />
                              <span>Centrer</span>
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleImmobilizer(v.id);
                              }}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-colors ${
                                v.immobilizerActive
                                  ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                              }`}
                              title="Activer/Désactiver la coupure moteur à distance"
                            >
                              {v.immobilizerActive ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                              <span>{v.immobilizerActive ? 'Coupé' : 'Actif'}</span>
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectionVehicle(v);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                              title="Fiche technique & diagnostic OBD"
                            >
                              <Eye className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* FULLSCREEN CONTROL ROOM ACTIVE VEHICLE TELEMETRY CARD (Bottom Left) */}
              {isFullscreen && activeVehicle && (
                <div className="absolute bottom-4 start-4 z-20 w-80 sm:w-96 bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-3xl p-4 shadow-2xl text-white space-y-3 animate-in fade-in slide-in-from-bottom duration-300">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-sm text-white">{activeVehicle.plate}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            CAN-BUS
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {activeVehicle.brand} {activeVehicle.model} ({activeVehicle.department})
                        </div>
                      </div>
                    </div>

                    <div className="text-end">
                      <div className="font-mono font-black text-lg text-emerald-400 leading-none">
                        {activeVehicle.speedKmH} <span className="text-xs font-normal text-slate-400">km/h</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {activeVehicle.ignition ? 'Moteur ON' : 'Contact OFF'}
                      </div>
                    </div>
                  </div>

                  {/* Quick telemetry stats grid */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                    <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 block uppercase">Carburant</span>
                      <span className="font-bold text-amber-400 text-sm mt-0.5 block">{activeVehicle.fuelLevelPct}%</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 block uppercase">Batterie</span>
                      <span className="font-bold text-blue-400 text-sm mt-0.5 block">{activeVehicle.batteryVoltage}V</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 block uppercase">Distance J</span>
                      <span className="font-bold text-white text-sm mt-0.5 block">{activeVehicle.todayDistanceKm} km</span>
                    </div>
                  </div>

                  {/* Location & Driver */}
                  <div className="text-xs text-slate-300 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-400 text-[11px] truncate">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{activeVehicle.currentLocationName}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                      <span>👤 {activeVehicle.assignedDriver?.name}</span>
                      <span className="font-mono text-slate-500">{activeVehicle.assignedDriver?.phone}</span>
                    </div>
                  </div>

                  {/* Quick Action Footer in HUD */}
                  <div className="flex items-center justify-between pt-1 gap-2">
                    <button
                      onClick={() => onToggleImmobilizer(activeVehicle.id)}
                      className={`flex-1 py-1.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        activeVehicle.immobilizerActive
                          ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-md'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      }`}
                    >
                      {activeVehicle.immobilizerActive ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{activeVehicle.immobilizerActive ? 'Coupure Active' : 'Couper Moteur'}</span>
                    </button>

                    <button
                      onClick={() => setInspectionVehicle(activeVehicle)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Détails</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Leaflet Map DOM Element */}
              <div ref={mapContainerRef} className="w-full h-full" />
            </div>
          </div>
        </div>
      )}

      {/* 4. Split Table Below the Map (shown in split & table modes, hidden in fullscreen) */}
      {(layoutMode === 'split' || layoutMode === 'table') && !isFullscreen && (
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
