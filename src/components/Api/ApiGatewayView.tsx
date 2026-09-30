import React, { useState } from 'react';
import { Terminal, Copy, Check, ExternalLink, ShieldCheck, Database, Radio, Server } from 'lucide-react';
import { Language } from '../../i18n/translations';

interface ApiGatewayViewProps {
  lang?: Language;
}

export const ApiGatewayView: React.FC<ApiGatewayViewProps> = ({ lang = 'fr' }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const endpoints = [
    {
      method: 'GET',
      path: '/api/devices',
      desc: lang === 'ar' 
        ? 'استرجاع قائمة كافة أجهزة التتبع والمركبات المقترنة بالمؤسسة.' 
        : 'Lister tous les boîtiers GPS et associations véhicules de l\'organisation.',
      curl: 'curl -X GET "https://api.flottemaestro.ma/api/devices" -H "Authorization: Bearer $FM_TOKEN"',
    },
    {
      method: 'GET',
      path: '/api/positions?deviceId={id}',
      desc: lang === 'ar'
        ? 'الحصول على أحدث إحداثيات GPS وبيانات المجسات اللحظية للمركبة.'
        : 'Récupérer le dernier vecteur télématique GPS et attributs capteurs en temps réel.',
      curl: 'curl -X GET "https://api.flottemaestro.ma/api/positions?deviceId=veh-1" -H "Authorization: Bearer $FM_TOKEN"',
    },
    {
      method: 'POST',
      path: '/api/commands/send',
      desc: lang === 'ar'
        ? 'إرسال أمر قطع المحرك عن بعد أو إعادة توصيل التشغيل إلى جهاز التتبع.'
        : 'Envoyer une commande coupe-circuit à distance (coupure moteur / rétablissement contact).',
      curl: `curl -X POST "https://api.flottemaestro.ma/api/commands/send" \\
  -H "Authorization: Bearer $FM_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"deviceId": "veh-1", "type": "engineStop", "attributes": {}}'`,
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
