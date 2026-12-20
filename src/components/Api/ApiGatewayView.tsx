import React, { useState, useEffect } from 'react';
import { Terminal, Copy, Check, Database, Radio, Layers } from 'lucide-react';
import { Language } from '../../i18n/translations';
import { apiClient, FleetHealthResponse } from '../../services/apiClient';

interface ApiGatewayViewProps {
  lang?: Language;
}

export const ApiGatewayView: React.FC<ApiGatewayViewProps> = ({ lang = 'fr' }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [health, setHealth] = useState<FleetHealthResponse | null>(null);

  useEffect(() => {
    apiClient.getHealth().then(setHealth).catch(() => {});
  }, []);

  const endpoints = [
    {
      method: 'GET',
      path: '/api/fleet/state',
      desc: lang === 'ar' 
        ? 'استرجاع كافة المركبات والراصدات والسائقين والتنبيهات من الخادم المركزي.' 
        : 'Récupérer l\'état consolidé de la flotte, chauffeurs et alertes filtré par rôle RBAC.',
      curl: 'curl -X GET "/api/fleet/state" -H "Authorization: Bearer $FM_TOKEN"',
    },
    {
      method: 'POST',
      path: '/api/ingest/traccar',
      desc: lang === 'ar'
        ? 'استقبال إشارات GPS المباشرة المحولة من خادم Traccar Core وتقييم السياج الجغرافي.'
        : 'Point d\'ingestion Webhook JSON depuis Traccar Core (forward.type=json) vers Redis/PostGIS.',
      curl: 'curl -X POST "/api/ingest/traccar" -H "X-Traccar-Secret: $TRACCAR_INGEST_SECRET" -H "Content-Type: application/json" -d \'{"device":{"uniqueId":"358492081234561"},"position":{"latitude":33.68,"longitude":-7.38,"speed":38}}\'',
    },
    {
      method: 'POST',
      path: '/api/vehicles/{id}/immobilizer',
      desc: lang === 'ar'
        ? 'إرسال أمر قطع المحرك عن بعد عبر واجهة Traccar وتسجيله في سجل التدقيق.'
        : 'Exécuter une commande coupe-circuit à distance via Traccar (/api/commands/send) avec audit CNDP.',
      curl: 'curl -X POST "/api/vehicles/veh-1/immobilizer" -H "Authorization: Bearer $FM_TOKEN" -H "Content-Type: application/json" -d \'{"active": true}\'',
    },
  ];

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-5xl mx-auto text-slate-800 dark:text-slate-200">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold">
            <Terminal className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {lang === 'ar' ? 'واجهة البرمجة REST وبوابة التتبع العتادية' : 'API REST & Passerelle Matérielle Télématique'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar' 
                ? 'نقاط نهاية API متوافقة مع معيار Traccar ومنافذ السوكت للبروتوكولات' 
                : 'Points d\'accès API REST/WebSocket compatibles Traccar et ports de sockets'}
            </p>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-mono font-bold">
          Spécification OpenAPI 3.1
        </span>
      </div>

      {/* Live Backend & Traccar Gateway Diagnostics */}
      {health && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'محرك التخزين الخلفي' : 'Moteur de Persistance Backend'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {health.storageMode === 'postgres' ? 'PostgreSQL 16 + PostGIS' : 'PostgreSQL non connecté (mémoire de prévisualisation)'}
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono font-bold">
              ACTIF
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Radio className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'بوابة Traccar Core' : 'Passerelle Traccar Core'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {!health.traccar.configured
                    ? 'TRACCAR_URL non configuré (prêt pour Docker Compose)'
                    : health.traccar.reachable
                    ? `Connecté (${health.traccar.deviceCount ?? 0} boîtiers)`
                    : `Hors ligne (${health.traccar.error || 'Vérifier le service'})`}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold ${
                health.traccar.reachable
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {health.traccar.reachable ? 'ONLINE' : 'STANDBY'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Layers className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'طوابير BullMQ و Redis' : 'Files BullMQ & Pub/Sub'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {health.queue?.mode === 'bullmq' && health.queue.redisConnected
                    ? `Redis actif • En attente: ${health.queue.waiting?.telemetryIngest ?? 0}`
                    : 'Mode direct en mémoire (prêt pour Redis/BullMQ)'}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold ${
                health.queue?.redisConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {health.queue?.redisConnected ? 'QUEUE' : 'INLINE'}
            </span>
          </div>
        </div>
      )}

      {/* Protocol Listeners Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
            <span>Teltonika Codec 8/16</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-mono">Port 5027</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'خادم TCP/UDP ثنائي لباليزات FMC130 و FMB920.' : 'Serveur binaire TCP/UDP pour balises FMC130 et FMB920.'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
            <span>Concox GT06 / WeTrack</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-mono">Port 5023</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'مستقبل إطارات ASCII / ثنائي لسلسلة GT06N.' : 'Écouteur de trames ASCII / binaire pour séries GT06N.'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
            <span>Queclink @Track</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-mono">Port 5001</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'مستقبل بيانات التتبع UDP لباليزات GV300.' : 'Récepteur télémétrique UDP pour balises GV300.'}
          </p>
        </div>
      </div>

      {/* REST API Endpoints */}
      <div className="space-y-4">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white">
          {lang === 'ar' ? 'نقاط النهاية REST لعمليات الأسطول' : 'Points de Terminaison REST Opérations Flotte'}
        </h3>

        {endpoints.map((ep, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                  ep.method === 'GET' ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                }`}>
                  {ep.method}
                </span>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{ep.path}</span>
              </div>
              <button
                onClick={() => handleCopy(ep.curl, i)}
                className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                {copiedIndex === i ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedIndex === i 
                    ? (lang === 'ar' ? 'تم النسخ' : 'Copié') 
                    : (lang === 'ar' ? 'نسخ أمر cURL' : 'Copier cURL')}
                </span>
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">{ep.desc}</p>

            <div className="bg-slate-950 p-3 rounded-xl font-mono text-[11px] text-emerald-400 overflow-x-auto border border-slate-800" dir="ltr">
              {ep.curl}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
