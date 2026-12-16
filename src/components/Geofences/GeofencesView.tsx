import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import {
  Shield,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Plus,
  Trash2,
  Search,
  Car,
  Building,
  Radio,
  ToggleLeft,
  ToggleRight,
  X,
  Check,
  Layers,
  Sliders,
  User,
  Map as MapIcon,
  AlertOctagon,
  CircleDot,
  Undo2,
  Globe,
  Compass,
  Navigation,
  Sparkles,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { GeofenceZone, GeofenceRuleType, Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';
import {
  MOROCCAN_CITIES,
  MOROCCAN_REGIONS,
  MoroccoGeoSearchOption,
  buildGeofenceFromSelection,
  resolveGeofenceGeoJsonFeature,
} from '../../data/moroccoGeofences';
import { evaluateGeofenceBreach } from '../../utils/telemetryLogic';
import { MoroccoGeoJsonSearchSelect } from './MoroccoGeoJsonSearchSelect';

interface GeofencesViewProps {
  geofences: GeofenceZone[];
  vehicles: Vehicle[];
  lang: Language;
  onAddGeofence: (newZone: GeofenceZone) => void;
  onUpdateGeofence?: (updatedZone: GeofenceZone) => void;
  onDeleteGeofence: (id: string) => void;
  onSimulateViolation: (
    zoneName: string,
    vehiclePlate: string,
    reason?: 'exit' | 'entry' | 'speeding'
  ) => void;
  onViewOnMap?: (zoneId: string, vehId?: string) => void;
}

export const GeofencesView: React.FC<GeofencesViewProps> = ({
  geofences,
  vehicles,
  lang,
  onAddGeofence,
  onUpdateGeofence,
  onDeleteGeofence,
  onSimulateViolation,
}) => {
  // Main layout & filters
  const [viewLayout, setViewLayout] = useState<'split' | 'cards' | 'map'>('split');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'allowed' | 'restricted' | 'depot'>('all');
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(geofences[0]?.id || null);

  // Easy City / Region Geofence Builder State (Open by default when creating)
  const [isBuilderOpen, setIsBuilderOpen] = useState<boolean>(false);
  const [builderMode, setBuilderMode] = useState<'city' | 'region' | 'custom'>('city');
  const [selectedCityIds, setSelectedCityIds] = useState<string[]>(['city-casablanca', 'city-rabat']);
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>(['reg-casa-settat']);
  const [citySearchQuery, setCitySearchQuery] = useState('');
  const [regionFilterForCities, setRegionFilterForCities] = useState<string>('all');
  const [builderRuleType, setBuilderRuleType] = useState<GeofenceRuleType>('must_stay_inside');
  const [builderSpeedLimit, setBuilderSpeedLimit] = useState<number>(80);
  const [builderCustomName, setBuilderCustomName] = useState<string>('');
  const [builderVehiclePreset, setBuilderVehiclePreset] = useState<'all' | 'trucks' | 'vans' | 'custom'>('all');
  const [builderCustomVehicleIds, setBuilderCustomVehicleIds] = useState<string[]>(
    vehicles.slice(0, 6).map((v) => v.id)
  );

  // Advanced manual map drawing state (optional fallback tab)
  const [drawMode, setDrawMode] = useState<'circle' | 'polygon'>('circle');
  const [draftCenter, setDraftCenter] = useState<[number, number]>([33.5731, -7.5898]);
  const [draftRadius, setDraftRadius] = useState<number>(5000);
  const [draftPolygonPoints, setDraftPolygonPoints] = useState<[number, number][]>([]);

  // Vehicle Assignment Modal state
  const [assigningZone, setAssigningZone] = useState<GeofenceZone | null>(null);
  const [assignSearch, setAssignSearch] = useState('');

  // Live GeoJSON boundary preview from the Moroccan City/Region Search-Select / Dropdown
  const [previewGeoJsonOption, setPreviewGeoJsonOption] = useState<{
    option: MoroccoGeoSearchOption;
    ruleType: GeofenceRuleType;
  } | null>(null);

  // Focused GeoJSON zone triggered by "Afficher sur la carte" button
  const [focusedGeoJsonZone, setFocusedGeoJsonZone] = useState<GeofenceZone | null>(null);

  // In-app live breach notification toast
  const [activeToastAlert, setActiveToastAlert] = useState<{
    zoneName: string;
    plate: string;
    reason: string;
    driverName: string;
    timestamp: string;
  } | null>(null);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  // Web Audio API Alert Chime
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
      // Ignore audio autoplay restriction
    }
  };

  const currentSelectedZone = useMemo(() => {
    return geofences.find((z) => z.id === selectedZoneId) || geofences[0] || null;
  }, [geofences, selectedZoneId]);

  const vehicleMap = useMemo(() => {
    const map = new Map<string, Vehicle>();
    vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [vehicles]);

  const filteredGeofences = useMemo(() => {
    return geofences.filter((zone) => {
      const matchesSearch =
        zone.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (zone.nameAr && zone.nameAr.includes(searchTerm)) ||
        zone.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (zone.city && zone.city.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesType = filterType === 'all' || zone.type === filterType;
      return matchesSearch && matchesType;
    });
  }, [geofences, searchTerm, filterType]);

  // Filtered Moroccan cities for the City Picker
  const filteredCities = useMemo(() => {
    return MOROCCAN_CITIES.filter((c) => {
      const matchesQuery =
        c.name.toLowerCase().includes(citySearchQuery.toLowerCase()) ||
        c.nameAr.includes(citySearchQuery) ||
        c.regionName.toLowerCase().includes(citySearchQuery.toLowerCase());
      const matchesRegion =
        regionFilterForCities === 'all' || c.regionId === regionFilterForCities;
      return matchesQuery && matchesRegion;
    });
  }, [citySearchQuery, regionFilterForCities]);

  // Get vehicles assigned to a zone
  const getAssignedVehicles = (zone: GeofenceZone): Vehicle[] => {
    if (zone.assignedVehicleIds && zone.assignedVehicleIds.length > 0) {
      return zone.assignedVehicleIds
        .map((id) => vehicleMap.get(id))
        .filter((v): v is Vehicle => v !== undefined);
    }
    return vehicles.slice(0, 4);
  };

  // Evaluate live vehicle compliance for a zone
  const evaluateZoneCompliance = (zone: GeofenceZone) => {
    const assigned = getAssignedVehicles(zone);
    const breachingVehicles: { vehicle: Vehicle; reason: 'exit' | 'entry' | 'speeding' }[] = [];
    const compliantVehicles: Vehicle[] = [];

    assigned.forEach((v) => {
      const result = evaluateGeofenceBreach(
        v.latitude,
        v.longitude,
        zone.shapeType || 'polygon',
        zone.center,
        zone.radiusMeters,
        zone.coordinates,
        zone.ruleType || 'must_stay_inside',
        v.speedKmH,
        zone.speedLimitKmH,
        zone.multiPolygons
      );
      if (result.isBreach) {
        const mappedReason =
          result.breachReason === 'unauthorized_entry'
            ? 'entry'
            : result.breachReason === 'overspeed'
            ? 'speeding'
            : 'exit';
        breachingVehicles.push({ vehicle: v, reason: mappedReason });
      } else {
        compliantVehicles.push(v);
      }
    });

    return { assigned, breachingVehicles, compliantVehicles };
  };

  // Toggle a Moroccan city in multi-select
  const handleToggleCitySelection = (cityId: string) => {
    setSelectedCityIds((prev) =>
      prev.includes(cityId) ? prev.filter((id) => id !== cityId) : [...prev, cityId]
    );
  };

  // Toggle a Moroccan region in multi-select
  const handleToggleRegionSelection = (regionId: string) => {
    setSelectedRegionIds((prev) =>
      prev.includes(regionId) ? prev.filter((id) => id !== regionId) : [...prev, regionId]
    );
  };

  // One-click quick creation from a single city or region chip in the top bar
  const handleQuickCreateCityOrRegion = (
    scope: 'city' | 'region',
    targetId: string,
    rule: GeofenceRuleType = 'must_stay_inside'
  ) => {
    const newZone = buildGeofenceFromSelection({
      scopeType: scope,
      selectedCityIds: scope === 'city' ? [targetId] : [],
      selectedRegionIds: scope === 'region' ? [targetId] : [],
      ruleType: rule,
      speedLimitKmH: scope === 'region' ? 100 : 60,
      assignedVehicleIds: vehicles.map((v) => v.id),
    });

    onAddGeofence(newZone);
    setSelectedZoneId(newZone.id);
    setTimeout(() => handleFlyToZone(newZone), 120);
  };

  // Resolve vehicle IDs for the builder
  const resolvedBuilderVehicleIds = useMemo(() => {
    if (builderVehiclePreset === 'all') return vehicles.map((v) => v.id);
    if (builderVehiclePreset === 'trucks')
      return vehicles.filter((v) => v.type === 'truck').map((v) => v.id);
    if (builderVehiclePreset === 'vans')
      return vehicles.filter((v) => v.type === 'van').map((v) => v.id);
    return builderCustomVehicleIds;
  }, [builderVehiclePreset, builderCustomVehicleIds, vehicles]);

  // Save Geofence from the City/Region/Custom Builder
  const handleCreateGeofenceFromBuilder = () => {
    if (builderMode === 'city' || builderMode === 'region') {
      if (builderMode === 'city' && selectedCityIds.length === 0) return;
      if (builderMode === 'region' && selectedRegionIds.length === 0) return;

      const newZone = buildGeofenceFromSelection({
        scopeType: builderMode,
        selectedCityIds,
        selectedRegionIds,
        ruleType: builderRuleType,
        speedLimitKmH: builderSpeedLimit,
        assignedVehicleIds:
          resolvedBuilderVehicleIds.length > 0
            ? resolvedBuilderVehicleIds
            : vehicles.map((v) => v.id),
        customName: builderCustomName,
      });

      onAddGeofence(newZone);
      setSelectedZoneId(newZone.id);
      setIsBuilderOpen(false);
      setBuilderCustomName('');
      setTimeout(() => handleFlyToZone(newZone), 150);
      return;
    }

    // Custom manual circle/polygon fallback
    const isRestricted = builderRuleType === 'forbidden_to_enter';
    const isConfinement = builderRuleType === 'must_stay_inside';
    const zoneType: 'allowed' | 'restricted' | 'depot' = isRestricted
      ? 'restricted'
      : isConfinement
      ? 'allowed'
      : 'depot';
    const color = isRestricted ? '#ef4444' : isConfinement ? '#059669' : '#2563eb';

    let coords: [number, number][] = [];
    if (drawMode === 'circle') {
      const pointsCount = 16;
      const earthRadius = 6371000;
      const lat = (draftCenter[0] * Math.PI) / 180;
      const lng = (draftCenter[1] * Math.PI) / 180;
      const d = draftRadius / earthRadius;
      for (let i = 0; i <= pointsCount; i++) {
        const brng = (i * 2 * Math.PI) / pointsCount;
        const pLat = Math.asin(
          Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brng)
        );
        const pLng =
          lng +
          Math.atan2(
            Math.sin(brng) * Math.sin(d) * Math.cos(lat),
            Math.cos(d) - Math.sin(lat) * Math.sin(pLat)
          );
        coords.push([
          Number(((pLat * 180) / Math.PI).toFixed(6)),
          Number(((pLng * 180) / Math.PI).toFixed(6)),
        ]);
      }
    } else {
      coords = [...draftPolygonPoints];
      if (coords.length >= 3) {
        coords.push(coords[0]);
      }
    }

    const customZone: GeofenceZone = {
      id: `geo-custom-${Date.now()}`,
      name: builderCustomName.trim() || `Zone Personnalisée (${drawMode === 'circle' ? 'Cercle' : 'Polygone'})`,
      nameAr: `منطقة مخصصة: ${builderCustomName.trim() || 'نطاق جغرافي'}`,
      type: zoneType,
      ruleType: builderRuleType,
      scopeType: 'custom',
      color,
      coordinates: coords,
      center: draftCenter,
      radiusMeters: draftRadius,
      shapeType: drawMode,
      speedLimitKmH: builderSpeedLimit,
      assignedVehicleIds: resolvedBuilderVehicleIds,
      notifyOnExit: builderRuleType !== 'forbidden_to_enter',
      notifyOnEntry: builderRuleType !== 'must_stay_inside',
      notifyOnSpeeding: true,
      active: true,
      city: 'Zone sur carte',
      description: `Périmètre personnalisé sur carte — Vitesse max ${builderSpeedLimit} km/h.`,
      descriptionAr: `نطاق مخصص على الخريطة — السرعة القصوى ${builderSpeedLimit} كم/س.`,
    };

    onAddGeofence(customZone);
    setSelectedZoneId(customZone.id);
    setIsBuilderOpen(false);
    setDraftPolygonPoints([]);
    setBuilderCustomName('');
  };

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!leafletMapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [33.2, -7.2],
        zoom: 7,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      layersGroupRef.current = L.layerGroup().addTo(map);
      draftLayerRef.current = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
    }

    setTimeout(() => {
      leafletMapRef.current?.invalidateSize();
    }, 150);
  }, [viewLayout]);

  // Handle map clicks only when in custom drawing mode
  useEffect(() => {
    if (!leafletMapRef.current) return;
    const map = leafletMapRef.current;

    const clickHandler = (e: L.LeafletMouseEvent) => {
      if (!isBuilderOpen || builderMode !== 'custom') return;
      const clickedLat = Number(e.latlng.lat.toFixed(6));
      const clickedLng = Number(e.latlng.lng.toFixed(6));

      if (drawMode === 'circle') {
        setDraftCenter([clickedLat, clickedLng]);
      } else {
        setDraftPolygonPoints((prev) => [...prev, [clickedLat, clickedLng]]);
      }
    };

    map.off('click');
    map.on('click', clickHandler);
    return () => {
      map.off('click', clickHandler);
    };
  }, [isBuilderOpen, builderMode, drawMode]);

  // Render existing geofences and vehicles on Leaflet Map
  useEffect(() => {
    if (!leafletMapRef.current || !layersGroupRef.current) return;
    const group = layersGroupRef.current;
    group.clearLayers();

    geofences.forEach((zone) => {
      if (zone.active === false) return;
      const isSelected = zone.id === selectedZoneId;
      const isRestricted = zone.type === 'restricted';
      const isDepot = zone.type === 'depot';
      const zoneColor =
        zone.color || (isRestricted ? '#ef4444' : isDepot ? '#2563eb' : '#059669');
      const assigned = getAssignedVehicles(zone);

      let centerLat = 33.5731;
      let centerLng = -7.5898;
      if (zone.center) {
        centerLat = zone.center[0];
        centerLng = zone.center[1];
      } else if (zone.coordinates && zone.coordinates.length > 0) {
        centerLat =
          zone.coordinates.reduce((sum, p) => sum + p[0], 0) / zone.coordinates.length;
        centerLng =
          zone.coordinates.reduce((sum, p) => sum + p[1], 0) / zone.coordinates.length;
      }

      const tooltipHtml = `
        <div class="p-1.5 font-sans text-xs">
          <div class="font-bold flex items-center gap-1.5" style="color: ${zoneColor}">
            <span>${zone.name}</span>
          </div>
          <div class="text-[10px] text-slate-600 mt-0.5">
            ${
              zone.ruleType === 'must_stay_inside'
                ? '🛡️ Alerte si le véhicule SORT de la ville/région'
                : zone.ruleType === 'forbidden_to_enter'
                ? '⛔ Zone Interdite : Alerte si le véhicule ENTRE'
                : '👁️ Surveillance passage & vitesse'
            }
          </div>
          <div class="text-[10px] font-mono font-bold text-emerald-600 mt-0.5">
            ${assigned.length} véhicule(s) surveillé(s) • Max ${zone.speedLimitKmH || 80} km/h
          </div>
        </div>
      `;

      // Resolve and render RFC 7946 GeoJSON boundary for city/region/polygon geofences
      const resolvedGeoJson =
        zone.shapeType !== 'circle' ? resolveGeofenceGeoJsonFeature(zone) : zone.geoJsonFeature;

      if (resolvedGeoJson) {
        const geoLayer = L.geoJSON(resolvedGeoJson as any, {
          style: () => ({
            color: zoneColor,
            weight: isSelected ? 4 : 2.2,
            opacity: 0.95,
            fillColor: zoneColor,
            fillOpacity: isSelected ? 0.34 : 0.16,
            dashArray: isRestricted ? '6, 6' : undefined,
          }),
        });
        geoLayer.on('click', () => setSelectedZoneId(zone.id));
        geoLayer.bindTooltip(tooltipHtml, { sticky: true });
        geoLayer.addTo(group);
      } else if (zone.multiPolygons && zone.multiPolygons.length > 0) {
        zone.multiPolygons.forEach((polyCoords) => {
          if (polyCoords.length >= 3) {
            const poly = L.polygon(polyCoords, {
              color: zoneColor,
              weight: isSelected ? 3.5 : 2,
              opacity: 0.9,
              fillColor: zoneColor,
              fillOpacity: isSelected ? 0.32 : 0.16,
              dashArray: isRestricted ? '6, 6' : undefined,
            });
            poly.on('click', () => setSelectedZoneId(zone.id));
            poly.bindTooltip(tooltipHtml, { sticky: true });
            poly.addTo(group);
          }
        });
      } else if (zone.shapeType === 'circle' && zone.radiusMeters) {
        const circle = L.circle([centerLat, centerLng], {
          radius: zone.radiusMeters,
          color: zoneColor,
          weight: isSelected ? 3.5 : 2,
          opacity: 0.9,
          fillColor: zoneColor,
          fillOpacity: isSelected ? 0.32 : 0.16,
          dashArray: isRestricted ? '6, 6' : undefined,
        });
        circle.on('click', () => setSelectedZoneId(zone.id));
        circle.bindTooltip(tooltipHtml, { sticky: true });
        circle.addTo(group);
      } else if (zone.coordinates && zone.coordinates.length >= 3) {
        const polygon = L.polygon(zone.coordinates, {
          color: zoneColor,
          weight: isSelected ? 3.5 : 2,
          opacity: 0.9,
          fillColor: zoneColor,
          fillOpacity: isSelected ? 0.32 : 0.16,
          dashArray: isRestricted ? '6, 6' : undefined,
        });
        polygon.on('click', () => setSelectedZoneId(zone.id));
        polygon.bindTooltip(tooltipHtml, { sticky: true });
        polygon.addTo(group);
      }

      // Label Badge at Centroid
      const badgeLabel =
        zone.selectedCities && zone.selectedCities.length > 0
          ? zone.selectedCities.join(' + ')
          : zone.selectedRegions && zone.selectedRegions.length > 0
          ? zone.selectedRegions.join(' + ')
          : zone.city || zone.name.slice(0, 18);

      const zoneIcon = L.divIcon({
        className: 'custom-zone-marker',
        html: `
          <div style="
            background: ${zoneColor};
            color: #ffffff;
            font-size: 10px;
            font-weight: 700;
            padding: 3px 8px;
            border-radius: 8px;
            border: 2px solid #ffffff;
            box-shadow: 0 4px 12px rgba(0,0,0,0.25);
            display: flex;
            align-items: center;
            gap: 4px;
            white-space: nowrap;
            transform: translate(-50%, -50%);
          ">
            <span>${zone.scopeType === 'region' ? '🗺️' : zone.scopeType === 'city' ? '🏙️' : '🛡️'}</span>
            <span>${badgeLabel}</span>
            <span style="background: rgba(255,255,255,0.28); padding: 1px 5px; border-radius: 5px; font-size: 9px; font-family: monospace;">${assigned.length}</span>
          </div>
        `,
        iconSize: [0, 0],
      });

      L.marker([centerLat, centerLng], { icon: zoneIcon })
        .on('click', () => setSelectedZoneId(zone.id))
        .addTo(group);
    });

    // Render Fleet Vehicles on Map with Compliance Coloring for Selected Zone
    vehicles.forEach((vehicle) => {
      const isAssignedToSelected =
        currentSelectedZone?.assignedVehicleIds?.includes(vehicle.id) ?? false;
      let isBreachingSelected = false;

      if (currentSelectedZone && isAssignedToSelected) {
        const check = evaluateGeofenceBreach(
          vehicle.latitude,
          vehicle.longitude,
          currentSelectedZone.shapeType || 'polygon',
          currentSelectedZone.center,
          currentSelectedZone.radiusMeters,
          currentSelectedZone.coordinates,
          currentSelectedZone.ruleType || 'must_stay_inside',
          vehicle.speedKmH,
          currentSelectedZone.speedLimitKmH,
          currentSelectedZone.multiPolygons
        );
        isBreachingSelected = check.isBreach;
      }

      const bgColor = isBreachingSelected
        ? '#e11d48'
        : isAssignedToSelected
        ? '#059669'
        : '#1e293b';

      const vehIcon = L.divIcon({
        className: 'custom-veh-marker',
        html: `
          <div style="
            background: ${bgColor};
            color: white;
            border: 2px solid ${isBreachingSelected ? '#fecdd3' : isAssignedToSelected ? '#ffffff' : '#94a3b8'};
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
            <span>${isBreachingSelected ? '⚠️' : vehicle.type === 'truck' ? '🚛' : '🚐'}</span>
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

  // Render Live Preview on Map when Dropdown / Search-Select or Builder is active
  useEffect(() => {
    if (!leafletMapRef.current || !draftLayerRef.current) return;
    const draftGroup = draftLayerRef.current;
    draftGroup.clearLayers();

    // Render live GeoJSON boundary preview from MoroccoGeoJsonSearchSelect
    if (previewGeoJsonOption && !isBuilderOpen) {
      const { option, ruleType } = previewGeoJsonOption;
      const previewColor =
        ruleType === 'forbidden_to_enter'
          ? '#ef4444'
          : ruleType === 'must_stay_inside'
          ? '#10b981'
          : '#3b82f6';

      const geoPreviewLayer = L.geoJSON(option.geoJsonFeature as any, {
        style: () => ({
          color: previewColor,
          weight: 3,
          dashArray: '6, 4',
          fillColor: previewColor,
          fillOpacity: 0.24,
        }),
      });
      geoPreviewLayer
        .bindTooltip(
          `${option.scopeType === 'region' ? '🗺️ Région' : '🏙️ Ville'} ${option.name} (${option.nameAr}) • GeoJSON`,
          { sticky: true }
        )
        .addTo(draftGroup);

      if (option.polygon.length >= 3) {
        const bounds = L.latLngBounds(option.polygon);
        leafletMapRef.current.flyToBounds(bounds, {
          padding: [50, 50],
          maxZoom: option.scopeType === 'region' ? 8 : 11,
          duration: 0.75,
        });
      }
      return;
    }

    // Render focused GeoJSON polygon when user clicks "Afficher sur la carte"
    if (focusedGeoJsonZone && !isBuilderOpen && !previewGeoJsonOption) {
      const geoFeature = resolveGeofenceGeoJsonFeature(focusedGeoJsonZone);
      const isRestricted = focusedGeoJsonZone.type === 'restricted';
      const focusColor =
        focusedGeoJsonZone.color || (isRestricted ? '#ef4444' : '#059669');

      const focusedGeoLayer = L.geoJSON(geoFeature as any, {
        style: () => ({
          color: focusColor,
          weight: 4.5,
          opacity: 1,
          fillColor: focusColor,
          fillOpacity: 0.34,
          dashArray: isRestricted ? '8, 4' : undefined,
        }),
      });

      const placeLabel =
        focusedGeoJsonZone.selectedCities?.join(' + ') ||
        focusedGeoJsonZone.selectedRegions?.join(' + ') ||
        focusedGeoJsonZone.city ||
        focusedGeoJsonZone.name;

      focusedGeoLayer
        .bindTooltip(
          `<div class="p-1.5 font-sans text-xs">
            <div class="font-bold text-slate-900">${placeLabel}</div>
            <div class="text-[10px] font-mono text-emerald-600 font-bold">GeoJSON • ${geoFeature.geometry.type}</div>
          </div>`,
          { sticky: true }
        )
        .addTo(draftGroup);

      const bounds = focusedGeoLayer.getBounds();
      if (bounds.isValid()) {
        leafletMapRef.current.flyToBounds(bounds, {
          padding: [55, 55],
          maxZoom: focusedGeoJsonZone.scopeType === 'region' ? 8 : 11,
          duration: 0.85,
        });
      }
      return;
    }

    if (!isBuilderOpen) return;

    const previewColor =
      builderRuleType === 'forbidden_to_enter'
        ? '#ef4444'
        : builderRuleType === 'must_stay_inside'
        ? '#10b981'
        : '#3b82f6';

    if (builderMode === 'city') {
      const chosenCities = MOROCCAN_CITIES.filter((c) => selectedCityIds.includes(c.id));
      const allCoords: [number, number][] = [];

      chosenCities.forEach((city) => {
        city.polygon.forEach((pt) => allCoords.push(pt));
        L.polygon(city.polygon, {
          color: previewColor,
          weight: 3,
          dashArray: '6, 4',
          fillColor: previewColor,
          fillOpacity: 0.28,
        })
          .bindTooltip(`🏙️ ${city.name} (${city.nameAr})`, { permanent: false })
          .addTo(draftGroup);
      });

      if (allCoords.length >= 3) {
        const bounds = L.latLngBounds(allCoords);
        leafletMapRef.current.flyToBounds(bounds, { padding: [50, 50], maxZoom: 11, duration: 0.8 });
      }
    } else if (builderMode === 'region') {
      const chosenRegions = MOROCCAN_REGIONS.filter((r) => selectedRegionIds.includes(r.id));
      const allCoords: [number, number][] = [];

      chosenRegions.forEach((reg) => {
        reg.polygon.forEach((pt) => allCoords.push(pt));
        L.polygon(reg.polygon, {
          color: previewColor,
          weight: 3.5,
          dashArray: '8, 4',
          fillColor: previewColor,
          fillOpacity: 0.25,
        })
          .bindTooltip(`🗺️ Région ${reg.name} (${reg.nameAr})`, { permanent: false })
          .addTo(draftGroup);
      });

      if (allCoords.length >= 3) {
        const bounds = L.latLngBounds(allCoords);
        leafletMapRef.current.flyToBounds(bounds, { padding: [40, 40], maxZoom: 8, duration: 0.8 });
      }
    } else if (builderMode === 'custom') {
      if (drawMode === 'circle') {
        L.circle(draftCenter, {
          radius: draftRadius,
          color: previewColor,
          weight: 3,
          dashArray: '6, 6',
          fillColor: previewColor,
          fillOpacity: 0.25,
        }).addTo(draftGroup);
        leafletMapRef.current.panTo(draftCenter);
      } else if (draftPolygonPoints.length >= 2) {
        L.polygon(draftPolygonPoints, {
          color: previewColor,
          weight: 3,
          fillColor: previewColor,
          fillOpacity: 0.25,
        }).addTo(draftGroup);
      }
    }
  }, [
    previewGeoJsonOption,
    focusedGeoJsonZone,
    isBuilderOpen,
    builderMode,
    selectedCityIds,
    selectedRegionIds,
    builderRuleType,
    drawMode,
    draftCenter,
    draftRadius,
    draftPolygonPoints,
  ]);

  // Center map on selected city/region and draw its associated GeoJSON polygon ("Afficher sur la carte")
  const handleShowZoneOnMap = (zone: GeofenceZone) => {
    setPreviewGeoJsonOption(null);
    setIsBuilderOpen(false);
    setSelectedZoneId(zone.id);
    setFocusedGeoJsonZone(zone);

    const focusAndDraw = () => {
      if (!leafletMapRef.current) return;
      leafletMapRef.current.invalidateSize();

      const geoFeature = resolveGeofenceGeoJsonFeature(zone);
      const tempGeoLayer = L.geoJSON(geoFeature as any);
      const geoBounds = tempGeoLayer.getBounds();

      if (geoBounds.isValid()) {
        leafletMapRef.current.flyToBounds(geoBounds, {
          padding: [55, 55],
          maxZoom: zone.scopeType === 'region' ? 8 : 11,
          duration: 0.85,
        });
      } else if (zone.center) {
        leafletMapRef.current.flyTo(zone.center, 11, { duration: 0.85 });
      }
    };

    if (viewLayout === 'cards') {
      setViewLayout('split');
      setTimeout(() => {
        mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        focusAndDraw();
      }, 180);
    } else {
      mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      focusAndDraw();
    }
  };

  // Fly map to selected zone
  const handleFlyToZone = (zone: GeofenceZone) => {
    handleShowZoneOnMap(zone);
  };

  // Toggle vehicle assignment for an existing zone
  const handleToggleVehicleInZone = (zone: GeofenceZone, vehicleId: string) => {
    const currentList = zone.assignedVehicleIds || [];
    const updatedList = currentList.includes(vehicleId)
      ? currentList.filter((id) => id !== vehicleId)
      : [...currentList, vehicleId];

    const updatedZone: GeofenceZone = {
      ...zone,
      assignedVehicleIds: updatedList,
    };

    onUpdateGeofence?.(updatedZone);
    if (assigningZone && assigningZone.id === zone.id) {
      setAssigningZone(updatedZone);
    }
  };

  const handleBulkAssignVehicles = (zone: GeofenceZone, vehicleIdsToSet: string[]) => {
    const updatedZone: GeofenceZone = {
      ...zone,
      assignedVehicleIds: vehicleIdsToSet,
    };
    onUpdateGeofence?.(updatedZone);
    if (assigningZone && assigningZone.id === zone.id) {
      setAssigningZone(updatedZone);
    }
  };

  // Trigger simulated breach alert for a city/region geofence
  const handleTriggerSimulatedBreach = (
    zone: GeofenceZone,
    vehicle: Vehicle,
    reason: 'exit' | 'entry' | 'speeding'
  ) => {
    playAlertChime();
    onSimulateViolation(zone.name, vehicle.plate, reason);

    const areaLabel =
      zone.selectedCities && zone.selectedCities.length > 0
        ? zone.selectedCities.join(', ')
        : zone.selectedRegions && zone.selectedRegions.length > 0
        ? zone.selectedRegions.join(', ')
        : zone.city || zone.name;

    const reasonLabel =
      reason === 'exit'
        ? lang === 'ar'
          ? `تجاوز ومغادرة النطاق المسموح (${areaLabel})`
          : `Dépassement / Sortie non autorisée de : ${areaLabel}`
        : reason === 'entry'
        ? lang === 'ar'
          ? `دخول غير مرخص إلى المنطقة المحظورة (${areaLabel})`
          : `Entrée / Franchissement interdit dans : ${areaLabel}`
        : lang === 'ar'
        ? `تجاوز السرعة المحددة داخل (${areaLabel})`
        : `Excès de vitesse détecté dans : ${areaLabel}`;

    setActiveToastAlert({
      zoneName: zone.name,
      plate: vehicle.plate,
      reason: reasonLabel,
      driverName: vehicle.assignedDriver?.name || 'Chauffeur Flotte',
      timestamp: "À l'instant",
    });

    setTimeout(() => {
      setActiveToastAlert(null);
    }, 6000);
  };

  const handleToggleZoneActive = (zone: GeofenceZone) => {
    const updated: GeofenceZone = {
      ...zone,
      active: zone.active !== undefined ? !zone.active : false,
    };
    onUpdateGeofence?.(updated);
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Live Breach Toast Notification */}
      {activeToastAlert && (
        <div className="fixed top-5 end-5 z-50 animate-in slide-in-from-top-4 fade-in duration-300 max-w-md w-full">
          <div className="bg-rose-600 text-white p-4 rounded-2xl shadow-2xl border-2 border-rose-400 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-white/20 rounded-xl mt-0.5">
                <AlertOctagon className="w-5 h-5 animate-pulse text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm tracking-wide">
                    {lang === 'ar' ? 'إنذار تجاوز النطاق الجغرافي' : 'ALERTE DÉPASSEMENT VILLE / RÉGION'}
                  </span>
                  <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono">
                    LIVE GPS
                  </span>
                </div>
                <div className="text-xs font-semibold mt-1 text-rose-100">
                  {activeToastAlert.reason}
                </div>
                <div className="text-xs text-white/90 mt-1 font-mono">
                  Véhicule : <strong className="text-white underline">{activeToastAlert.plate}</strong> ({activeToastAlert.driverName})
                </div>
                <div className="text-[11px] text-rose-200 mt-0.5">
                  Règle : <strong>{activeToastAlert.zoneName}</strong>
                </div>
              </div>
            </div>
            <button
              onClick={() => setActiveToastAlert(null)}
              className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <span>
                {lang === 'ar'
                  ? 'النطاقات الجغرافية حسب المدن والجهات المغربية'
                  : 'Géofences par Villes & Régions du Maroc'}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-mono font-bold">
                {geofences.length} {lang === 'ar' ? 'نطاقات' : 'Périmètres'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'اختر مدينة مغربية (الرباط، الدار البيضاء، مراكش، طنجة...) أو جهة كاملة بضغطة واحدة لتنبيهك فور تجاوز المركبة للنطاق.'
                : 'Sélectionnez directement des villes marocaines (Rabat, Casablanca, Marrakech, Tanger...) ou l’une des 12 Régions du Maroc sans tracer de polygone complexe.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View Layout Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
            <button
              onClick={() => setViewLayout('split')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                viewLayout === 'split'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden md:inline">
                {lang === 'ar' ? 'خريطة وقائمة' : 'Carte & Liste'}
              </span>
            </button>
            <button
              onClick={() => setViewLayout('map')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                viewLayout === 'map'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden md:inline">
                {lang === 'ar' ? 'خريطة كاملة' : 'Grande Carte'}
              </span>
            </button>
            <button
              onClick={() => setViewLayout('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                viewLayout === 'cards'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden md:inline">{lang === 'ar' ? 'بطاقات' : 'Fiches'}</span>
            </button>
          </div>

          {/* Primary CTA: Open City / Region Selector */}
          <button
            onClick={() => setIsBuilderOpen((prev) => !prev)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            {isBuilderOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {isBuilderOpen
                ? lang === 'ar'
                  ? 'إغلاق المعالج'
                  : 'Fermer le Sélecteur'
                : lang === 'ar'
                ? '+ اختيار مدينة أو جهة مغربية'
                : '+ Choisir Ville ou Région du Maroc'}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Search-Select & Dropdown Component: Moroccan City / Region -> Auto GeoJSON Boundary */}
      <MoroccoGeoJsonSearchSelect
        lang={lang}
        onPreviewOption={(option, ruleType) => {
          setPreviewGeoJsonOption({ option, ruleType });
        }}
        onApplyGeofence={(option, ruleType, speedLimitKmH) => {
          setPreviewGeoJsonOption(null);
          const newZone = buildGeofenceFromSelection({
            scopeType: option.scopeType,
            selectedCityIds: option.scopeType === 'city' ? [option.id] : [],
            selectedRegionIds: option.scopeType === 'region' ? [option.id] : [],
            ruleType,
            speedLimitKmH,
            assignedVehicleIds: vehicles.map((v) => v.id),
          });
          onAddGeofence(newZone);
          setSelectedZoneId(newZone.id);
          setTimeout(() => handleFlyToZone(newZone), 120);
        }}
      />

      {/* 2B. Instant 1-Click Moroccan City & Region Quick Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
          <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>
            {lang === 'ar'
              ? 'إضافة سريعة بضغطة واحدة (ممنوع التجاوز):'
              : 'Ajout 1-Clic par Ville ou Région (Alerte si dépassement) :'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {MOROCCAN_CITIES.slice(0, 7).map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => handleQuickCreateCityOrRegion('city', city.id, 'must_stay_inside')}
              className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer"
              title={`Créer un géofence pour ${city.name} (alerte si un véhicule sort de ${city.name})`}
            >
              <span>🏙️</span>
              <span>{lang === 'ar' ? city.nameAr : city.name}</span>
              <Plus className="w-3 h-3 text-emerald-500" />
            </button>
          ))}

          <span className="text-slate-300 dark:text-slate-700 mx-0.5">|</span>

          {MOROCCAN_REGIONS.slice(0, 3).map((reg) => (
            <button
              key={reg.id}
              type="button"
              onClick={() => handleQuickCreateCityOrRegion('region', reg.id, 'must_stay_inside')}
              className="px-2.5 py-1 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer"
              title={`Créer un géofence régional pour ${reg.name}`}
            >
              <span>🗺️</span>
              <span>{lang === 'ar' ? reg.nameAr : reg.name}</span>
              <Plus className="w-3 h-3 text-blue-500" />
            </button>
          ))}
        </div>
      </div>

      {/* 3. Interactive Moroccan City & Region Geofence Builder Panel */}
      {isBuilderOpen && (
        <div className="bg-white dark:bg-slate-900 border-2 border-emerald-500/60 dark:border-emerald-500/50 rounded-3xl p-5 shadow-xl space-y-5 animate-in fade-in duration-200">
          {/* Builder Top Header & Mode Switcher */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-bold uppercase">
                  ASSISTANT GÉOFENCE MAROC
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {lang === 'ar'
                    ? 'تحديد النطاق الجغرافي عبر اختيار المدن أو الجهات المغربية'
                    : 'Définir un Géofence par sélection de Villes ou Régions du Maroc'}
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'حدد مدينة أو عدة مدن (أو جهة كاملة)، وسيقوم النظام برسم الحدود تلقائياً وإطلاق تنبيه فور تجاوز المركبة لها.'
                  : 'Cochez une ou plusieurs villes (ex: Rabat + Casablanca) ou une région entière. Le contour géographique est généré automatiquement.'}
              </p>
            </div>

            {/* 3 Tabs: Par Villes | Par Régions (12) | Tracé Libre */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => setBuilderMode('city')}
                className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  builderMode === 'city'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>🏙️</span>
                <span>
                  {lang === 'ar' ? 'حسب المدن المغربية (20)' : 'Par Ville(s) Marocaine(s)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setBuilderMode('region')}
                className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  builderMode === 'region'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>🗺️</span>
                <span>
                  {lang === 'ar' ? 'حسب جهات المملكة (12)' : 'Par Région du Maroc (12)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setBuilderMode('custom')}
                className={`px-3 py-2 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  builderMode === 'custom'
                    ? 'bg-slate-800 dark:bg-slate-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>✏️</span>
                <span>{lang === 'ar' ? 'رسم يدوي' : 'Tracé Libre'}</span>
              </button>
            </div>
          </div>

          {/* MODE A: MOROCCAN CITIES MULTI-SELECTOR */}
          {builderMode === 'city' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-1">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={citySearchQuery}
                      onChange={(e) => setCitySearchQuery(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'ابحث عن مدينة (الرباط، مراكش، طنجة...)'
                          : 'Filtrer une ville (Rabat, Casablanca, Marrakech, Tanger...)'
                      }
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <select
                    value={regionFilterForCities}
                    onChange={(e) => setRegionFilterForCities(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="all">
                      {lang === 'ar' ? 'كل الجهات (20 مدينة)' : 'Toutes les régions (20 villes)'}
                    </option>
                    {MOROCCAN_REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {lang === 'ar' ? r.nameAr : r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                    {selectedCityIds.length}{' '}
                    {lang === 'ar' ? 'مدن محددة' : 'ville(s) sélectionnée(s)'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCityIds(['city-casablanca', 'city-mohammedia', 'city-rabat'])
                    }
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 text-slate-700 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Axe Casa-Rabat
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCityIds([])}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 text-slate-500 hover:text-rose-600 text-[11px] font-semibold cursor-pointer"
                  >
                    {lang === 'ar' ? 'مسح' : 'Tout décocher'}
                  </button>
                </div>
              </div>

              {/* Grid of Moroccan City Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2 max-h-56 overflow-y-auto p-1">
                {filteredCities.map((city) => {
                  const isChecked = selectedCityIds.includes(city.id);
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => handleToggleCitySelection(city.id)}
                      className={`p-2.5 rounded-xl border text-start transition-all flex items-start justify-between gap-2 cursor-pointer ${
                        isChecked
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500/30 shadow-2xs'
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate flex items-center gap-1">
                          <span>🏙️</span>
                          <span>{lang === 'ar' ? city.nameAr : city.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {city.regionName}
                        </div>
                        <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                          Rayon ~{(city.radiusMeters / 1000).toFixed(0)} km • Plaque |{city.plateCode}
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 mt-0.5 ${
                          isChecked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE B: MOROCCAN 12 REGIONS SELECTOR */}
          {builderMode === 'region' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  {lang === 'ar'
                    ? 'اختر جهة أو عدة جهات إدارية للمملكة المغربية (12 جهة رسمية):'
                    : 'Sélectionnez une ou plusieurs des 12 Régions administratives du Maroc :'}
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {selectedRegionIds.length}{' '}
                  {lang === 'ar' ? 'جهات محددة' : 'région(s) sélectionnée(s)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto p-1">
                {MOROCCAN_REGIONS.map((reg) => {
                  const isChecked = selectedRegionIds.includes(reg.id);
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => handleToggleRegionSelection(reg.id)}
                      className={`p-3 rounded-xl border text-start transition-all flex items-start justify-between gap-2.5 cursor-pointer ${
                        isChecked
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500/30 shadow-2xs'
                          : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>🗺️</span>
                          <span className="truncate">{lang === 'ar' ? reg.nameAr : reg.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                          {lang === 'ar' ? 'المدن:' : 'Villes :'} {reg.majorCities.join(', ')}
                        </div>
                        <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 mt-0.5">
                          Chef-lieu : {reg.capital} • Max {reg.defaultSpeedLimit} km/h
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 mt-0.5 ${
                          isChecked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE C: CUSTOM MAP DRAWING (OPTIONAL FALLBACK) */}
          {builderMode === 'custom' && (
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawMode('circle')}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    drawMode === 'circle'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ⭕ Cercle sur carte
                </button>
                <button
                  type="button"
                  onClick={() => setDrawMode('polygon')}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    drawMode === 'polygon'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ⬡ Polygone ({draftPolygonPoints.length} pts)
                </button>
              </div>

              {drawMode === 'circle' ? (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Rayon :</span>
                  <input
                    type="range"
                    min="500"
                    max="25000"
                    step="500"
                    value={draftRadius}
                    onChange={(e) => setDraftRadius(Number(e.target.value))}
                    className="w-32 accent-emerald-600 cursor-pointer"
                  />
                  <span className="font-mono font-bold text-emerald-600">
                    {(draftRadius / 1000).toFixed(1)} km
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">
                    Cliquez sur la carte ci-dessous pour placer les points du polygone.
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftPolygonPoints((prev) => prev.slice(0, -1))}
                    disabled={draftPolygonPoints.length === 0}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5 inline me-1" />
                    Annuler point
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2 & 3: ALERT TRIGGER RULE + VEHICLE ASSIGNMENT + CREATE BUTTON */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            {/* Alert Rule Selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                {lang === 'ar'
                  ? '1. متى ينطلق التنبيه الفوري؟'
                  : '1. Condition de Déclenchement de l’Alerte'}
              </label>
              <select
                value={builderRuleType}
                onChange={(e) => setBuilderRuleType(e.target.value as GeofenceRuleType)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="must_stay_inside">
                  🛡️{' '}
                  {lang === 'ar'
                    ? 'إنذار إذا تجاوزت المركبة أو خرجت من المدن/الجهات المحددة'
                    : 'Alerte si le véhicule DÉPASSE / SORT des villes ou régions choisies'}
                </option>
                <option value="forbidden_to_enter">
                  ⛔{' '}
                  {lang === 'ar'
                    ? 'إنذار إذا دخلت المركبة أو عبرت المدن/الجهات المحظورة'
                    : 'Alerte si le véhicule ENTRE / TRAVERSE les villes ou régions choisies'}
                </option>
                <option value="monitored_all">
                  👁️{' '}
                  {lang === 'ar'
                    ? 'مراقبة الدخول والخروج والسرعة داخل المدن/الجهات'
                    : 'Surveiller Entrées + Sorties + Vitesse max'}
                </option>
              </select>
            </div>

            {/* Fleet Assignment Preset */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                {lang === 'ar' ? '2. المركبات المعنية بالمراقبة' : '2. Véhicules Soumis à ce Périmètre'}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBuilderVehiclePreset('all')}
                  className={`flex-1 py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    builderVehiclePreset === 'all'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {lang === 'ar' ? `الكل (${vehicles.length})` : `Toute la flotte (${vehicles.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderVehiclePreset('trucks')}
                  className={`flex-1 py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    builderVehiclePreset === 'trucks'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  🚛 {lang === 'ar' ? 'الشاحنات' : 'Camions'}
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderVehiclePreset('vans')}
                  className={`flex-1 py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    builderVehiclePreset === 'vans'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  🚐 {lang === 'ar' ? 'النفعية' : 'Fourgons'}
                </button>
              </div>
            </div>

            {/* Speed Limit & Submit CTA */}
            <div className="flex items-end gap-2">
              <div className="w-28 space-y-1.5 shrink-0">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  {lang === 'ar' ? 'السرعة القصوى' : 'Vitesse Max'}
                </label>
                <div className="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-mono font-bold">
                  <input
                    type="number"
                    min={30}
                    max={120}
                    step={10}
                    value={builderSpeedLimit}
                    onChange={(e) => setBuilderSpeedLimit(Number(e.target.value))}
                    className="w-full bg-transparent text-slate-900 dark:text-white focus:outline-none"
                  />
                  <span className="text-slate-400 text-[10px]">km/h</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCreateGeofenceFromBuilder}
                disabled={
                  (builderMode === 'city' && selectedCityIds.length === 0) ||
                  (builderMode === 'region' && selectedRegionIds.length === 0)
                }
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'تفعيل النطاق الجغرافي الآن'
                    : 'Activer ce Géofence Ville / Région'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Main Interactive Workspace (Map + Geofences List) */}
      <div
        className={`grid gap-5 ${
          viewLayout === 'map' || viewLayout === 'cards'
            ? 'grid-cols-1'
            : 'grid-cols-1 lg:grid-cols-12'
        }`}
      >
        {/* LEAFLET MAP SECTION */}
        {viewLayout !== 'cards' && (
          <div
            className={`${
              viewLayout === 'map' ? 'lg:col-span-12 h-[680px]' : 'lg:col-span-7 h-[580px]'
            } bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-md flex flex-col relative`}
          >
            {/* Floating Map Status Header */}
            <div className="absolute top-3 inset-x-3 z-[1000] flex items-center justify-between pointer-events-none">
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-lg pointer-events-auto flex items-center gap-2 text-xs">
                <CircleDot className="w-4 h-4 text-emerald-600" />
                <span className="font-bold text-slate-800 dark:text-white">
                  {lang === 'ar'
                    ? 'خريطة النطاقات الجغرافية للمدن والجهات'
                    : 'Carte des Périmètres Villes & Régions du Maroc'}
                </span>
                {currentSelectedZone && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold text-[11px] hidden sm:inline">
                    • {currentSelectedZone.city || currentSelectedZone.name}
                  </span>
                )}
              </div>
            </div>

            <div ref={mapContainerRef} className="w-full h-full z-0" />
          </div>
        )}

        {/* GEOFENCES LIST & LIVE COMPLIANCE PANEL */}
        {viewLayout !== 'map' && (
          <div
            className={`${
              viewLayout === 'cards' ? 'lg:col-span-12' : 'lg:col-span-5'
            } space-y-4 flex flex-col justify-start`}
          >
            {/* Search and Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="relative w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'بحث عن مدينة، جهة أو نطاق...'
                      : 'Rechercher une ville (Rabat, Casa...), région ou zone...'
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs w-full sm:w-auto overflow-x-auto">
                <button
                  onClick={() => setFilterType('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'all'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? 'الكل' : 'Tous'}
                </button>
                <button
                  onClick={() => setFilterType('allowed')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'allowed'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? 'نطاق مسموح' : 'Autorisés'}
                </button>
                <button
                  onClick={() => setFilterType('restricted')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer text-[11px] ${
                    filterType === 'restricted'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? 'محظور' : 'Interdits'}
                </button>
              </div>
            </div>

            {/* Geofence Cards */}
            <div
              className={`space-y-3 overflow-y-auto pr-1 ${
                viewLayout === 'cards'
                  ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 space-y-0'
                  : 'max-h-[520px]'
              }`}
            >
              {filteredGeofences.map((zone) => {
                const isSelected = zone.id === selectedZoneId;
                const { assigned, breachingVehicles, compliantVehicles } =
                  evaluateZoneCompliance(zone);
                const isActive = zone.active !== false;

                const ruleBadge =
                  zone.ruleType === 'must_stay_inside'
                    ? {
                        label:
                          lang === 'ar'
                            ? 'تنبيه عند الخروج من المدينة/الجهة'
                            : 'Alerte si dépassement / sortie',
                        color:
                          'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
                        icon: ShieldCheck,
                      }
                    : zone.ruleType === 'forbidden_to_enter'
                    ? {
                        label:
                          lang === 'ar'
                            ? 'منطقة محظورة (تنبيه عند الدخول)'
                            : 'Interdit d’entrer (No-Go)',
                        color:
                          'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30',
                        icon: AlertOctagon,
                      }
                    : {
                        label:
                          lang === 'ar' ? 'مراقبة العبور والسرعة' : 'Surveillance Passage',
                        color:
                          'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30',
                        icon: Building,
                      };

                const RuleIcon = ruleBadge.icon;

                return (
                  <div
                    key={zone.id}
                    onClick={() => handleFlyToZone(zone)}
                    className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 transition-all shadow-xs relative flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    } ${!isActive ? 'opacity-60' : ''}`}
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-xs shrink-0"
                            style={{ backgroundColor: zone.color || '#059669' }}
                          >
                            <MapPin className="w-4 h-4 text-white" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {zone.scopeType === 'region'
                                  ? lang === 'ar'
                                    ? '🗺️ جهة إدارية'
                                    : '🗺️ Région Maroc'
                                  : zone.scopeType === 'city'
                                  ? lang === 'ar'
                                    ? '🏙️ مدينة مغربية'
                                    : '🏙️ Ville Maroc'
                                  : '📍 Zone'}
                              </span>
                              <h3 className="font-bold text-slate-900 dark:text-white text-xs leading-tight">
                                {lang === 'ar' && zone.nameAr ? zone.nameAr : zone.name}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${ruleBadge.color}`}
                              >
                                <RuleIcon className="w-3 h-3" />
                                <span>{ruleBadge.label}</span>
                              </span>
                              {zone.geoJsonFeature && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[9px] font-mono font-bold">
                                  GeoJSON • {zone.geoJsonFeature.geometry.type}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleZoneActive(zone);
                          }}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          {isActive ? (
                            <ToggleRight className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ToggleLeft className="w-6 h-6 text-slate-400 dark:text-slate-600" />
                          )}
                        </button>
                      </div>

                      {/* Selected Cities / Regions Tags */}
                      {(zone.selectedCities?.length || zone.selectedRegions?.length) && (
                        <div className="flex items-center gap-1.5 flex-wrap my-2">
                          {(zone.selectedCities || zone.selectedRegions || []).map((place) => (
                            <span
                              key={place}
                              className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                            >
                              <span>{zone.scopeType === 'region' ? '🗺️' : '🏙️'}</span>
                              <span>{place}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">
                        {lang === 'ar' && zone.descriptionAr
                          ? zone.descriptionAr
                          : zone.description}
                      </p>

                      {/* Live Vehicle Compliance Status Box */}
                      <div className="bg-slate-50 dark:bg-slate-950/60 rounded-xl p-2.5 border border-slate-200/80 dark:border-slate-800/80 mb-3 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-slate-600 dark:text-slate-300 font-bold flex items-center gap-1">
                            <Car className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {assigned.length}{' '}
                              {lang === 'ar' ? 'مركبات مراقبة' : 'véhicules assignés'}
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              ✓ {compliantVehicles.length}{' '}
                              {lang === 'ar' ? 'مطابقة' : 'conformes'}
                            </span>
                            {breachingVehicles.length > 0 && (
                              <span className="text-rose-600 dark:text-rose-400 font-bold animate-pulse">
                                ⚠️ {breachingVehicles.length}{' '}
                                {lang === 'ar' ? 'خارج النطاق' : 'en dépassement'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {assigned.slice(0, 5).map((v) => {
                            const isBreaching = breachingVehicles.some(
                              (b) => b.vehicle.id === v.id
                            );
                            return (
                              <span
                                key={v.id}
                                className={`font-mono text-[10px] px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                                  isBreaching
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800 font-bold'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <span>{isBreaching ? '⚠️' : '🚛'}</span>
                                <span>{v.plate.split(' | ')[0] || v.plate}</span>
                              </span>
                            );
                          })}
                          {assigned.length > 5 && (
                            <span className="text-[10px] font-mono font-bold text-slate-500 px-1.5 py-0.5">
                              +{assigned.length - 5}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShowZoneOnMap(zone);
                          }}
                          className="flex items-center gap-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-xl shadow-xs shadow-emerald-600/20 transition-all cursor-pointer"
                          title={
                            lang === 'ar'
                              ? 'عرض على الخريطة ورسم مضلع GeoJSON'
                              : 'Centrer la carte sur cette ville/région et dessiner le polygone GeoJSON'
                          }
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar' ? 'عرض على الخريطة' : 'Afficher sur la carte'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAssigningZone(zone);
                          }}
                          className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 rounded-xl border border-emerald-500/20 transition-all cursor-pointer"
                        >
                          <Car className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar' ? 'تخصيص المركبات' : 'Affecter Véhicules'}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteGeofence(zone.id);
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          title={lang === 'ar' ? 'حذف' : 'Supprimer'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 5. Tableau des Géofences (Villes & Régions du Maroc avec bouton 'Afficher sur la carte') */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <MapIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>
                  {lang === 'ar'
                    ? 'جدول النطاقات الجغرافية (المدن والجهات المغربية - GeoJSON)'
                    : 'Tableau des Géofences — Villes & Régions du Maroc (GeoJSON)'}
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {filteredGeofences.length}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'اضغط على "عرض على الخريطة" لتوسيط الخريطة تلقائياً على المدينة أو الجهة المحددة ورسم مضلع GeoJSON الخاص بها.'
                  : 'Cliquez sur « Afficher sur la carte » pour centrer automatiquement la carte sur la ville ou la région sélectionnée et dessiner son polygone GeoJSON.'}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">
                  {lang === 'ar' ? 'النطاق الجغرافي' : 'Géofence / Périmètre'}
                </th>
                <th className="py-3 px-4">
                  {lang === 'ar' ? 'المدينة أو الجهة (GeoJSON)' : 'Ville ou Région (GeoJSON)'}
                </th>
                <th className="py-3 px-4">
                  {lang === 'ar' ? 'قاعدة التنبيه والسرعة' : 'Règle & Vitesse Max'}
                </th>
                <th className="py-3 px-4">
                  {lang === 'ar' ? 'المركبات المراقبة' : 'Flotte Assignée'}
                </th>
                <th className="py-3 px-4 text-right">
                  {lang === 'ar' ? 'الإجراءات والخريطة' : 'Actions & Carte'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-xs">
              {filteredGeofences.map((zone) => {
                const isSelected = zone.id === selectedZoneId;
                const geoFeature = resolveGeofenceGeoJsonFeature(zone);
                const { assigned, breachingVehicles, compliantVehicles } =
                  evaluateZoneCompliance(zone);
                const placeNames =
                  zone.selectedCities && zone.selectedCities.length > 0
                    ? zone.selectedCities.join(' + ')
                    : zone.selectedRegions && zone.selectedRegions.length > 0
                    ? zone.selectedRegions.join(' + ')
                    : zone.city || zone.name;

                return (
                  <tr
                    key={`table-row-${zone.id}`}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Col 1: Name & Type */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: zone.color || '#059669' }}
                        />
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {lang === 'ar' && zone.nameAr ? zone.nameAr : zone.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {zone.scopeType === 'region'
                              ? lang === 'ar'
                                ? '🗺️ جهة إدارية مغربية'
                                : '🗺️ Région Administrative'
                              : zone.scopeType === 'city'
                              ? lang === 'ar'
                                ? '🏙️ مدينة مغربية'
                                : '🏙️ Ville Marocaine'
                              : '📍 Périmètre Personnalisé'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Col 2: Selected City / Region & GeoJSON Geometry Badge */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1">
                        <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{placeNames}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold">
                          GeoJSON • {geoFeature.geometry.type}
                        </span>
                      </div>
                    </td>

                    {/* Col 3: Rule & Speed Limit */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1">
                        <span
                          className={`inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            zone.ruleType === 'forbidden_to_enter'
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                              : zone.ruleType === 'must_stay_inside'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : 'bg-blue-500/10 text-blue-700 dark:text-blue-400'
                          }`}
                        >
                          {zone.ruleType === 'forbidden_to_enter'
                            ? lang === 'ar'
                              ? '⛔ منطقة محظورة'
                              : '⛔ Interdit d’entrer'
                            : zone.ruleType === 'must_stay_inside'
                            ? lang === 'ar'
                              ? '🛡️ تنبيه عند التجاوز/الخروج'
                              : '🛡️ Alerte si dépassement / sortie'
                            : lang === 'ar'
                            ? '👁️ مراقبة العبور'
                            : '👁️ Surveillance passage'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Max {zone.speedLimitKmH || 80} km/h
                        </span>
                      </div>
                    </td>

                    {/* Col 4: Assigned Vehicles & Compliance */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {assigned.length} {lang === 'ar' ? 'مركبات' : 'véh.'}
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          ({compliantVehicles.length} OK)
                        </span>
                        {breachingVehicles.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold">
                            ⚠️ {breachingVehicles.length}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Col 5: Actions with "Afficher sur la carte" button */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleShowZoneOnMap(zone)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
                            isSelected
                              ? 'bg-emerald-700 text-white ring-2 ring-emerald-500/40'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                          }`}
                          title={
                            lang === 'ar'
                              ? 'توسيط الخريطة على هذه المدينة/الجهة ورسم مضلع GeoJSON'
                              : 'Centrer automatiquement la carte sur cette ville ou région et dessiner le polygone GeoJSON'
                          }
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar' ? 'عرض على الخريطة' : 'Afficher sur la carte'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setAssigningZone(zone)}
                          className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-600 dark:text-slate-300 hover:text-emerald-600 transition-colors cursor-pointer"
                          title={lang === 'ar' ? 'تخصيص المركبات' : 'Affecter Véhicules'}
                        >
                          <Car className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteGeofence(zone.id)}
                          className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title={lang === 'ar' ? 'حذف' : 'Supprimer'}
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* MODAL: ASSIGN VEHICLES TO CITY/REGION GEOFENCE */}
      {assigningZone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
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
                    {lang === 'ar'
                      ? 'تخصيص المركبات للنطاق الجغرافي'
                      : 'Affecter des Véhicules à la Ville / Région'}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {assigningZone.name}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="text-xs text-slate-500 font-mono">
                      {(assigningZone.assignedVehicleIds || []).length} / {vehicles.length}{' '}
                      {lang === 'ar' ? 'محددة' : 'affectés'}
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

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder={
                    lang === 'ar' ? 'بحث عن لوحة، سائق...' : 'Filtrer matricule, chauffeur...'
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-1.5 w-full sm:w-auto flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() =>
                    handleBulkAssignVehicles(
                      assigningZone,
                      vehicles.map((v) => v.id)
                    )
                  }
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                >
                  ✓ {lang === 'ar' ? 'تحديد الكل' : 'Tout Cocher'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleBulkAssignVehicles(
                      assigningZone,
                      vehicles.filter((v) => v.type === 'truck').map((v) => v.id)
                    )
                  }
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 cursor-pointer"
                >
                  🚛 {lang === 'ar' ? 'الشاحنات' : 'Poids Lourds'}
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAssignVehicles(assigningZone, [])}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
                >
                  ✕ {lang === 'ar' ? 'إلغاء الكل' : 'Vider'}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[360px]">
              {vehicles
                .filter((v) => {
                  const q = assignSearch.toLowerCase();
                  return (
                    v.plate.toLowerCase().includes(q) ||
                    (v.assignedDriver?.name &&
                      v.assignedDriver.name.toLowerCase().includes(q)) ||
                    v.brand.toLowerCase().includes(q) ||
                    v.model.toLowerCase().includes(q)
                  );
                })
                .map((vehicle) => {
                  const isAssigned = (assigningZone.assignedVehicleIds || []).includes(
                    vehicle.id
                  );

                  return (
                    <div
                      key={vehicle.id}
                      onClick={() => handleToggleVehicleInZone(assigningZone, vehicle.id)}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        isAssigned
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-500/50'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded-lg flex items-center justify-center border ${
                            isAssigned
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800'
                          }`}
                        >
                          {isAssigned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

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
                              <span>{vehicle.assignedDriver?.name || 'Sans chauffeur'}</span>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              <span className="truncate max-w-[200px]">
                                {vehicle.currentLocationName}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 text-[10px] font-bold rounded-lg shrink-0 ${
                          isAssigned
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isAssigned
                          ? lang === 'ar'
                            ? 'مراقب'
                            : 'Affecté'
                          : lang === 'ar'
                          ? 'غير محدد'
                          : 'Non affecté'}
                      </span>
                    </div>
                  );
                })}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-mono">
                {(assigningZone.assignedVehicleIds || []).length}{' '}
                {lang === 'ar' ? 'مركبة تحت المراقبة' : 'véhicule(s) sous surveillance'}
              </span>

              <button
                type="button"
                onClick={() => setAssigningZone(null)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                {lang === 'ar' ? 'تطبيق وحفظ' : 'Terminer & Appliquer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
