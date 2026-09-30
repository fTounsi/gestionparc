import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  X, 
  Gauge, 
  Clock, 
  MapPin, 
  Fuel, 
  Navigation,
  FastForward,
  Flag
} from 'lucide-react';
import { TripHistory, Vehicle } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';

interface TripReplayPlayerProps {
  trip: TripHistory;
  vehicle: Vehicle;
  onClose: () => void;
  lang: Language;
}

export const TripReplayPlayer: React.FC<TripReplayPlayerProps> = ({
  trip,
  vehicle,
  onClose,
  lang,
}) => {
  const t = translations[lang];
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const movingMarkerRef = useRef<L.Marker | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);

  const totalPoints = trip.points.length;
  const currentPoint = trip.points[currentIndex] || trip.points[0];

  // Initialize Replay Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [trip.points[0].lat, trip.points[0].lng],
        zoom: 13,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      // Draw polyline route
      const latlngs = trip.points.map((p) => [p.lat, p.lng] as [number, number]);
      const routeLine = L.polyline(latlngs, {
        color: '#059669',
        weight: 5,
        opacity: 0.8,
        lineJoin: 'round',
      }).addTo(map);

      // Start Marker
      L.marker(latlngs[0], {
        icon: L.divIcon({
          className: 'custom-vehicle-marker',
          html: '<div class="w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-md flex items-center justify-center text-[8px] font-bold text-white">A</div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      }).addTo(map).bindTooltip(trip.startAddress);

      // End Marker
      L.marker(latlngs[latlngs.length - 1], {
        icon: L.divIcon({
          className: 'custom-vehicle-marker',
          html: '<div class="w-4 h-4 rounded-full bg-rose-500 border-2 border-white shadow-md flex items-center justify-center text-[8px] font-bold text-white">B</div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      }).addTo(map).bindTooltip(trip.endAddress);

      // Moving Vehicle Marker
      const movingIcon = L.divIcon({
        className: 'custom-vehicle-marker',
        html: `
          <div class="relative flex items-center justify-center">
            <div class="w-7 h-7 rounded-full bg-slate-900 border-2 border-emerald-400 text-emerald-400 flex items-center justify-center shadow-2xl">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L4 20l8-4 8 4L12 2z"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      movingMarkerRef.current = L.marker(latlngs[0], { icon: movingIcon }).addTo(map);

      map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
      mapRef.current = map;
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [trip]);

  // Update moving marker position
  useEffect(() => {
    if (!movingMarkerRef.current || !currentPoint) return;
    movingMarkerRef.current.setLatLng([currentPoint.lat, currentPoint.lng]);
    if (mapRef.current && isPlaying) {
      mapRef.current.panTo([currentPoint.lat, currentPoint.lng], { animate: true });
    }
  }, [currentIndex, currentPoint, isPlaying]);

  // Playback timer loop
  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev >= totalPoints - 1) {
            setIsPlaying(false);
            return totalPoints - 1;
          }
          return prev + 1;
        });
      }, 1000 / playbackSpeed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, playbackSpeed, totalPoints]);

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] flex flex-col bg-slate-100 dark:bg-slate-950">
      {/* Top Banner with Close */}
      <div className="absolute top-4 start-4 end-4 z-20 flex items-center justify-between p-3.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold">
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 dark:text-white text-sm">{t.replayTitle}</span>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700">
                {vehicle.plate}
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {trip.date} • {trip.startAddress} → {trip.endAddress}
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-xs font-semibold transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>{t.mapCloseReplay}</span>
        </button>
      </div>

      {/* Map View */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Bottom Replay Control Dock */}
      <div className="absolute bottom-6 start-4 end-4 md:start-1/2 md:-translate-x-1/2 md:w-[720px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-4 z-20 text-slate-800 dark:text-slate-200">
        {/* Scrubber Progress Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            <span>{currentPoint.time}</span>
            <span>
              {lang === 'ar' ? 'نقطة' : 'Point'} {currentIndex + 1} / {totalPoints}
            </span>
            <span>{trip.points[totalPoints - 1].time}</span>
          </div>

          <input
            type="range"
            min={0}
            max={totalPoints - 1}
            value={currentIndex}
            onChange={(e) => {
              setCurrentIndex(Number(e.target.value));
              setIsPlaying(false);
            }}
            className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
        </div>

        {/* Controls and Telemetry Row */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Play/Pause & Speed buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (currentIndex >= totalPoints - 1) setCurrentIndex(0);
                setIsPlaying(!isPlaying);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>{t.replayPause}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t.replayPlay}</span>
                </>
              )}
            </button>

            <button
              onClick={() => {
                setCurrentIndex(0);
                setIsPlaying(false);
              }}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title={lang === 'ar' ? 'إعادة ضبط' : 'Réinitialiser'}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700 text-[11px]">
              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2 py-0.5 rounded-lg font-mono font-medium transition-colors cursor-pointer ${
                    playbackSpeed === spd ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Current Scrubber Point Stats */}
          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <Gauge className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{currentPoint.speed} km/h</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{trip.distanceKm} km</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <Fuel className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>{trip.fuelConsumedLiters} L</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
