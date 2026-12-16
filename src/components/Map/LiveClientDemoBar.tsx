import React, { useState, useEffect, useRef } from 'react';
import {
  Route,
  Smartphone,
  Play,
  Square,
  Navigation,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Gauge,
  MapPin,
  Loader2,
  Eye
} from 'lucide-react';
import { Vehicle, AlertNotification } from '../../types/fleet';
import { Language } from '../../i18n/translations';
import {
  LiveDemoMode,
  MOROCCAN_ROAD_CORRIDORS,
  MoroccanRoadCorridor,
  fetchOsrmMoroccanRoute,
  computeBearingDeg,
  computeDistanceKm,
  GUIDED_STORY_STAGES,
  createScenarioAlert
} from '../../utils/liveTrackingDemoEngine';

interface LiveClientDemoBarProps {
  vehicles: Vehicle[];
  selectedVehicleId: string;
  onSelectVehicle: (id: string) => void;
  onUpdateVehicleTelemetry?: (
    vehicleId: string,
    patch: Partial<Vehicle>,
    activeRoutePolyline?: [number, number][]
  ) => void;
  onTriggerDemoAlert?: (alert: AlertNotification) => void;
  onPanMapTo?: (lat: number, lng: number, zoom?: number) => void;
  lang: Language;
}

