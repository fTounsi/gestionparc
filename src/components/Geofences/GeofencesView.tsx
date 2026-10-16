import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import { 
  Shield, 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  MapPin, 
  Plus, 
  Trash2, 
  Search, 
  Filter, 
  Car, 
  Truck, 
  Building, 
  Radio, 
  Eye, 
  ToggleLeft, 
  ToggleRight, 
  X, 
  Check, 
  Layers, 
  Maximize2, 
  Minimize2, 
  Navigation, 
  Sliders, 
  Gauge, 
  Clock, 
  Phone, 
  User, 
  Sparkles, 
  Map as MapIcon, 
  ChevronRight, 
  AlertOctagon, 
  Volume2,
  Crosshair,
  Info,
  CircleDot,
  Undo2,
  RotateCcw
} from 'lucide-react';
import { GeofenceZone, GeofenceRuleType, Vehicle, AlertNotification } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface GeofencesViewProps {
  geofences: GeofenceZone[];
  vehicles: Vehicle[];
  lang: Language;
  onAddGeofence: (newZone: GeofenceZone) => void;
  onUpdateGeofence?: (updatedZone: GeofenceZone) => void;
  onDeleteGeofence: (id: string) => void;
  onSimulateViolation: (zoneName: string, vehiclePlate: string, reason?: 'exit' | 'entry' | 'speeding') => void;
  onViewOnMap?: (zoneId: string, vehId?: string) => void;
}

// Preset Moroccan Logistics Hubs for instant 1-click placement
const MOROCCAN_HUB_PRESETS = [
  {
    name: 'Casablanca Port & Logistics Hub',
    nameAr: 'ميناء الدار البيضاء والمنصة اللوجستية',
    city: 'Casablanca',
    center: [33.6050, -7.6050] as [number, number],
    radius: 3500,
    type: 'allowed' as const,
    ruleType: 'must_stay_inside' as const,
    speedLimit: 60,
    color: '#059669',
  },
  {
    name: 'Zone Restreinte Centre Casablanca (Médina / Boulevard d\'Anfa)',
    nameAr: 'وسط الدار البيضاء (محظور على الشاحنات الكبيرة)',
    city: 'Casablanca Centre',
    center: [33.5980, -7.6200] as [number, number],
    radius: 2200,
    type: 'restricted' as const,
    ruleType: 'forbidden_to_enter' as const,
    speedLimit: 40,
    color: '#ef4444',
  },
  {
    name: 'Dépôt Central & Parc Fermé Bouskoura',
    nameAr: 'المستودع المركزي ومرأب الشاحنات ببوسكورة',
    city: 'Bouskoura',
    center: [33.4550, -7.6400] as [number, number],
    radius: 1800,
    type: 'depot' as const,
    ruleType: 'monitored_all' as const,
    speedLimit: 30,
    color: '#2563eb',
  },
  {
    name: 'Plateforme Multimodale Fret Zenata',
    nameAr: 'المنصة اللوجستية لنقل البضائع زناتة',
    city: 'Zenata / Mohammedia',
    center: [33.6420, -7.4780] as [number, number],
    radius: 2800,
    type: 'depot' as const,
    ruleType: 'monitored_all' as const,
    speedLimit: 50,
    color: '#3b82f6',
  },
  {
    name: 'Tanger Med Free Logistics Zone & Port',
    nameAr: 'المنطقة الحرة اللوجستية وميناء طنجة المتوسط',
    city: 'Tanger Med',
    center: [35.8850, -5.5100] as [number, number],
    radius: 4200,
    type: 'allowed' as const,
    ruleType: 'must_stay_inside' as const,
    speedLimit: 60,
    color: '#059669',
  },
  {
    name: 'Aéroport Mohammed V Cargo Zone',
    nameAr: 'منطقة الشحن الجوي بمطار محمد الخامس',
    city: 'Nouaceur / Aéroport',
    center: [33.3675, -7.5898] as [number, number],
    radius: 3000,
    type: 'allowed' as const,
    ruleType: 'must_stay_inside' as const,
    speedLimit: 50,
    color: '#059669',
  },
  {
    name: 'Zone Industrielle Sidi Ghanem Marrakech',
    nameAr: 'المنطقة الصناعية سيدي غانم مراكش',
    city: 'Marrakech',
    center: [31.6650, -8.0400] as [number, number],
    radius: 2500,
    type: 'allowed' as const,
    ruleType: 'must_stay_inside' as const,
    speedLimit: 50,
    color: '#059669',
  },
  {
    name: 'Agadir Anza & Port de Pêche / Fret',
    nameAr: 'منطقة أنزا والميناء التجاري أكادير',
    city: 'Agadir',
    center: [30.4350, -9.6200] as [number, number],
    radius: 3200,
    type: 'allowed' as const,
    ruleType: 'must_stay_inside' as const,
    speedLimit: 60,
    color: '#059669',
  }
];

