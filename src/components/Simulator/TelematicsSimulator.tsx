import React, { useState } from 'react';
import { Sliders, Play, Pause, Send, Radio, Terminal, RefreshCw, CheckCircle2, AlertTriangle, Zap } from 'lucide-react';
import { Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface TelematicsSimulatorProps {
  vehicles: Vehicle[];
  onInjectPacket: (vehicleId: string, speedDelta: number, fuelDelta: number) => void;
  lang: Language;
}

export const TelematicsSimulator: React.FC<TelematicsSimulatorProps> = ({
  vehicles,
  onInjectPacket,
  lang,
}) => {
  const [selectedVehId, setSelectedVehId] = useState(vehicles[0]?.id || '');
  const [targetSpeed, setTargetSpeed] = useState(85);
  const [fuelPct, setFuelPct] = useState(70);
  const [logs, setLogs] = useState<string[]>([
    '[Traccar Netty] TCP Channel active on port 5027 (Teltonika protocol)',
    '[Parser] CRC16 Validated for IMEI 864201048921045',
    '[Packet] Codec8 Extended received: Lat 33.6820, Lng -7.3820, Speed 74km/h, Sat: 15',
  ]);

  const targetVehicle = vehicles.find((v) => v.id === selectedVehId) || vehicles[0];

  const handleSendPacket = () => {
    onInjectPacket(selectedVehId, targetSpeed - targetVehicle.speedKmH, fuelPct - targetVehicle.fuelLevelPct);
    const newLog = `[INJECT] Device ${targetVehicle.plateCode} (IMEI ${targetVehicle.trackerId || '864201048921045'}) -> Speed: ${targetSpeed} km/h | Fuel: ${fuelPct}% | ACC: ON`;
    setLogs((prev) => [newLog, ...prev.slice(0, 15)]);
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-5xl mx-auto text-slate-800 dark:text-slate-200">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold">
            <Sliders className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {lang === 'ar' ? 'محاكي البروتوكولات وحقن حزم التتبع' : 'Simulateur de Protocole Télématique & Injecteur de Trames'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' 
                ? 'حقن حزم NMEA و Codec8 الاصطناعية مباشرة في مسار بث GPS الحي' 
                : 'Injecter des trames synthétiques NMEA / Codec8 dans le flux GPS actif en temps réel'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
          <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
            {lang === 'ar' ? 'بوابة TCP: متصلة' : 'Passerelle TCP : Connectée'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Packet Configuration Box */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'المركبة المستهدفة ومعايير التتبع' : 'Véhicule Cible & Paramètres Télématiques'}</span>
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {lang === 'ar' ? 'اختر مركبة من الأسطول' : 'Sélectionner un véhicule du parc'}
            </label>
            <select
              value={selectedVehId}
              onChange={(e) => setSelectedVehId(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plateCode} — {v.brand} {v.model} ({v.speedKmH} km/h)
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              <span>{lang === 'ar' ? 'السرعة المحاكاة (كم/س)' : 'Vitesse simulée (km/h)'}</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">{targetSpeed} km/h</span>
            </div>
            <input
              type="range"
              min={0}
              max={130}
              value={targetSpeed}
              onChange={(e) => setTargetSpeed(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              <span>{lang === 'ar' ? 'نسبة الوقود بالخزان' : 'Niveau de carburant (%)'}</span>
              <span className="font-mono text-amber-700 dark:text-amber-400 font-bold">{fuelPct}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={fuelPct}
              onChange={(e) => setFuelPct(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-600"
            />
          </div>

          <button
            onClick={handleSendPacket}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إرسال حزمة التخاطر الثنائية' : 'Transmettre la Trame Binaire Télématique'}</span>
          </button>
        </div>

        {/* Real-time Gateway Output Log */}
        <div className="bg-slate-950 border border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between text-slate-200">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <span className="text-xs font-mono font-bold text-slate-400 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span>{lang === 'ar' ? 'حركة المقبس المباشرة (/var/log/traccar.log)' : 'Trafic Socket Direct (/var/log/traccar.log)'}</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-400">Port 5027</span>
            </div>

            <div className="space-y-1.5 font-mono text-[11px] text-slate-300 max-h-64 overflow-y-auto">
              {logs.map((log, i) => (
                <div key={i} className="leading-relaxed opacity-90 border-b border-slate-900 pb-1">
                  {log}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[10px] font-mono text-slate-500">
            <span>Buffer: 4096 B</span>
            <span>{lang === 'ar' ? 'زمن الاستجابة: 12ms' : 'Latence : 12ms'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