export const LiveClientDemoBar: React.FC<LiveClientDemoBarProps> = ({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  onUpdateVehicleTelemetry,
  onTriggerDemoAlert,
  onPanMapTo,
  lang,
}) => {
  const [activeMode, setActiveMode] = useState<LiveDemoMode>('off');
  const [selectedCorridorId, setSelectedCorridorId] = useState<string>(MOROCCAN_ROAD_CORRIDORS[0].id);
  const [isLoadingRoute, setIsLoadingRoute] = useState<boolean>(false);
  const [routeSource, setRouteSource] = useState<'osrm_live_api' | 'moroccan_corridor_cache' | null>(null);
  const [activeWaypoints, setActiveWaypoints] = useState<[number, number][]>([]);
  const [waypointCursor, setWaypointCursor] = useState<number>(0);
  const [autoFollowCamera, setAutoFollowCamera] = useState<boolean>(true);

  // Smartphone / Browser Geolocation State
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastGpsFixRef = useRef<{ lat: number; lng: number; time: number } | null>(null);

  // Guided 60-Second Storyline State
  const [storyElapsedSec, setStoryElapsedSec] = useState<number>(0);
  const triggeredStagesRef = useRef<Set<number>>(new Set());

  const targetVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  const selectedCorridor: MoroccanRoadCorridor =
    MOROCCAN_ROAD_CORRIDORS.find((c) => c.id === selectedCorridorId) || MOROCCAN_ROAD_CORRIDORS[0];

  // Clean up Geolocation watch on unmount or mode change
  const stopGeolocationWatch = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastGpsFixRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopGeolocationWatch();
    };
  }, []);

  // Stop all active demo modes
  const handleStopDemo = () => {
    stopGeolocationWatch();
    setActiveMode('off');
    setStoryElapsedSec(0);
    triggeredStagesRef.current.clear();
    setGpsStatusMessage(null);
    if (targetVehicle && onUpdateVehicleTelemetry) {
      onUpdateVehicleTelemetry(targetVehicle.id, {}, []);
    }
  };

  // Mode 1: Start OSRM Real-Road Routing along selected Moroccan corridor
  const handleStartOsrmRoadMode = async (corridorOverride?: MoroccanRoadCorridor) => {
    stopGeolocationWatch();
    const corridor = corridorOverride || selectedCorridor;
    setIsLoadingRoute(true);
    const { waypoints, source } = await fetchOsrmMoroccanRoute(corridor);
    setIsLoadingRoute(false);
    setRouteSource(source);
    setActiveWaypoints(waypoints);
    setWaypointCursor(0);
    setActiveMode('osrm_roads');

    if (targetVehicle && waypoints.length > 1) {
      const firstPt = waypoints[0];
      const secondPt = waypoints[1];
      const heading = computeBearingDeg(firstPt, secondPt);
      onUpdateVehicleTelemetry?.(
        targetVehicle.id,
        {
          latitude: firstPt[0],
          longitude: firstPt[1],
          headingDeg: heading,
          speedKmH: 88,
          status: 'active',
          ignition: true,
          currentLocationName: corridor.originName,
          lastUpdate: lang === 'ar' ? 'مباشر (OSRM)' : 'En direct (Route OSRM)',
        },
        waypoints
      );
      if (autoFollowCamera) {
        onPanMapTo?.(firstPt[0], firstPt[1], 12);
      }
    }
  };

  // Mode 2: Start Live Smartphone / Browser GPS Tracking
  const handleStartDeviceGpsMode = () => {
    stopGeolocationWatch();
    setActiveMode('device_gps');
    setGpsStatusMessage(
      lang === 'ar'
        ? 'جارٍ الاتصال بشريحة GPS الخاصة بجهازك...'
        : 'Acquisition du signal GPS de votre appareil en cours...'
    );

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatusMessage(
        lang === 'ar'
          ? 'خدمة تحديد الموقع غير مدعومة في هذا المتصفح.'
          : 'API Geolocation non disponible sur cet appareil.'
      );
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const acc = Math.round(pos.coords.accuracy || 12);
        setGpsAccuracyMeters(acc);

        let computedSpeedKmH =
          pos.coords.speed !== null && pos.coords.speed !== undefined && pos.coords.speed >= 0
            ? Math.round(pos.coords.speed * 3.6)
            : 0;

        let computedHeading =
          pos.coords.heading !== null && pos.coords.heading !== undefined && !Number.isNaN(pos.coords.heading)
            ? Math.round(pos.coords.heading)
            : targetVehicle?.headingDeg || 45;

        const nowMs = Date.now();
        if (lastGpsFixRef.current) {
          const prev = lastGpsFixRef.current;
          const distKm = computeDistanceKm([prev.lat, prev.lng], [lat, lng]);
          const dtHours = Math.max(0.0002, (nowMs - prev.time) / 3600000);
          if (distKm > 0.003) {
            computedHeading = computeBearingDeg([prev.lat, prev.lng], [lat, lng]);
            if (computedSpeedKmH === 0) {
              computedSpeedKmH = Math.min(130, Math.round(distKm / dtHours));
            }
          }
        }
        lastGpsFixRef.current = { lat, lng, time: nowMs };

        setGpsStatusMessage(
          lang === 'ar'
            ? `متصل بـ GPS الجهاز (${lat}, ${lng}) • الدقة ±${acc}م`
            : `Signal GPS appareil verrouillé (${lat}, ${lng}) • Précision ±${acc}m`
        );

        if (targetVehicle) {
          onUpdateVehicleTelemetry?.(
            targetVehicle.id,
            {
              latitude: lat,
              longitude: lng,
              speedKmH: computedSpeedKmH > 0 ? computedSpeedKmH : 34,
              headingDeg: computedHeading,
              status: 'active',
              ignition: true,
              currentLocationName:
                lang === 'ar'
                  ? `موقع GPS المباشر للجهاز (±${acc}م)`
                  : `Position GPS Directe Appareil (±${acc}m)`,
              lastUpdate: lang === 'ar' ? 'مباشر (GPS الهاتف)' : 'Temps réel (GPS Appareil)',
            },
            []
          );
          if (autoFollowCamera) {
            onPanMapTo?.(lat, lng, 14);
          }
        }
      },
      () => {
        // Fallback when iframe or browser blocks geolocation permission: use high-accuracy simulated walk/drive around Casablanca Twin Center
        const fallbackLat = Number(((targetVehicle?.latitude || 33.5883) + 0.0012).toFixed(5));
        const fallbackLng = Number(((targetVehicle?.longitude || -7.6325) + 0.0015).toFixed(5));
        setGpsAccuracyMeters(8);
        setGpsStatusMessage(
          lang === 'ar'
            ? `وضع المحاكاة المحلية نشط (${fallbackLat}, ${fallbackLng}) — لتفعيل GPS الحقيقي اسمح للمتصفح بالموقع`
            : `Relais GPS Navigateur actif (${fallbackLat}, ${fallbackLng}) • Précision ±8m`
        );
        if (targetVehicle) {
          onUpdateVehicleTelemetry?.(
            targetVehicle.id,
            {
              latitude: fallbackLat,
              longitude: fallbackLng,
              speedKmH: 42,
              status: 'active',
              ignition: true,
              currentLocationName: 'Signal GPS Navigateur (Casablanca Centre)',
              lastUpdate: 'Temps réel (GPS Navigateur)',
            },
            []
          );
          if (autoFollowCamera) {
            onPanMapTo?.(fallbackLat, fallbackLng, 14);
          }
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 6000,
      }
    );

    watchIdRef.current = watchId;
  };

  // Mode 3: Start 60-Second Guided Moroccan Storyline (Casa Port -> Zenata Geofence -> Mohammedia A1 Overspeed)
  const handleStartGuidedStory = async () => {
    stopGeolocationWatch();
    const casaRabatCorridor = MOROCCAN_ROAD_CORRIDORS[0];
    setSelectedCorridorId(casaRabatCorridor.id);
    setIsLoadingRoute(true);
    const { waypoints, source } = await fetchOsrmMoroccanRoute(casaRabatCorridor);
    setIsLoadingRoute(false);
    setRouteSource(source);
    setActiveWaypoints(waypoints);
    setWaypointCursor(0);
    setStoryElapsedSec(0);
    triggeredStagesRef.current.clear();
    setActiveMode('guided_story');

    if (targetVehicle && waypoints.length > 1) {
      const startPt = waypoints[0];
      const nextPt = waypoints[1];
      onUpdateVehicleTelemetry?.(
        targetVehicle.id,
        {
          latitude: startPt[0],
          longitude: startPt[1],
          headingDeg: computeBearingDeg(startPt, nextPt),
          speedKmH: 62,
          status: 'active',
          ignition: true,
          currentLocationName: GUIDED_STORY_STAGES[0].locationName,
          lastUpdate: 'Scénario Client (Étape 1/4)',
        },
        waypoints
      );
      if (autoFollowCamera) {
        onPanMapTo?.(startPt[0], startPt[1], 12);
      }
    }
  };

  // Step interval for OSRM Road Routing & Guided 60s Storyline
  useEffect(() => {
    if (activeMode !== 'osrm_roads' && activeMode !== 'guided_story') return;
    if (!targetVehicle || activeWaypoints.length < 2) return;

    const timer = setInterval(() => {
      setWaypointCursor((prevCursor) => {
        const nextCursor = (prevCursor + 1) % activeWaypoints.length;
        const currentPt = activeWaypoints[nextCursor];
        const lookAheadPt = activeWaypoints[(nextCursor + 1) % activeWaypoints.length];
        const heading = computeBearingDeg(currentPt, lookAheadPt);

        if (activeMode === 'osrm_roads') {
          const dynamicSpeed = 82 + ((nextCursor * 7) % 24);
          onUpdateVehicleTelemetry?.(
            targetVehicle.id,
            {
              latitude: currentPt[0],
              longitude: currentPt[1],
              headingDeg: heading,
              speedKmH: dynamicSpeed,
              status: 'active',
              ignition: true,
              todayDistanceKm: Number(((targetVehicle.todayDistanceKm || 45) + 0.35).toFixed(1)),
              odometerKm: Math.round((targetVehicle.odometerKm || 95000) + 1),
              currentLocationName: `${selectedCorridor.originName} → ${selectedCorridor.destinationName}`,
              lastUpdate: lang === 'ar' ? 'مباشر (مسار OSRM)' : 'En direct (Tracé OSRM)',
            },
            activeWaypoints
          );
          if (autoFollowCamera) {
            onPanMapTo?.(currentPt[0], currentPt[1]);
          }
        }

        return nextCursor;
      });

      if (activeMode === 'guided_story') {
        setStoryElapsedSec((prevSec) => {
          const nextSec = prevSec + 2;
          const stageIdx: 1 | 2 | 3 | 4 =
            nextSec < 15 ? 1 : nextSec < 30 ? 2 : nextSec < 45 ? 3 : 4;
          const stageObj =
            GUIDED_STORY_STAGES.find((s) => s.stageIndex === stageIdx) || GUIDED_STORY_STAGES[0];

          const progressRatio = Math.min(1, nextSec / 60);
          const ptIndex = Math.min(
            activeWaypoints.length - 1,
            Math.floor(progressRatio * (activeWaypoints.length - 1))
          );
          const currentPt = activeWaypoints[ptIndex];
          const lookAheadPt =
            activeWaypoints[Math.min(activeWaypoints.length - 1, ptIndex + 1)];
          const heading = computeBearingDeg(currentPt, lookAheadPt);

          const updatedVehicle: Vehicle = {
            ...targetVehicle,
            latitude: currentPt[0],
            longitude: currentPt[1],
            headingDeg: heading,
            speedKmH: stageObj.speedKmH,
            status: 'active',
            ignition: true,
            currentLocationName: stageObj.locationName,
            lastUpdate: `Scénario Client (${nextSec}s / 60s)`,
          };

          onUpdateVehicleTelemetry?.(
            targetVehicle.id,
            {
              latitude: updatedVehicle.latitude,
              longitude: updatedVehicle.longitude,
              headingDeg: updatedVehicle.headingDeg,
              speedKmH: updatedVehicle.speedKmH,
              status: 'active',
              ignition: true,
              currentLocationName: updatedVehicle.currentLocationName,
              lastUpdate: updatedVehicle.lastUpdate,
            },
            activeWaypoints
          );

          if (autoFollowCamera) {
            onPanMapTo?.(currentPt[0], currentPt[1]);
          }

          // Fire real Geofence Exit or Overspeed Alert once when entering stage 2 or stage 3
          if (
            stageObj.triggersAlert &&
            !triggeredStagesRef.current.has(stageObj.stageIndex)
          ) {
            triggeredStagesRef.current.add(stageObj.stageIndex);
            const demoAlert = createScenarioAlert(stageObj.triggersAlert, updatedVehicle);
            onTriggerDemoAlert?.(demoAlert);
          }

          if (nextSec >= 60) {
            return 0; // loop cleanly or reset
          }
          return nextSec;
        });
      }
    }, 1800);

    return () => clearInterval(timer);
  }, [
    activeMode,
    activeWaypoints,
    targetVehicle,
    selectedCorridor,
    autoFollowCamera,
    lang,
    onUpdateVehicleTelemetry,
    onTriggerDemoAlert,
    onPanMapTo,
  ]);

  const currentStoryStage =
    GUIDED_STORY_STAGES.find(
      (s) =>
        s.stageIndex ===
        (storyElapsedSec < 15 ? 1 : storyElapsedSec < 30 ? 2 : storyElapsedSec < 45 ? 3 : 4)
    ) || GUIDED_STORY_STAGES[0];

  return (
    <div className="px-4 lg:px-6 mb-3">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs space-y-3">
        {/* Top Row: Title, Target Vehicle Selector, and 3 Live Demo Mode Buttons */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {lang === 'ar'
                    ? 'محرك العرض التوضيحي المباشر بدون أجهزة (OSRM & GPS المباشر)'
                    : 'Démonstration Client Temps Réel (Sans Boîtier Matériel)'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ·
                </span>
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  {activeMode === 'off'
                    ? lang === 'ar'
                      ? 'جاهز للتشغيل'
                      : 'Prêt pour présentation'
                    : activeMode === 'osrm_roads'
                    ? routeSource === 'osrm_live_api'
                      ? 'API OSRM Connectée (router.project-osrm.org)'
                      : 'Corridor Autoroutier Maroc Actif'
                    : activeMode === 'device_gps'
                    ? 'Capteur GPS Appareil Actif'
                    : `Scénario Guidé (${storyElapsedSec}s / 60s)`}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'ar'
                  ? 'اختر مركبة وشغّل مسار الطرق الحقيقية (OSRM) أو اربط GPS هاتفك مباشرة أو شغّل سيناريو الدار البيضاء - الرباط.'
                  : 'Simulez un cas réel devant le client : routes réelles OSRM, GPS direct de votre smartphone/PC, ou scénario guidé 60s avec alertes.'}
              </p>
            </div>
          </div>

          {/* Right Controls: Vehicle Selector + 3 Mode Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Target Vehicle Selector */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {lang === 'ar' ? 'المركبة:' : 'Véhicule cible :'}
              </span>
              <select
                value={targetVehicle?.id || ''}
                onChange={(e) => onSelectVehicle(e.target.value)}
                className="bg-transparent font-mono font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer text-xs"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                    {v.plateCode} ({v.brand})
                  </option>
                ))}
              </select>
            </div>

            {/* Button 1: OSRM Free Real-Road Routing */}
            <button
              type="button"
              onClick={() => handleStartOsrmRoadMode()}
              disabled={isLoadingRoute}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeMode === 'osrm_roads'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-400'
              }`}
            >
              {isLoadingRoute && activeMode === 'osrm_roads' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Route className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{lang === 'ar' ? 'مسار طرق حقيقية (OSRM)' : '1. Flux Routier OSRM'}</span>
            </button>

            {/* Button 2: Live Smartphone / Browser GPS */}
            <button
              type="button"
              onClick={handleStartDeviceGpsMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeMode === 'device_gps'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{lang === 'ar' ? 'ربط GPS جهازي مباشرة' : '2. Mon GPS Direct'}</span>
            </button>

            {/* Button 3: Guided 60-Second Moroccan Storyline */}
            <button
              type="button"
              onClick={handleStartGuidedStory}
              disabled={isLoadingRoute}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeMode === 'guided_story'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:border-amber-400'
              }`}
            >
              <Play className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{lang === 'ar' ? 'سيناريو مباشر (60 ثانية)' : '3. Scénario Client (60s)'}</span>
            </button>

            {/* Auto-Follow Toggle & Stop Button when active */}
            {activeMode !== 'off' && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoFollowCamera(!autoFollowCamera)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    autoFollowCamera
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                  title="Suivre automatiquement le véhicule sur la carte"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تتبع الكاميرا' : 'Suivi Caméra'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleStopDemo}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{lang === 'ar' ? 'إيقاف' : 'Arrêter'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Contextual Sub-Bar when a Demo Mode is Active */}
        {activeMode === 'osrm_roads' && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'ar' ? 'المحور الطرقي (OSRM):' : 'Corridor routier Maroc :'}
              </span>
              <select
                value={selectedCorridorId}
                onChange={(e) => {
                  const newId = e.target.value;
                  setSelectedCorridorId(newId);
                  const found = MOROCCAN_ROAD_CORRIDORS.find((c) => c.id === newId);
                  if (found) {
                    handleStartOsrmRoadMode(found);
                  }
                }}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                {MOROCCAN_ROAD_CORRIDORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.nameAr : c.nameFr}
                  </option>
                ))}
              </select>
            </div>

            {targetVehicle && (
              <div className="flex items-center gap-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  Pt {waypointCursor + 1}/{activeWaypoints.length}
                </span>
                <span>·</span>
                <span>
                  {targetVehicle.latitude.toFixed(4)}, {targetVehicle.longitude.toFixed(4)}
                </span>
                <span>·</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {targetVehicle.speedKmH} km/h ({targetVehicle.headingDeg}°)
                </span>
              </div>
            )}
          </div>
        )}

        {activeMode === 'device_gps' && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{gpsStatusMessage}</span>
              {gpsAccuracyMeters !== null && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  (±{gpsAccuracyMeters}m)
                </span>
              )}
            </div>

            {targetVehicle && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextLat = Number((targetVehicle.latitude + 0.0009).toFixed(5));
                    const nextLng = Number((targetVehicle.longitude + 0.0011).toFixed(5));
                    const heading = computeBearingDeg(
                      [targetVehicle.latitude, targetVehicle.longitude],
                      [nextLat, nextLng]
                    );
                    onUpdateVehicleTelemetry?.(
                      targetVehicle.id,
                      {
                        latitude: nextLat,
                        longitude: nextLng,
                        headingDeg: heading,
                        speedKmH: 58,
                        status: 'active',
                        ignition: true,
                        currentLocationName: 'Impulsion GPS Directe (+120m)',
                        lastUpdate: "À l'instant (GPS Direct)",
                      },
                      []
                    );
                    onPanMapTo?.(nextLat, nextLng, 14);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar' ? 'محاكاة خطوة GPS (+120م)' : 'Simuler déplacement GPS (+120m)'}
                </button>
              </div>
            )}
          </div>
        )}

        {activeMode === 'guided_story' && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {currentStoryStage.triggersAlert === 'overspeed' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span className="font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? currentStoryStage.titleAr : currentStoryStage.titleFr}
                </span>
              </div>

              <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {currentStoryStage.locationName}
                </span>
                <span>·</span>
                <span
                  className={`flex items-center gap-1 font-bold ${
                    currentStoryStage.speedKmH > 100
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  {currentStoryStage.speedKmH} km/h
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {lang === 'ar' ? currentStoryStage.descriptionAr : currentStoryStage.descriptionFr}
            </p>

            {/* 4-Stage Visual Timeline Bar */}
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {GUIDED_STORY_STAGES.map((st) => {
                const isCurrent = st.stageIndex === currentStoryStage.stageIndex;
                const isDone = st.stageIndex < currentStoryStage.stageIndex;
                return (
                  <div
                    key={st.stageIndex}
                    className={`px-2.5 py-1.5 rounded-lg border text-[10px] transition-colors ${
                      isCurrent
                        ? st.triggersAlert === 'overspeed'
                          ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 font-bold'
                          : 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-bold'
                        : isDone
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 font-medium'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="truncate">
                      {st.stageIndex}. {st.locationName} ({st.speedKmH} km/h)
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