export const GeofencesView: React.FC<GeofencesViewProps> = ({
  geofences,
  vehicles,
  lang,
  onAddGeofence,
  onUpdateGeofence,
  onDeleteGeofence,
  onSimulateViolation,
  onViewOnMap
}) => {
  // Main view modes
  const [viewLayout, setViewLayout] = useState<'split' | 'cards' | 'map'>('split');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'allowed' | 'restricted' | 'depot'>('all');
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(geofences[0]?.id || null);

  // Vehicle Assignment Drawer / Modal
  const [assigningZone, setAssigningZone] = useState<GeofenceZone | null>(null);
  const [assignSearch, setAssignSearch] = useState('');
  const [assignTypeFilter, setAssignTypeFilter] = useState<'all' | 'truck' | 'van' | 'car'>('all');

  // Creation / Drawing Mode on Map
  const [isCreatingOnMap, setIsCreatingOnMap] = useState(false);
  const [drawMode, setDrawMode] = useState<'circle' | 'polygon'>('circle');
  const [draftCenter, setDraftCenter] = useState<[number, number]>([33.5731, -7.5898]); // Casablanca center
  const [draftRadius, setDraftRadius] = useState<number>(2000); // meters
  const [draftPolygonPoints, setDraftPolygonPoints] = useState<[number, number][]>([]);
  const [draftName, setDraftName] = useState('');
  const [draftType, setDraftType] = useState<'allowed' | 'restricted' | 'depot'>('allowed');
  const [draftRuleType, setDraftRuleType] = useState<GeofenceRuleType>('must_stay_inside');
  const [draftSpeedLimit, setDraftSpeedLimit] = useState(60);
  const [draftCity, setDraftCity] = useState('Casablanca');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftAssignedVehicles, setDraftAssignedVehicles] = useState<string[]>([]);
  const [draftNotifyExit, setDraftNotifyExit] = useState(true);
  const [draftNotifyEntry, setDraftNotifyEntry] = useState(true);
  const [draftNotifySpeeding, setDraftNotifySpeeding] = useState(true);

  // In-app test notification toast
  const [activeToastAlert, setActiveToastAlert] = useState<{
    zoneName: string;
    plate: string;
    reason: string;
    driverName: string;
    timestamp: string;
  } | null>(null);

  // Leaflet map reference
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  // Helper: Play synthesized audio alert when violation simulated
  const playAlertChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.24);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // Audio autoplay policy fallback
    }
  };

  // Creation & polygon cancellation/removal handlers
  const handleCancelCreation = () => {
    setIsCreatingOnMap(false);
    setDraftPolygonPoints([]);
    setDraftName('');
    setDraftDescription('');
    if (draftLayerRef.current) {
      draftLayerRef.current.clearLayers();
    }
  };

  const handleClearPolygonPoints = () => {
    setDraftPolygonPoints([]);
    if (draftLayerRef.current) {
      draftLayerRef.current.clearLayers();
    }
  };

  const handleUndoLastPolygonPoint = () => {
    setDraftPolygonPoints(prev => prev.slice(0, -1));
  };

  // Keyboard shortcut listener (Escape to cancel creation, Backspace to undo last point)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isCreatingOnMap) return;
      // Do not intercept if user is typing in form inputs
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(targetTag)) {
        return;
      }
      if (e.key === 'Escape') {
        handleCancelCreation();
      } else if (e.key === 'Backspace' && drawMode === 'polygon') {
        e.preventDefault();
        handleUndoLastPolygonPoint();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreatingOnMap, drawMode, draftPolygonPoints]);

  // Find currently selected zone object
  const currentSelectedZone = useMemo(() => {
    return geofences.find(z => z.id === selectedZoneId) || geofences[0] || null;
  }, [geofences, selectedZoneId]);

  // Map of vehicle objects by ID for fast lookup
  const vehicleMap = useMemo(() => {
    const map = new Map<string, Vehicle>();
    vehicles.forEach(v => map.set(v.id, v));
    return map;
  }, [vehicles]);

  // Filtered geofences list
  const filteredGeofences = useMemo(() => {
    return geofences.filter(zone => {
      const matchesSearch = 
        zone.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (zone.nameAr && zone.nameAr.includes(searchTerm)) ||
        zone.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (zone.city && zone.city.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesType = filterType === 'all' || zone.type === filterType;
      return matchesSearch && matchesType;
    });
  }, [geofences, searchTerm, filterType]);

  // Calculate assigned vehicle count per zone
  const getAssignedVehicles = (zone: GeofenceZone): Vehicle[] => {
    if (zone.assignedVehicleIds && zone.assignedVehicleIds.length > 0) {
      return zone.assignedVehicleIds
        .map(id => vehicleMap.get(id))
        .filter((v): v is Vehicle => v !== undefined);
    }
    // Fallback: smart default simulation for zones without explicit IDs
    if (zone.id.includes('casa')) {
      return vehicles.slice(0, 5);
    }
    if (zone.id.includes('bouskoura')) {
      return vehicles.slice(0, 4);
    }
    return vehicles.slice(0, 2);
  };

  // Initialize and manage Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!leafletMapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [33.5731, -7.5898],
        zoom: 11,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors & CartoDB',
        maxZoom: 19,
        subdomains: 'abcd',
      }).addTo(map);

      layersGroupRef.current = L.layerGroup().addTo(map);
      draftLayerRef.current = L.layerGroup().addTo(map);
      leafletMapRef.current = map;

      // Handle map click for Creation Mode
      map.on('click', (e: L.LeafletMouseEvent) => {
        if (!isCreatingOnMap) return;
        const clickedLat = Number(e.latlng.lat.toFixed(6));
        const clickedLng = Number(e.latlng.lng.toFixed(6));

        if (drawMode === 'circle') {
          setDraftCenter([clickedLat, clickedLng]);
        } else {
          setDraftPolygonPoints(prev => [...prev, [clickedLat, clickedLng]]);
        }
      });
    }

    // Invalidate map size on view layout changes
    setTimeout(() => {
      if (leafletMapRef.current) {
        leafletMapRef.current.invalidateSize();
      }
    }, 150);

    return () => {
      // Keep map reference stable across quick re-renders
    };
  }, [viewLayout, isCreatingOnMap, drawMode]);

  // Update map click listener when isCreatingOnMap or drawMode changes
  useEffect(() => {
    if (!leafletMapRef.current) return;
    const map = leafletMapRef.current;

    const clickHandler = (e: L.LeafletMouseEvent) => {
      if (!isCreatingOnMap) return;
      const clickedLat = Number(e.latlng.lat.toFixed(6));
      const clickedLng = Number(e.latlng.lng.toFixed(6));

      if (drawMode === 'circle') {
        setDraftCenter([clickedLat, clickedLng]);
      } else {
        setDraftPolygonPoints(prev => [...prev, [clickedLat, clickedLng]]);
      }
    };

    map.off('click');
    map.on('click', clickHandler);

    return () => {
      map.off('click', clickHandler);
    };
  }, [isCreatingOnMap, drawMode]);

  // Render geofences and assigned vehicles on map
  useEffect(() => {
    if (!leafletMapRef.current || !layersGroupRef.current) return;
    const group = layersGroupRef.current;
    group.clearLayers();

    // 1. Render all existing geofence shapes
    geofences.forEach(zone => {
      const isSelected = zone.id === selectedZoneId;
      const isRestricted = zone.type === 'restricted';
      const isDepot = zone.type === 'depot';
      const zoneColor = zone.color || (isRestricted ? '#ef4444' : isDepot ? '#2563eb' : '#059669');
      const assigned = getAssignedVehicles(zone);

      // Determine center coordinate
      let centerLat = 33.5731;
      let centerLng = -7.5898;
      if (zone.center) {
        centerLat = zone.center[0];
        centerLng = zone.center[1];
      } else if (zone.coordinates && zone.coordinates.length > 0) {
        centerLat = zone.coordinates.reduce((sum, p) => sum + p[0], 0) / zone.coordinates.length;
        centerLng = zone.coordinates.reduce((sum, p) => sum + p[1], 0) / zone.coordinates.length;
      }

      // Draw Polygon or Circle
      if (zone.shapeType === 'circle' && zone.radiusMeters) {
        const circle = L.circle([centerLat, centerLng], {
          radius: zone.radiusMeters,
          color: zoneColor,
          weight: isSelected ? 3.5 : 2,
          opacity: 0.9,
          fillColor: zoneColor,
          fillOpacity: isSelected ? 0.35 : 0.18,
          dashArray: isRestricted ? '6, 6' : undefined,
        });

        circle.on('click', () => {
          setSelectedZoneId(zone.id);
        });

        circle.bindTooltip(`
          <div class="p-1 font-sans text-xs">
            <div class="font-bold flex items-center gap-1.5" style="color: ${zoneColor}">
              <span>${zone.name}</span>
            </div>
            <div class="text-[10px] text-slate-500 mt-0.5">
              ${zone.ruleType === 'must_stay_inside' 
                ? '⚠️ Confinement: ne doit pas sortir' 
                : zone.ruleType === 'forbidden_to_enter' 
                ? '⛔ Zone Interdite (No-Go)' 
                : 'Pointage Dépôt'}
            </div>
            <div class="text-[10px] font-semibold text-emerald-600 mt-0.5">
              ${assigned.length} véhicule(s) affecté(s)
            </div>
          </div>
        `, { sticky: true });

        circle.addTo(group);
      } else if (zone.coordinates && zone.coordinates.length >= 3) {
        const polygon = L.polygon(zone.coordinates, {
          color: zoneColor,
          weight: isSelected ? 3.5 : 2,
          opacity: 0.9,
          fillColor: zoneColor,
          fillOpacity: isSelected ? 0.35 : 0.18,
          dashArray: isRestricted ? '6, 6' : undefined,
        });

        polygon.on('click', () => {
          setSelectedZoneId(zone.id);
        });

        polygon.bindTooltip(`
          <div class="p-1 font-sans text-xs">
            <div class="font-bold flex items-center gap-1.5" style="color: ${zoneColor}">
              <span>${zone.name}</span>
            </div>
            <div class="text-[10px] text-slate-500 mt-0.5">
              ${zone.ruleType === 'must_stay_inside' 
                ? '⚠️ Confinement: ne doit pas sortir' 
                : zone.ruleType === 'forbidden_to_enter' 
                ? '⛔ Zone Interdite (No-Go)' 
                : 'Pointage Dépôt'}
            </div>
            <div class="text-[10px] font-semibold text-emerald-600 mt-0.5">
              ${assigned.length} véhicule(s) affecté(s)
            </div>
          </div>
        `, { sticky: true });

        polygon.addTo(group);
      }

      // Add Centroid Badge Icon
      const zoneIcon = L.divIcon({
        className: 'custom-zone-marker',
        html: `
          <div style="
            background: ${zoneColor};
            color: #ffffff;
            font-size: 10px;
            font-weight: 700;
            padding: 3px 8px;
            border-radius: 9999px;
            border: 2px solid #ffffff;
            box-shadow: 0 4px 12px rgba(0,0,0,0.25);
            display: flex;
            align-items: center;
            gap: 4px;
            white-space: nowrap;
            transform: translate(-50%, -50%);
          ">
            <span>${zone.type === 'restricted' ? '⛔' : zone.type === 'depot' ? '🏢' : '🛡️'}</span>
            <span>${zone.name.split(' ')[0]}</span>
            <span style="background: rgba(255,255,255,0.3); padding: 1px 5px; border-radius: 6px; font-size: 9px;">${assigned.length}</span>
          </div>
        `,
        iconSize: [0, 0],
      });

      L.marker([centerLat, centerLng], { icon: zoneIcon })
        .on('click', () => setSelectedZoneId(zone.id))
        .addTo(group);
    });

    // 2. Render Vehicles belonging to or near zones
    vehicles.forEach(vehicle => {
      const isAssignedToSelected = currentSelectedZone?.assignedVehicleIds?.includes(vehicle.id);
      
      const vehIcon = L.divIcon({
        className: 'custom-veh-marker',
        html: `
          <div style="
            background: ${isAssignedToSelected ? '#10b981' : '#1e293b'};
            color: white;
            border: 2px solid ${isAssignedToSelected ? '#ffffff' : '#94a3b8'};
            padding: 2px 6px;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            font-size: 9px;
            font-family: monospace;
            font-weight: bold;
            display: flex;
            align-items: center;
            gap: 3px;
            transform: translate(-50%, -50%);
          ">
            <span>${vehicle.type === 'truck' ? '🚛' : '🚐'}</span>
            <span>${vehicle.plate.split(' | ')[0] || vehicle.plate}</span>
          </div>
        `,
        iconSize: [0, 0],
      });

      const marker = L.marker([vehicle.latitude, vehicle.longitude], { icon: vehIcon });
      marker.bindPopup(`
        <div class="p-2 font-sans text-xs">
          <div class="font-bold text-slate-900">${vehicle.brand} ${vehicle.model}</div>
          <div class="font-mono text-emerald-600 font-bold">${vehicle.plate}</div>
          <div class="text-slate-500 text-[11px] mt-1">Chauffeur: ${vehicle.assignedDriver?.name || 'Non affecté'}</div>
          <div class="text-slate-500 text-[11px]">Vitesse: ${vehicle.speedKmH} km/h</div>
          <div class="text-slate-500 text-[11px]">Position: ${vehicle.currentLocationName}</div>
        </div>
      `);
      marker.addTo(group);
    });

  }, [geofences, vehicles, selectedZoneId, currentSelectedZone]);

  // Render creation draft preview on map (interactive circle or polygon)
  useEffect(() => {
    if (!leafletMapRef.current || !draftLayerRef.current) return;
    const draftGroup = draftLayerRef.current;
    draftGroup.clearLayers();

    if (!isCreatingOnMap) return;

    const draftColor = draftType === 'restricted' ? '#ef4444' : draftType === 'depot' ? '#2563eb' : '#059669';

    if (drawMode === 'circle') {
      // Circle preview
      const previewCircle = L.circle(draftCenter, {
        radius: draftRadius,
        color: draftColor,
        weight: 3,
        dashArray: '6, 6',
        fillColor: draftColor,
        fillOpacity: 0.25,
      }).addTo(draftGroup);

      // Center Pin Marker
      const centerPin = L.marker(draftCenter, {
        draggable: true,
        icon: L.divIcon({
          className: 'draft-center-pin',
          html: `
            <div style="
              width: 24px;
              height: 24px;
              background: ${draftColor};
              border: 3px solid #ffffff;
              border-radius: 50%;
              box-shadow: 0 4px 12px rgba(0,0,0,0.4);
              transform: translate(-50%, -50%);
              display: flex;
              align-items: center;
              justify-content: center;
              color: white;
              font-size: 11px;
            ">
              🎯
            </div>
          `,
          iconSize: [0, 0]
        })
      }).addTo(draftGroup);

      centerPin.on('dragend', (e: any) => {
        const newPos = e.target.getLatLng();
        setDraftCenter([Number(newPos.lat.toFixed(6)), Number(newPos.lng.toFixed(6))]);
      });

      // Fly map to center on initial click or preset pick
      leafletMapRef.current.panTo(draftCenter);

    } else if (drawMode === 'polygon' && draftPolygonPoints.length > 0) {
      // Polygon vertices preview
      draftPolygonPoints.forEach((pt, index) => {
        const vertexMarker = L.marker(pt, {
          icon: L.divIcon({
            className: 'draft-vertex-pin',
            html: `
              <div style="
                width: 22px;
                height: 22px;
                background: ${draftColor};
                color: white;
                font-size: 11px;
                font-weight: bold;
                border: 2px solid white;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 2px 8px rgba(0,0,0,0.35);
                cursor: pointer;
                transform: translate(-50%, -50%);
                transition: transform 0.15s ease;
              " title="Sommet #${index + 1} - Cliquez pour supprimer ce point">
                ${index + 1}
              </div>
            `,
            iconSize: [0, 0]
          })
        }).addTo(draftGroup);

        // Click vertex to delete that point directly
        vertexMarker.on('click', (e: any) => {
          if (e.originalEvent) {
            e.originalEvent.stopPropagation();
          }
          L.DomEvent.stopPropagation(e);
          setDraftPolygonPoints(prev => prev.filter((_, i) => i !== index));
        });
      });

      if (draftPolygonPoints.length >= 2) {
        L.polyline(draftPolygonPoints, {
          color: draftColor,
          weight: 3,
          dashArray: '5, 5'
        }).addTo(draftGroup);
      }

      if (draftPolygonPoints.length >= 3) {
        L.polygon(draftPolygonPoints, {
          color: draftColor,
          weight: 3,
          fillColor: draftColor,
          fillOpacity: 0.25
        }).addTo(draftGroup);
      }
    }
  }, [isCreatingOnMap, drawMode, draftCenter, draftRadius, draftPolygonPoints, draftType]);

  // Center map on a specific zone
  const handleFlyToZone = (zone: GeofenceZone) => {
    setSelectedZoneId(zone.id);
    if (!leafletMapRef.current) return;

    if (zone.center) {
      leafletMapRef.current.flyTo(zone.center, 13, { duration: 1 });
    } else if (zone.coordinates && zone.coordinates.length > 0) {
      const bounds = L.latLngBounds(zone.coordinates);
      leafletMapRef.current.flyToBounds(bounds, { padding: [40, 40], duration: 1 });
    }
  };

  // Preset Selection Handler
  const handleSelectPreset = (preset: typeof MOROCCAN_HUB_PRESETS[0]) => {
    setDraftName(preset.name);
    setDraftCity(preset.city);
    setDraftCenter(preset.center);
    setDraftRadius(preset.radius);
    setDraftType(preset.type);
    setDraftRuleType(preset.ruleType);
    setDraftSpeedLimit(preset.speedLimit);
    setDraftDescription(`Périmètre surveillé pour ${preset.name} (${preset.city})`);
    
    // Auto-assign sample vehicles matching the zone
    if (preset.type === 'restricted') {
      // Heavy trucks for no-go
      const truckIds = vehicles.filter(v => v.type === 'truck').map(v => v.id);
      setDraftAssignedVehicles(truckIds);
    } else {
      // Local distribution vans & trucks
      setDraftAssignedVehicles(vehicles.slice(0, 4).map(v => v.id));
    }

    if (leafletMapRef.current) {
      leafletMapRef.current.flyTo(preset.center, 13, { duration: 1 });
    }
  };

  // Toggle vehicle assignment for a zone
  const handleToggleVehicleInZone = (zone: GeofenceZone, vehicleId: string) => {
    const currentList = zone.assignedVehicleIds || [];
    const updatedList = currentList.includes(vehicleId)
      ? currentList.filter(id => id !== vehicleId)
      : [...currentList, vehicleId];

    const updatedZone: GeofenceZone = {
      ...zone,
      assignedVehicleIds: updatedList
    };

    if (onUpdateGeofence) {
      onUpdateGeofence(updatedZone);
    }
    if (assigningZone && assigningZone.id === zone.id) {
      setAssigningZone(updatedZone);
    }
  };

  // Bulk assign all or filtered vehicles
  const handleBulkAssignVehicles = (zone: GeofenceZone, vehicleIdsToSet: string[]) => {
    const updatedZone: GeofenceZone = {
      ...zone,
      assignedVehicleIds: vehicleIdsToSet
    };
    if (onUpdateGeofence) {
      onUpdateGeofence(updatedZone);
    }
    if (assigningZone && assigningZone.id === zone.id) {
      setAssigningZone(updatedZone);
    }
  };

  // Save new geofence created on map
  const handleSaveDraftGeofence = () => {
    if (!draftName.trim()) {
      alert(lang === 'fr' ? 'Veuillez saisir un nom pour le géofence' : 'يرجى إدخال اسم للنطاق');
      return;
    }

    const colors: Record<string, string> = {
      allowed: '#059669',
      restricted: '#ef4444',
      depot: '#2563eb'
    };

    // Build coordinates
    let coords: [number, number][] = [];
    if (drawMode === 'circle') {
      // Approximate circle as a polygon for universal compatibility
      const pointsCount = 16;
      const earthRadius = 6371000;
      const lat = draftCenter[0] * Math.PI / 180;
      const lng = draftCenter[1] * Math.PI / 180;
      const d = draftRadius / earthRadius;

      for (let i = 0; i <= pointsCount; i++) {
        const brng = (i * 2 * Math.PI) / pointsCount;
        const pLat = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brng));
        const pLng = lng + Math.atan2(Math.sin(brng) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(pLat));
        coords.push([Number((pLat * 180 / Math.PI).toFixed(6)), Number((pLng * 180 / Math.PI).toFixed(6))]);
      }
    } else {
      coords = draftPolygonPoints;
      if (coords.length > 0 && coords[0] !== coords[coords.length - 1]) {
        coords.push(coords[0]); // close polygon
      }
    }

    const newZone: GeofenceZone = {
      id: `geo-${Date.now()}`,
      name: draftName,
      nameAr: `نطاق: ${draftName}`,
      type: draftType,
      ruleType: draftRuleType,
      color: colors[draftType] || '#059669',
      description: draftDescription || `Périmètre opérationnel - Rayon: ${draftRadius}m - Vitesse max: ${draftSpeedLimit} km/h`,
      descriptionAr: `منطقة مراقبة بنظام التليماتيك - السرعة: ${draftSpeedLimit} كم/س`,
      center: draftCenter,
      radiusMeters: draftRadius,
      shapeType: drawMode,
      speedLimitKmH: draftSpeedLimit,
      assignedVehicleIds: draftAssignedVehicles.length > 0 ? draftAssignedVehicles : vehicles.slice(0, 3).map(v => v.id),
      notifyOnExit: draftNotifyExit,
      notifyOnEntry: draftNotifyEntry,
      notifyOnSpeeding: draftNotifySpeeding,
      active: true,
      city: draftCity || 'Casablanca',
      coordinates: coords
    };

    onAddGeofence(newZone);
    setSelectedZoneId(newZone.id);
    setIsCreatingOnMap(false);
    
    // Reset draft fields
    setDraftName('');
    setDraftDescription('');
    setDraftPolygonPoints([]);
  };

  // Trigger violation simulation for a specific vehicle with instant toast & chime
  const handleTriggerSimulatedBreach = (zone: GeofenceZone, vehicle: Vehicle, reason: 'exit' | 'entry' | 'speeding') => {
    playAlertChime();
    onSimulateViolation(zone.name, vehicle.plate, reason);

    const reasonLabel = reason === 'exit'
      ? (lang === 'fr' ? 'Sortie de périmètre non autorisée' : 'خروج غير مصرح به من النطاق')
      : reason === 'entry'
      ? (lang === 'fr' ? 'Intrusion dans une zone interdite (No-Go)' : 'دخول إلى منطقة محظورة')
      : (lang === 'fr' ? 'Dépassement de vitesse sectorielle' : 'تجاوز السرعة القصوى');

    setActiveToastAlert({
      zoneName: zone.name,
      plate: vehicle.plate,
      reason: reasonLabel,
      driverName: vehicle.assignedDriver?.name || 'Chauffeur Flotte',
      timestamp: 'À l\'instant'
    });

    setTimeout(() => {
      setActiveToastAlert(null);
    }, 6000);
  };

  // Active status toggle
  const handleToggleZoneActive = (zone: GeofenceZone) => {
    const updated: GeofenceZone = {
      ...zone,
      active: zone.active !== undefined ? !zone.active : false
    };
    if (onUpdateGeofence) {
      onUpdateGeofence(updated);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      
      {/* Real-time Notification Toast for Live Breach Simulation */}
      {activeToastAlert && (
        <div className="fixed top-5 end-5 z-50 animate-in slide-in-from-top-4 fade-in duration-300 max-w-md w-full">
          <div className="bg-rose-600 text-white p-4 rounded-2xl shadow-2xl border-2 border-rose-400 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-white/20 rounded-xl mt-0.5">
                <AlertOctagon className="w-5 h-5 animate-pulse text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm tracking-wide">ALERTE GÉOFENCE IMMÉDIATE</span>
                  <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono">LIVE PUSH</span>
                </div>
                <div className="text-xs font-semibold mt-1 text-rose-100">
                  {activeToastAlert.reason}
                </div>
                <div className="text-xs text-white/90 mt-1 font-mono">
                  Véhicule : <strong className="text-white underline">{activeToastAlert.plate}</strong> ({activeToastAlert.driverName})
                </div>
                <div className="text-[11px] text-rose-200 mt-0.5">
                  Zone : <strong>{activeToastAlert.zoneName}</strong>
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

      {/* Header Section with Title and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>
                  {lang === 'fr' 
                    ? 'Gestionnaire des Géofences & Périmètres Virtuels' 
                    : lang === 'ar' 
                    ? 'نظام النطاقات الجغرافية والتحكم في المركبات' 
                    : 'Geofence & Fleet Perimeter Management'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                  {geofences.length} Zones
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'fr'
                  ? 'Dessinez sur la carte, affectez des véhicules aux zones (confinement ou no-go) et recevez des alertes instantanées.'
                  : lang === 'ar'
                  ? 'حدد النطاق على الخريطة بسهولة، عيّن المركبات الممنوعة من التجاوز، واستقبل تنبيهات فورية عند أي خرق.'
                  : 'Point & draw on map, bind vehicles to stay inside or forbid from entering, and receive instant breach alerts.'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View Mode Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
            <button
              onClick={() => setViewLayout('split')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                viewLayout === 'split' 
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' 
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Vue combinée Carte + Liste"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden md:inline">{lang === 'fr' ? 'Carte & Liste' : 'خريطة وقائمة'}</span>
            </button>

            <button
              onClick={() => setViewLayout('map')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                viewLayout === 'map' 
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' 
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Plein écran Carte"
            >
              <MapIcon className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden md:inline">{lang === 'fr' ? 'Grande Carte' : 'خريطة كاملة'}</span>
            </button>

            <button
              onClick={() => setViewLayout('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                viewLayout === 'cards' 
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' 
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Cartes et Détails"
            >
              <Sliders className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden md:inline">{lang === 'fr' ? 'Fiches' : 'بطاقات'}</span>
            </button>
          </div>

          {/* "+ Créer sur la carte" Button */}
          <button
            onClick={() => {
              setIsCreatingOnMap(true);
              setViewLayout('split');
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Nouveau Géofence sur Carte' : lang === 'ar' ? '+ رسم نطاق على الخريطة' : '+ New Geofence on Map'}</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>{lang === 'fr' ? 'Périmètres Surveillés' : 'النطاقات الفعالة'}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {geofences.filter(z => z.active !== false).length}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
            100% {lang === 'fr' ? 'géolocalisation GPS active' : 'مراقبة آنية'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>{lang === 'fr' ? 'Véhicules Assignés' : 'المركبات المخصصة'}</span>
            <Car className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400">
            {vehicles.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {lang === 'fr' ? 'Affectables individuellement' : 'قابلة للتخصيص الفردي'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>{lang === 'fr' ? 'Zones Restreintes (No-Go)' : 'المناطق المحظورة'}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
            {geofences.filter(z => z.type === 'restricted').length}
          </div>
          <div className="text-[11px] text-rose-600/80 font-medium mt-0.5">
            {lang === 'fr' ? 'Interdiction formelle poids-lourds' : 'ممنوع دخول الشاحنات'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>{lang === 'fr' ? 'Dépôts & Hubs Logistiques' : 'المستودعات وقواعد الشحن'}</span>
            <Building className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
            {geofences.filter(z => z.type === 'depot').length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {lang === 'fr' ? 'Pointage horaire automatique' : 'تسجيل مواعيد الوصول'}
          </div>
        </div>
      </div>

      {/* Main Interactive Workspace (Map + Geofences List) */}
      <div className={`grid gap-5 ${
        viewLayout === 'map' ? 'grid-cols-1' : viewLayout === 'cards' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
      }`}>
        
        {/* LEAFLET MAP SECTION */}
        {viewLayout !== 'cards' && (
          <div className={`${
            viewLayout === 'map' ? 'lg:col-span-12 h-[680px]' : 'lg:col-span-7 h-[580px]'
          } bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-md flex flex-col relative`}>
            
            {/* Map Top Floating Header / Instructions */}
            <div className="absolute top-3 inset-x-3 z-[1000] flex items-center justify-between pointer-events-none">
              {/* Status / Instructions Tag */}
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-lg pointer-events-auto flex items-center gap-2 text-xs">
                {isCreatingOnMap ? (
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {lang === 'fr' ? 'Mode Création :' : 'وضع الرسم :'}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {drawMode === 'circle'
                        ? (lang === 'fr' ? 'Cliquez sur la carte pour définir le centre' : 'انقر على الخريطة لتحديد المركز')
                        : draftPolygonPoints.length === 0
                        ? (lang === 'fr' ? 'Cliquez sur la carte pour placer le 1er sommet' : 'انقر على الخريطة لوضع أول نقطة')
                        : draftPolygonPoints.length < 3
                        ? (lang === 'fr' ? `${draftPolygonPoints.length} point(s) placé(s) — Continuez pour former une zone fermée` : `${draftPolygonPoints.length} نقاط — تابع النقر لإغلاق المضلع`)
                        : (lang === 'fr' ? `${draftPolygonPoints.length} sommets — Polygone fermé (cliquez sur un sommet pour le supprimer)` : `${draftPolygonPoints.length} نقاط — مضلع مكتمل`)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <CircleDot className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-slate-800 dark:text-white">
                      {lang === 'fr' ? 'Carte Interactive des Périmètres' : 'الخريطة التفاعلية للنطاقات'}
                    </span>
                    <span className="text-slate-400 text-[11px] hidden sm:inline">
                      ({geofences.length} {lang === 'fr' ? 'zones actives' : 'مناطق'})
                    </span>
                  </div>
                )}
              </div>

              {/* Map Preset Shortcut Button & Top Actions */}
              {isCreatingOnMap && (
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2.5 py-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-lg flex items-center gap-1 text-xs">
                    <span className="text-slate-500 text-[11px] font-semibold me-1 hidden sm:inline">
                      {lang === 'fr' ? 'Préréglages :' : 'المواقع :'}
                    </span>
                    <button
                      onClick={() => handleSelectPreset(MOROCCAN_HUB_PRESETS[0])}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-slate-700 dark:text-slate-200 font-bold text-[10px] cursor-pointer"
                    >
                      Port Casa
                    </button>
                    <button
                      onClick={() => handleSelectPreset(MOROCCAN_HUB_PRESETS[1])}
                      className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 font-bold text-[10px] cursor-pointer"
                    >
                      Médina No-Go
                    </button>
                    <button
                      onClick={() => handleSelectPreset(MOROCCAN_HUB_PRESETS[4])}
                      className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 font-bold text-[10px] cursor-pointer"
                    >
                      Tanger Med
                    </button>
                  </div>

                  {/* Clear polygon button in top header if points exist */}
                  {drawMode === 'polygon' && draftPolygonPoints.length > 0 && (
                    <button
                      onClick={handleClearPolygonPoints}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/80 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-bold border border-rose-300 dark:border-rose-800 shadow-md flex items-center gap-1 cursor-pointer transition-all hover:scale-105"
                      title={lang === 'fr' ? 'Effacer tous les points du polygone en cours' : 'مسح كل نقاط المضلع'}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>{lang === 'fr' ? 'Effacer tracé' : 'مسح'}</span>
                    </button>
                  )}

                  {/* Cancel creation button */}
                  <button
                    onClick={handleCancelCreation}
                    className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 shadow-lg cursor-pointer transition-colors"
                    title={lang === 'fr' ? 'Annuler la création et fermer' : 'إلغاء وخروج'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* The Actual Leaflet Map Canvas */}
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {/* Creation Floating Control Bar on Map Bottom */}
            {isCreatingOnMap && (
              <div className="absolute bottom-3 inset-x-3 z-[1000] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 rounded-3xl border border-slate-200/90 dark:border-slate-700/90 shadow-2xl space-y-3">
                <div className="flex flex-col md:flex-row items-center justify-between gap-3">
                  
                  {/* Left: Shape selector & Radius Slider OR Polygon Controls */}
                  <div className="flex items-center gap-2.5 w-full md:w-auto flex-wrap">
                    {/* Shape mode toggle */}
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
                      <button
                        onClick={() => setDrawMode('circle')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          drawMode === 'circle' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                        }`}
                      >
                        {lang === 'fr' ? '⭕ Cercle' : 'دائرة'}
                      </button>
                      <button
                        onClick={() => setDrawMode('polygon')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          drawMode === 'polygon' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                        }`}
                      >
                        {lang === 'fr' ? '⬡ Polygone libre' : 'مضلع حر'}
                      </button>
                    </div>

                    {/* Radius Slider (for Circle) */}
                    {drawMode === 'circle' && (
                      <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        <span className="text-slate-500 text-[11px] font-semibold whitespace-nowrap">
                          {lang === 'fr' ? 'Rayon :' : 'نصف القطر :'}
                        </span>
                        <input
                          type="range"
                          min="300"
                          max="15000"
                          step="100"
                          value={draftRadius}
                          onChange={(e) => setDraftRadius(Number(e.target.value))}
                          className="w-24 sm:w-32 accent-emerald-600 cursor-pointer"
                        />
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs whitespace-nowrap">
                          {draftRadius >= 1000 ? `${(draftRadius / 1000).toFixed(1)} km` : `${draftRadius} m`}
                        </span>
                      </div>
                    )}

                    {/* Polygon Dynamic Controls (Undo, Clear, Points Count) */}
                    {drawMode === 'polygon' && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Point status badge */}
                        <div className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                          draftPolygonPoints.length >= 3
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                            : draftPolygonPoints.length > 0
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}>
                          <MapPin className="w-3.5 h-3.5" />
                          <span>
                            {draftPolygonPoints.length === 0
                              ? (lang === 'fr' ? '0 sommet' : '0 نقاط')
                              : draftPolygonPoints.length < 3
                              ? (lang === 'fr' ? `${draftPolygonPoints.length} point(s) (min. 3)` : `${draftPolygonPoints.length} نقاط (مطلوب 3)`)
                              : (lang === 'fr' ? `${draftPolygonPoints.length} sommets (fermé)` : `${draftPolygonPoints.length} نقاط (مكتمل)`)}
                          </span>
                        </div>

                        {/* Undo Last Point */}
                        <button
                          type="button"
                          onClick={handleUndoLastPolygonPoint}
                          disabled={draftPolygonPoints.length === 0}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
                          title={lang === 'fr' ? 'Annuler le dernier point placé (Touche Retour)' : 'تراجع عن آخر نقطة'}
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{lang === 'fr' ? 'Annuler point' : 'تراجع'}</span>
                        </button>

                        {/* Clear all polygon points */}
                        <button
                          type="button"
                          onClick={handleClearPolygonPoints}
                          disabled={draftPolygonPoints.length === 0}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
                          title={lang === 'fr' ? 'Effacer et supprimer tout le polygone' : 'حذف كل نقاط المضلع'}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          <span>{lang === 'fr' ? 'Effacer le tracé' : 'مسح المضلع'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right: Cancel Button & Save Button */}
                  <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                    {/* Cancel creation button */}
                    <button
                      type="button"
                      onClick={handleCancelCreation}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                      title={lang === 'fr' ? 'Annuler la création et fermer sans enregistrer (Échap)' : 'إلغاء وخروج'}
                    >
                      <X className="w-4 h-4 text-slate-500" />
                      <span>{lang === 'fr' ? 'Annuler' : 'إلغاء'}</span>
                    </button>

                    {/* Save Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (drawMode === 'polygon' && draftPolygonPoints.length < 3) {
                          alert(lang === 'fr' 
                            ? 'Veuillez placer au moins 3 points sur la carte pour former un polygone valide.' 
                            : 'يرجى تحديد 3 نقاط على الأقل على الخريطة لتشكيل مضلع صحيح.');
                          return;
                        }
                        if (!draftName) {
                          setDraftName(`Périmètre ${draftCity} - ${Date.now().toString().slice(-4)}`);
                        }
                        handleSaveDraftGeofence();
                      }}
                      disabled={drawMode === 'polygon' && draftPolygonPoints.length < 3}
                      className={`px-4 py-2 rounded-xl text-white font-bold text-xs shadow-md transition-transform active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                        drawMode === 'polygon' && draftPolygonPoints.length < 3
                          ? 'bg-slate-400 cursor-not-allowed opacity-60'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                      title={drawMode === 'polygon' && draftPolygonPoints.length < 3 
                        ? (lang === 'fr' ? 'Placez au moins 3 points sur la carte' : 'حدد 3 نقاط على الأقل') 
                        : (lang === 'fr' ? 'Enregistrer le géofence' : 'حفظ النطاق')}
                    >
                      <Check className="w-4 h-4" />
                      <span>{lang === 'fr' ? 'Enregistrer le Périmètre' : 'حفظ النطاق الجغرافي'}</span>
                    </button>
                  </div>
                </div>

                {/* Second row: Name and rule type */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder={lang === 'fr' ? 'Nom du site (ex: Port de Casablanca, Hub Bouskoura...)' : 'اسم الموقع أو النطاق...'}
                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />

                  <select
                    value={draftType}
                    onChange={(e) => {
                      const newType = e.target.value as any;
                      setDraftType(newType);
                      if (newType === 'restricted') setDraftRuleType('forbidden_to_enter');
                      else if (newType === 'allowed') setDraftRuleType('must_stay_inside');
                      else setDraftRuleType('monitored_all');
                    }}
                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="allowed">🟢 {lang === 'fr' ? 'Périmètre Autorisé (Confinement)' : 'نطاق مصرح به'}</option>
                    <option value="restricted">🔴 {lang === 'fr' ? 'Zone Restreinte (Interdite / No-Go)' : 'منطقة محظورة وممنوعة'}</option>
                    <option value="depot">🔵 {lang === 'fr' ? 'Dépôt / Base Logistique' : 'مستودع رسمي'}</option>
                  </select>

                  <select
                    value={draftRuleType}
                    onChange={(e) => setDraftRuleType(e.target.value as any)}
                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="must_stay_inside">⚠️ {lang === 'fr' ? 'Ne doit PAS sortir (Obligatoire)' : 'ممنوع الخروج من النطاق'}</option>
                    <option value="forbidden_to_enter">⛔ {lang === 'fr' ? 'Ne doit PAS entrer (Zone Interdite)' : 'ممنوع الدخول نهائياً'}</option>
                    <option value="monitored_all">👁️ {lang === 'fr' ? 'Surveillance entrées & sorties' : 'مراقبة الدخول والخروج'}</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* GEOFENCES LIST & VEHICLE BINDING PANEL */}
        {viewLayout !== 'map' && (
          <div className={`${
            viewLayout === 'cards' ? 'lg:col-span-12' : 'lg:col-span-5'
          } space-y-4 flex flex-col justify-start`}>
            
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="relative w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={lang === 'fr' ? 'Rechercher une zone, site ou ville...' : 'بحث عن نطاق، منشأة أو مدينة...'}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs w-full sm:w-auto overflow-x-auto">
                <button
                  onClick={() => setFilterType('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'fr' ? 'Tous' : 'الكل'}
                </button>
                <button
                  onClick={() => setFilterType('allowed')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'allowed' ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'fr' ? 'Autorisés' : 'مصرح'}
                </button>
                <button
                  onClick={() => setFilterType('restricted')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'restricted' ? 'bg-rose-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'fr' ? 'Restreints' : 'محظور'}
                </button>
                <button
                  onClick={() => setFilterType('depot')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'depot' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'fr' ? 'Dépôts' : 'مستودعات'}
                </button>
              </div>
            </div>

            {/* Geofences Scrollable Cards */}
            <div className={`space-y-3 overflow-y-auto pr-1 ${
              viewLayout === 'cards' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 space-y-0' : 'max-h-[500px]'
            }`}>
              {filteredGeofences.map(zone => {
                const isSelected = zone.id === selectedZoneId;
                const assigned = getAssignedVehicles(zone);
                const isActive = zone.active !== false;

                // Rule badges
                const ruleBadge = zone.ruleType === 'must_stay_inside'
                  ? { label: lang === 'fr' ? 'Interdiction de sortir' : 'ممنوع مغادرة النطاق', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30', icon: ShieldCheck }
                  : zone.ruleType === 'forbidden_to_enter'
                  ? { label: lang === 'fr' ? 'Interdiction d\'entrer (No-Go)' : 'ممنوع الدخول نهائياً', color: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30', icon: AlertOctagon }
                  : { label: lang === 'fr' ? 'Contrôle Entrée / Sortie' : 'مراقبة الحضور والانصراف', color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30', icon: Building };

                const RuleIcon = ruleBadge.icon;

                return (
                  <div
                    key={zone.id}
                    onClick={() => handleFlyToZone(zone)}
                    className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 transition-all shadow-xs relative flex flex-col justify-between cursor-pointer ${
                      isSelected 
                        ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md' 
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    } ${!isActive ? 'opacity-60 bg-slate-50/50' : ''}`}
                  >
                    <div>
                      {/* Top Row: Icon, Name, Type, and Active Switch */}
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex items-center gap-2.5">
                          <div 
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-xs"
                            style={{ backgroundColor: zone.color || '#059669' }}
                          >
                            <MapPin className="w-4 h-4 text-white" />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900 dark:text-white text-xs leading-tight">
                              {lang === 'ar' && zone.nameAr ? zone.nameAr : zone.name}
                            </h3>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${ruleBadge.color}`}>
                                <RuleIcon className="w-3 h-3" />
                                <span>{ruleBadge.label}</span>
                              </span>
                              {zone.city && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  • {zone.city}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Active toggle */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleZoneActive(zone);
                          }}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                          title={isActive ? (lang === 'fr' ? 'Désactiver' : 'تعطيل') : (lang === 'fr' ? 'Activer' : 'تفعيل')}
                        >
                          {isActive ? (
                            <ToggleRight className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ToggleLeft className="w-6 h-6 text-slate-400 dark:text-slate-600" />
                          )}
                        </button>
                      </div>

                      {/* Description */}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">
                        {lang === 'ar' && zone.descriptionAr ? zone.descriptionAr : zone.description}
                      </p>

                      {/* Assigned Vehicles Box */}
                      <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-2.5 border border-slate-200/80 dark:border-slate-800/80 mb-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1">
                            <Car className="w-3 h-3 text-emerald-600" />
                            <span>{lang === 'fr' ? 'Véhicules Affectés' : 'المركبات المرتبطة'} :</span>
                          </span>
                          <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                            {assigned.length} {lang === 'fr' ? 'unités' : 'مركبة'}
                          </span>
                        </div>

                        {/* Vehicle Plate Badges */}
                        <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto pr-0.5">
                          {assigned.slice(0, 4).map(v => (
                            <span 
                              key={v.id} 
                              className="font-mono text-[10px] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 flex items-center gap-1 shadow-2xs"
                            >
                              <span className="text-slate-400">{v.type === 'truck' ? '🚛' : '🚐'}</span>
                              <span>{v.plate.split(' | ')[0] || v.plate}</span>
                            </span>
                          ))}
                          {assigned.length > 4 && (
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-md self-center">
                              +{assigned.length - 4}
                            </span>
                          )}
                          {assigned.length === 0 && (
                            <span className="text-[10px] text-slate-400 italic">
                              {lang === 'fr' ? 'Aucun véhicule assigné. Cliquez pour affecter.' : 'لا توجد مركبة مخصصة. انقر للتحديد.'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Parameters Row (Speed limit, Radius, Shape) */}
                      <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500 dark:text-slate-400 mb-3 font-mono">
                        <div className="bg-slate-100/70 dark:bg-slate-800/60 p-1.5 rounded-lg flex items-center justify-between">
                          <span>{lang === 'fr' ? 'Vitesse max:' : 'السرعة:'}</span>
                          <strong className="text-amber-600 dark:text-amber-400">{zone.speedLimitKmH || 60} km/h</strong>
                        </div>
                        <div className="bg-slate-100/70 dark:bg-slate-800/60 p-1.5 rounded-lg flex items-center justify-between">
                          <span>{lang === 'fr' ? 'Rayon:' : 'نصف القطر:'}</span>
                          <strong className="text-slate-800 dark:text-slate-200">
                            {zone.radiusMeters ? `${zone.radiusMeters} m` : 'Zone polygonale'}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Buttons */}
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                      {/* Manage vehicle assignments */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setAssigningZone(zone);
                        }}
                        className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 rounded-xl border border-emerald-500/20 transition-all cursor-pointer hover:scale-[1.02]"
                      >
                        <Car className="w-3.5 h-3.5" />
                        <span>{lang === 'fr' ? 'Affecter Véhicules' : 'تخصيص المركبات'}</span>
                      </button>

                      {/* Test simulation button */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const sampleVeh = assigned[0] || vehicles[0];
                            const defaultReason = zone.type === 'restricted' ? 'entry' : 'exit';
                            handleTriggerSimulatedBreach(zone, sampleVeh, defaultReason);
                          }}
                          className="flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 rounded-xl border border-rose-500/20 font-semibold cursor-pointer"
                          title={lang === 'fr' ? 'Simuler une alerte instantanée' : 'محاكاة إنذار فوري'}
                        >
                          <Radio className="w-3 h-3 animate-pulse text-rose-500" />
                          <span>{lang === 'fr' ? 'Test Alerte' : 'اختبار'}</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(lang === 'fr' ? `Supprimer la zone "${zone.name}" ?` : `هل تريد حذف النطاق "${zone.name}"؟`)) {
                              onDeleteGeofence(zone.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          title={lang === 'fr' ? 'Supprimer' : 'حذف'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredGeofences.length === 0 && (
                <div className="text-center py-10 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                  <Shield className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-xs text-slate-500">
                    {lang === 'fr' ? 'Aucun géofence ne correspond à votre recherche.' : 'لا توجد نتائج مطابقة لبحثك.'}
                  </p>
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setFilterType('all');
                    }}
                    className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                  >
                    {lang === 'fr' ? 'Réinitialiser les filtres' : 'إعادة ضبط الفلاتر'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL / DRAWER: VEHICLE ASSIGNMENT TO GEOFENCE */}
      {assigningZone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div 
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-bold shadow-md"
                  style={{ backgroundColor: assigningZone.color || '#059669' }}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'fr' ? 'Affecter des Véhicules au Géofence' : 'تخصيص المركبات للنطاق الجغرافي'}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {assigningZone.name}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="text-xs text-slate-500">
                      {(assigningZone.assignedVehicleIds || []).length} / {vehicles.length} {lang === 'fr' ? 'affectés' : 'محددة'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setAssigningZone(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Rule Definition Box */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'fr' ? 'Règle Appliquée aux Véhicules Affectés :' : 'القاعدة المطبقة على المركبات :'}</span>
                </span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  assigningZone.ruleType === 'must_stay_inside' 
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : assigningZone.ruleType === 'forbidden_to_enter'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                }`}>
                  {assigningZone.ruleType === 'must_stay_inside' 
                    ? (lang === 'fr' ? '⚠️ Ne doit PAS sortir (Périmètre Strict)' : 'ممنوع الخروج')
                    : assigningZone.ruleType === 'forbidden_to_enter'
                    ? (lang === 'fr' ? '⛔ Ne doit PAS entrer (Zone No-Go)' : 'ممنوع الدخول')
                    : (lang === 'fr' ? '👁️ Surveillance Entrées / Sorties' : 'مراقبة عامة')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {assigningZone.ruleType === 'must_stay_inside'
                  ? (lang === 'fr' 
                      ? 'Dès qu\'un véhicule coché ci-dessous franchit la limite extérieure de ce géofence, une notification push critique est transmise au centre de contrôle.'
                      : 'بمجرد أن تغادر إحدى المركبات المحددة حدود هذا النطاق، يتم إرسال تنبيه فوري لمركز العمليات.')
                  : assigningZone.ruleType === 'forbidden_to_enter'
                  ? (lang === 'fr'
                      ? 'Zone d\'exclusion : si l\'un des camions/véhicules affectés pénètre dans ce périmètre, l\'alarme d\'intrusion est instantanément déclenchée.'
                      : 'منطقة محظورة: إذا دخلت أي مركبة مخصصة لهذا النطاق، ينطلق إنذار فوري مع تسجيل الحادثة.')
                  : (lang === 'fr'
                      ? 'Enregistrement automatique des heures d\'arrivée et départ avec alertes lors des pointages.'
                      : 'تسجيل أوقات الدخول والخروج آلياً مع إشعارات دورية.')}
              </p>
            </div>

            {/* Quick Bulk Selection Buttons & Filters */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
              {/* Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder={lang === 'fr' ? 'Filtrer matricule, chauffeur...' : 'بحث عن لوحة، سائق...'}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Bulk Select Actions */}
              <div className="flex items-center gap-1.5 w-full sm:w-auto flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => handleBulkAssignVehicles(assigningZone, vehicles.map(v => v.id))}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                >
                  {lang === 'fr' ? '✓ Tout Cocher' : 'تحديد الكل'}
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAssignVehicles(assigningZone, vehicles.filter(v => v.type === 'truck').map(v => v.id))}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
                >
                  🚛 {lang === 'fr' ? 'Poids Lourds' : 'شاحنات'}
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAssignVehicles(assigningZone, vehicles.filter(v => v.type === 'van').map(v => v.id))}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
                >
                  🚐 {lang === 'fr' ? 'Fourgons' : 'مركبات نفعية'}
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAssignVehicles(assigningZone, [])}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  ✕ {lang === 'fr' ? 'Vider' : 'إلغاء'}
                </button>
              </div>
            </div>

            {/* Vehicles List with Checkboxes */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[360px]">
              {vehicles
                .filter(v => {
                  const matchQuery = 
                    v.plate.toLowerCase().includes(assignSearch.toLowerCase()) ||
                    (v.assignedDriver?.name && v.assignedDriver.name.toLowerCase().includes(assignSearch.toLowerCase())) ||
                    v.brand.toLowerCase().includes(assignSearch.toLowerCase()) ||
                    v.model.toLowerCase().includes(assignSearch.toLowerCase());
                  return matchQuery;
                })
                .map(vehicle => {
                  const isAssigned = (assigningZone.assignedVehicleIds || []).includes(vehicle.id);

                  return (
                    <div
                      key={vehicle.id}
                      onClick={() => handleToggleVehicleInZone(assigningZone, vehicle.id)}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isAssigned 
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-500/50 ring-1 ring-emerald-500/20' 
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Checkbox Icon */}
                        <div className={`w-5 h-5 rounded-lg flex items-center justify-center border transition-all ${
                          isAssigned 
                            ? 'bg-emerald-600 border-emerald-600 text-white' 
                            : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800'
                        }`}>
                          {isAssigned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        {/* Vehicle Details */}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                              {vehicle.plate}
                            </span>
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-medium">
                              {vehicle.brand} {vehicle.model}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3 text-slate-400" />
                              <span>{vehicle.assignedDriver?.name || (lang === 'fr' ? 'Chauffeur non affecté' : 'بدون سائق')}</span>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              <span className="truncate max-w-[200px]">{vehicle.currentLocationName}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Simulation Quick Action Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const reason = assigningZone.type === 'restricted' ? 'entry' : 'exit';
                          handleTriggerSimulatedBreach(assigningZone, vehicle, reason);
                        }}
                        className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 flex items-center gap-1 cursor-pointer shrink-0"
                        title={lang === 'fr' ? 'Tester la notification de violation pour ce véhicule' : 'تجربة تنبيه لهذا المركبة'}
                      >
                        <Radio className="w-3 h-3 text-rose-600 animate-pulse" />
                        <span className="hidden sm:inline">{lang === 'fr' ? 'Tester Alerte' : 'اختبار'}</span>
                      </button>
                    </div>
                  );
                })}
            </div>

            {/* Modal Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {(assigningZone.assignedVehicleIds || []).length} {lang === 'fr' ? 'véhicule(s) sous surveillance active pour ce périmètre' : 'مركبة تحت المراقبة'}
              </span>

              <button
                type="button"
                onClick={() => setAssigningZone(null)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                {lang === 'fr' ? 'Terminer & Appliquer' : 'تطبيق وحفظ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
