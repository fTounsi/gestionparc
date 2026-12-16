import React, { useState } from 'react';
import { 
  Layers, 
  Server, 
  Database, 
  Smartphone, 
  Monitor, 
  ShieldCheck, 
  Radio, 
  Cpu, 
  Lock, 
  FileCode, 
  CheckCircle2, 
  Globe2,
  HardDrive,
  Workflow,
  Sparkles,
  ArrowRight,
  GitBranch,
  BookOpen,
  FileText
} from 'lucide-react';
import { translations, Language } from '../../i18n/translations';

interface ArchitectureViewerProps {
  lang: Language;
}

export const ArchitectureViewer: React.FC<ArchitectureViewerProps> = ({ lang }) => {
  const t = translations[lang];
  const [activeSection, setActiveSection] = useState<'overview' | 'protocol' | 'database' | 'security' | 'cndp' | 'manual' | 'runbook'>('overview');

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-800 dark:text-slate-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Layers className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>{t.archTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.archSubtitle}
          </p>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto shadow-sm">
          <button
            onClick={() => setActiveSection('overview')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'overview' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'ar' ? 'نظرة عامة على النظام' : "Vue d'Ensemble"}
          </button>
          <button
            onClick={() => setActiveSection('protocol')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'protocol' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'ar' ? 'خادم تتبع GPS (Traccar)' : 'Serveur GPS (Traccar Pattern)'}
          </button>
          <button
            onClick={() => setActiveSection('database')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'database' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'ar' ? 'قواعد بيانات PostGIS' : 'PostgreSQL & PostGIS'}
          </button>
          <button
            onClick={() => setActiveSection('security')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'security' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'ar' ? 'الأمان والصلاحيات RBAC' : 'Sécurité & Rôles RBAC'}
          </button>
          <button
            onClick={() => setActiveSection('cndp')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeSection === 'cndp' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'ar' ? 'مطابقة CNDP و DGSSI' : 'Conformité CNDP & DGSSI'}
          </button>
          <button
            onClick={() => setActiveSection('manual')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'manual' ? 'bg-emerald-600 text-white font-bold' : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-white bg-emerald-50 dark:bg-emerald-950/40'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'دليل الاستخدام (User Manual)' : 'Manuel d\'Utilisation'}</span>
          </button>
          <button
            onClick={() => setActiveSection('runbook')}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'runbook' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'كراس التشغيل (Runbook SOP)' : 'Runbook d\'Exploitation'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Overview & Interactive Flowchart */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* Architecture Visual Diagram */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Workflow className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                  {lang === 'ar' ? 'تدفق البيانات التخاطرية والفصل المعماري' : 'Flux Télématique et Découplage Architectural'}
                </h3>
              </div>
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 font-semibold">
                {lang === 'ar' ? 'نموذج Traccar متعدد الطبقات' : 'Pattern Traccar Multi-Couches'}
              </span>
            </div>

            {/* Interactive Component Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
              {/* Layer 1: Hardware Trackers */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-2">
                    <Cpu className="w-5 h-5" />
                    <span className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                      {lang === 'ar' ? 'أجهزة التتبع GPS' : 'Traceurs GPS'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'ar' 
                      ? 'أجهزة مدمجة بمركبات الدولة (Teltonika, Concox, Queclink).' 
                      : 'Boîtiers embarqués dans les véhicules étatiques (Teltonika, Concox, Queclink).'}
                  </p>
                  <div className="mt-3 space-y-1 text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <div>• GSM/GPRS/4G LTE</div>
                    <div>• {lang === 'ar' ? 'حزم TCP / UDP' : 'Trames TCP / UDP'}</div>
                    <div>• {lang === 'ar' ? 'التواتر: 10ث - 30ث' : 'Cadence: 10s - 30s'}</div>
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center justify-between">
                  <span>{lang === 'ar' ? 'إرسال مستمر' : 'Emission continue'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Layer 2: Protocol Collector Server */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 mb-2">
                    <Radio className="w-5 h-5" />
                    <span className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                      {lang === 'ar' ? 'خادم تجميع GPS' : 'Serveur Collecte GPS'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'ar'
                      ? 'خدمة غير متزامنة عالية الأداء (Go/Netty) مخصصة لمقابس الشبكة.'
                      : 'Démon asynchrone haute performance (Go/Netty) dédié à l\'écoute des sockets réseau.'}
                  </p>
                  <div className="mt-3 space-y-1 text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <div>• {lang === 'ar' ? 'فك تشفير Codec8/GT06' : 'Décodage Codec8/GT06'}</div>
                    <div>• {lang === 'ar' ? 'توحيد صيغ JSON' : 'Normalisation JSON'}</div>
                    <div>• Redis Streams / Kafka</div>
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[10px] text-blue-600 dark:text-blue-400 font-semibold flex items-center justify-between">
                  <span>{lang === 'ar' ? 'امتصاص الضغط العالي' : 'Absorption de charge'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Layer 3: Central API & DB */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 mb-2">
                    <Database className="w-5 h-5" />
                    <span className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                      {lang === 'ar' ? 'الواجهة البرمجية و PostgreSQL' : 'API & PostgreSQL'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'ar'
                      ? 'المنطق المركزي، محرك التنبيهات اللحظية والتخزين العلائقي.'
                      : 'Backend métier (NestJS), moteur d\'alertes en temps réel et persistance relationnelle.'}
                  </p>
                  <div className="mt-3 space-y-1 text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <div>• PostgreSQL 16 + PostGIS</div>
                    <div>• TimescaleDB (GPS points)</div>
                    <div>• WebSocket Server</div>
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[10px] text-amber-600 dark:text-amber-400 font-semibold flex items-center justify-between">
                  <span>{lang === 'ar' ? 'تدقيق الصلاحيات' : 'Validation des droits'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Layer 4: Client Apps */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 mb-2">
                    <Monitor className="w-5 h-5" />
                    <span className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                      {lang === 'ar' ? 'تطبيقات الويب والجوال' : 'Web & Mobile'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'ar'
                      ? 'واجهات ثنائية اللغة (عربي/فرنسي) مع تكييف دقيق لـ 3 أدوار مستخدمين.'
                      : 'Interfaces bilingues (FR/AR) avec adaptation stricte aux 3 profils d\'utilisateurs.'}
                  </p>
                  <div className="mt-3 space-y-1 text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                    <div>• {lang === 'ar' ? 'بوابة الإدارة الويب' : 'Web Back-Office (Admin)'}</div>
                    <div>• {lang === 'ar' ? 'تطبيق الجوال (Android/iOS)' : 'Mobile App (Android/iOS)'}</div>
                    <div>• Push FCM / WebPush</div>
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/60 text-[10px] text-purple-600 dark:text-purple-400 font-semibold flex items-center justify-between">
                  <span>{lang === 'ar' ? 'صلاحيات مخصصة' : 'Accès selon profil'}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Key Architectural Benefits */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-xs uppercase">
                <ShieldCheck className="w-4 h-4" />
                <span>{lang === 'ar' ? 'الاستقلالية والمرونة' : 'Indépendance et Résilience'}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'خادم جمع بيانات GPS معزول تماماً عن خادم الويب. أي ضغط استعلامات أو صيانة برمجية لا توقف أبداً تسجيل مواقع المركبات.'
                  : 'Le serveur de collecte GPS est totalement isolé du serveur web. Une surcharge de requêtes web ou une maintenance applicative n\'interrompt jamais l\'enregistrement des positions des véhicules.'}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-xs uppercase">
                <HardDrive className="w-4 h-4" />
                <span>{lang === 'ar' ? 'قابلية التوسع مع PostgreSQL' : 'Scalabilité PostgreSQL'}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'تقسيم يومي للجداول عبر TimescaleDB: يدعم معالجة ملايين نقاط GPS شهرياً دون أي بطء في إنشاء التقارير.'
                  : 'Partitionnement journalier par table hypertable (TimescaleDB) : supporte jusqu\'à plusieurs millions de points GPS par mois sans dégradation des temps de réponse lors de la génération des rapports.'}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl space-y-2 shadow-sm">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs uppercase">
                <Globe2 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'ثنائية اللغة ودعم RTL أصيل' : 'Bilinguisme & RTL Natif'}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'بنية دولية i18n مفصولة مع دعم كامل لاتجاه اليمين لليسار (RTL) للعربية، والفرنسية الافتراضية للإدارات المغربية.'
                  : 'Architecture i18n découplée avec support complet du RTL pour l\'Arabe (police Cairo, inversion des axes de grille) et du Français par défaut pour les administrations marocaines.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: GPS Protocol Gateway */}
      {activeSection === 'protocol' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Radio className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {lang === 'ar' ? 'خادم تجميع بيانات GPS (مستوحى من نمط Traccar)' : 'Serveur de Collecte GPS (Inspiré de Traccar)'}
            </h3>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'وفقاً لمتطلبات دفتر التحملات (المادة 8)، يدير خادم الجمع الاتصالات المباشرة لأجهزة التتبع بكفاءة عالية:'
              : 'Pour répondre aux contraintes du PRD (Section 8), le serveur de collecte gère les connexions directes des traceurs sans impacter les performances de l\'application métier :'}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="font-bold text-emerald-600 dark:text-emerald-400">
                {lang === 'ar' ? '1. إدارة متعددة البروتوكولات' : '1. Gestion Multi-Protocoles'}
              </h4>
              <p className="text-slate-600 dark:text-slate-300">
                {lang === 'ar' ? 'يتواصل كل طراز جهاز على منفذ شبكي مخصص مع فاك شفرة محدد:' : 'Chaque boîtier communique sur un port réseau distinct avec son propre décodeur :'}
              </p>
              <ul className="list-disc list-inside space-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                <li>Port 5027 : Teltonika (Codec 8, 8 Extended, 16)</li>
                <li>Port 5023 : Concox GT06 (ASCII / Binary)</li>
                <li>Port 5001 : Queclink GV300 (@Track UDP)</li>
                <li>Port 5013 : Ruptela Protocol</li>
              </ul>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="font-bold text-emerald-600 dark:text-emerald-400">
                {lang === 'ar' ? '2. التوحيد المعياري وقائمة الانتظار' : '2. Normalisation et File d\'Attente'}
              </h4>
              <p className="text-slate-600 dark:text-slate-300">
                {lang === 'ar' ? 'فور استلام الحزمة الثنائية، ينفذ الخادم الخطوات التالية:' : 'Dès réception de la trame binaire, le serveur effectue :'}
              </p>
              <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>{lang === 'ar' ? 'التحقق من صحة الفحص الدوري CRC16 أو XOR.' : 'Vérification du checksum CRC16 ou XOR.'}</li>
                <li>{lang === 'ar' ? 'استخراج: IMEI، التوقيت الموحد UTC، الإحداثيات، الارتفاع، السرعة، الاتجاه، الأقمار، حالة المحرك (ACC)، وجهد البطارية.' : 'Extraction : IMEI, Horodatage UTC, Latitude, Longitude, Altitude, Vitesse, Cap, Satellites, État Contact (ACC/Ignition), Voltage batterie.'}</li>
                <li>{lang === 'ar' ? 'نشر البيانات في تدفقات Redis Streams نحو الواجهة الخلفية في أقل من 15 مللي ثانية.' : 'Publication dans Redis Streams vers le backend central en moins de 15 millisecondes.'}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Database & PostGIS */}
      {activeSection === 'database' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {lang === 'ar' ? 'نموذج بيانات PostgreSQL والامتداد المكاني PostGIS' : 'Modèle de Données PostgreSQL & Extension Spatiale PostGIS'}
            </h3>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'ar'
              ? 'يضمن النموذج العلائقي السلامة المرجعية لتوزيع المركبات الإدارية مع أداء استثنائي للفهرسة الجغرافية:'
              : 'Le modèle de données relationnel assure l\'intégrité référentielle des affectations administratives tout en offrant des performances maximales pour l\'indexation cartographique :'}
          </p>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto" dir="ltr">
            <pre>{`-- Tables Principales :
1. users (id, name, email, password_hash, role ['admin', 'manager', 'viewer'], department, created_at)
2. vehicles (id, plate, brand, model, type, department, status, tracker_id FK, assigned_manager_id FK)
3. trackers (id, imei UNIQUE, model, protocol, sim_number, sim_operator, status, battery_pct, last_ping)
4. vehicle_viewer_assignments (vehicle_id FK, viewer_id FK, assigned_by FK, assigned_at)
5. geofence_zones (id, name, type, geom GEOMETRY(Polygon, 4326), department_id)
6. gps_positions (id, vehicle_id FK, tracker_imei, recorded_at, geom GEOMETRY(Point, 4326), speed, heading, ignition, fuel_level)
   --> Partitionnée par INTERVAL '1 day' via TimescaleDB Hypertable
7. alert_logs (id, type, severity, vehicle_id FK, message, recorded_at, acknowledged_by FK)`}</pre>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs space-y-2">
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {lang === 'ar' ? 'الحساب المكاني اللحظي للنطاقات (Geofencing) :' : 'Calcul Géofencing Temps Réel :'}
            </span>
            <p className="text-slate-600 dark:text-slate-300">
              {lang === 'ar'
                ? 'مع كل نقطة واردة، يتم تنفيذ الدالة المكانية ST_Contains(zone.geom, point.geom) على المضلعات المفهرسة بتقنية R-Tree في أقل من 2 مللي ثانية، مما يطلق الإنذار الفوري عند الخروج من النطاق.'
                : 'Lors de chaque position reçue, la fonction spatiale ST_Contains(zone.geom, point.geom) est exécutée sur les polygones indexés en R-Tree (GIST) en moins de 2ms, déclenchant l\'alerte immédiate en cas de sortie de périmètre administratif.'}
            </p>
          </div>
        </div>
      )}

      {/* Section 4: Security & RBAC */}
      {activeSection === 'security' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {lang === 'ar' ? 'التسلسل الهرمي للتفويض ونظام الصلاحيات RBAC (المادة 3)' : 'Hiérarchie de Délégation et Sécurité RBAC (Section 3 PRD)'}
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-[11px] font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-2.5 text-start">{lang === 'ar' ? 'الخاصية / الصلاحية' : 'Fonctionnalité'}</th>
                  <th className="px-4 py-2.5 text-center">{lang === 'ar' ? 'المدير العام' : 'Admin'}</th>
                  <th className="px-4 py-2.5 text-center">{lang === 'ar' ? 'مسير الأسطول' : 'Gestionnaire de Flotte'}</th>
                  <th className="px-4 py-2.5 text-center">{lang === 'ar' ? 'المشاهد' : 'Observateur'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <td className="px-4 py-2.5 font-medium">{lang === 'ar' ? 'إدارة حسابات المستخدمين' : 'Gestion des comptes utilisateurs'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'كاملة' : 'Complet'}</td>
                  <td className="px-4 py-2.5 text-center text-slate-400 dark:text-slate-500">❌</td>
                  <td className="px-4 py-2.5 text-center text-slate-400 dark:text-slate-500">❌</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">{lang === 'ar' ? 'إدارة حظيرة المركبات (CRUD)' : 'Gestion du parc véhicules (CRUD)'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'كل الحظيرة' : 'Tout le parc'}</td>
                  <td className="px-4 py-2.5 text-center text-amber-600 dark:text-amber-400 font-semibold">⚠️ {lang === 'ar' ? 'المركبات التابعة' : 'Véhicules affectés'}</td>
                  <td className="px-4 py-2.5 text-center text-slate-400 dark:text-slate-500">❌</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">{lang === 'ar' ? 'إدارة أجهزة التتبع والربط' : 'Gestion des boîtiers GPS & Association'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ Binding / Unbinding</td>
                  <td className="px-4 py-2.5 text-center text-slate-400 dark:text-slate-500">❌</td>
                  <td className="px-4 py-2.5 text-center text-slate-400 dark:text-slate-500">❌</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">{lang === 'ar' ? 'التفويض للمشاهدين' : 'Délégation aux Observateurs'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'مباشر' : 'Directe'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'تفويض فرعي' : 'Sous-délégation'}</td>
                  <td className="px-4 py-2.5 text-center text-slate-400 dark:text-slate-500">❌</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">{lang === 'ar' ? 'التتبع الخرائطي اللحظي' : 'Suivi cartographique temps réel'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? '100% من الأسطول' : '100% des véhicules'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'النطاق المخصص' : 'Périmètre affecté'}</td>
                  <td className="px-4 py-2.5 text-center text-blue-600 dark:text-blue-400 font-semibold">👁️ {lang === 'ar' ? 'اطلاع فقط' : 'Consultation seule'}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium">{lang === 'ar' ? 'تصدير التقارير وسجلات التدقيق' : 'Export Rapports et Logs d\'Audit'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'شامل' : 'Global'}</td>
                  <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400 font-bold">✅ {lang === 'ar' ? 'مقيد' : 'Restreint'}</td>
                  <td className="px-4 py-2.5 text-center text-blue-600 dark:text-blue-400 font-semibold">👁️ {lang === 'ar' ? 'اطلاع' : 'Consultation'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Section 5: CNDP & DGSSI Compliance */}
      {activeSection === 'cndp' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-2xl space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {lang === 'ar' ? 'المطابقة التنظيمية المغربية (CNDP و DGSSI)' : 'Conformité Réglementaire Marocaine (CNDP & DGSSI)'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="font-bold text-emerald-600 dark:text-emerald-400">
                {lang === 'ar' ? '1. احترام القانون رقم 09-08 (CNDP)' : '1. Respect de la Loi n° 09-08 (CNDP)'}
              </h4>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'يخضع التتبع الجغرافي للموظفين العموميين ومركبات المصلحة لرقابة اللجنة الوطنية لمراقبة حماية المعطيات ذات الطابع الشخصي (CNDP):'
                  : 'La géolocalisation des agents publics et des véhicules de service est soumise au contrôle de la Commission Nationale de contrôle de la protection des Données à caractère Personnel (CNDP) :'}
              </p>
              <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>{lang === 'ar' ? 'التصريح المسبق بالمعالجة لدى CNDP.' : 'Déclaration préalable du traitement auprès de la CNDP.'}</li>
                <li>{lang === 'ar' ? 'التعطيل التلقائي للتتبع خارج أوقات المهام أو حجب المواقع صيانةً للخصوصية.' : 'Désactivation automatique du suivi en dehors des missions ou floutage des positions pour le respect de la vie privée.'}</li>
                <li>{lang === 'ar' ? 'الحذف التلقائي للمسارات المفصلة بعد 6 أشهر، مع الاحتفاظ بملخصات الكيلومترات فقط.' : 'Purge automatique des traces détaillées après 6 mois, avec conservation uniquement des synthèses kilométriques consolidées.'}</li>
              </ul>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <h4 className="font-bold text-emerald-600 dark:text-emerald-400">
                {lang === 'ar' ? '2. توجيهات DGSSI للأمن السيبراني' : '2. Directives de la DGSSI (Cybersécurité)'}
              </h4>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'المطابقة مع توصيات المديرية العامة لأمن نظم المعلومات المغربية:'
                  : 'Conformité aux recommandations de la Direction Générale de la Sécurité des Systèmes d\'Information :'}
              </p>
              <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
                <li>{lang === 'ar' ? 'الاستضافة الإلزامية داخل التراب الوطني (مركز بيانات وطني سيادي معتمد).' : 'Hébergement obligatoire sur le territoire marocain (Data Center national souverain certifié).'}</li>
                <li>{lang === 'ar' ? 'التشفير الشامل من طرف إلى طرف (TLS 1.3، شبكة VPN APN خاصة لشرائح SIM).' : 'Chiffrement de bout-en-bout (TLS 1.3, VPN APN privé pour les cartes SIM des traceurs GPS).'}</li>
                <li>{lang === 'ar' ? 'تسجيل غير قابل للتعديل لكافة عمليات الدخول ومحاولات الولوج مع أختام زمنية.' : 'Journalisation inaltérable des accès (audit logs) horodatée avec rétention réglementaire.'}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Section 6: User Manual (USER_MANUAL.md) */}
      {activeSection === 'manual' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'دليل الاستخدام والتشغيل الميداني (USER_MANUAL.md)' : 'Manuel d\'Utilisation & Guide Opérationnel FlotteMaestro'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'دليل شامل لكافة وحدات إدارة الأسطول والمناطق الجغرافية والصيانة' : 'Documentation complète couvrant l\'ensemble des 12 modules opérationnels'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                v2.4 PRO FLEET
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Module 1 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px]">1</span>
                  <span>{lang === 'ar' ? 'التتبع الحي ومراقبة الجدار التلأماتي' : 'Poste de Contrôle & Suivi GPS en Temps Réel'}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'عرض وتصنيف المركبات حسب الحالة (متحركة 🟢، متوقفة مع تشغيل المحرك 🟡، متوقفة 🔴). خيارات شاشة التحكم الكاملة (Control Room Fullscreen) وتجميع العلامات (Clustering).'
                    : 'Supervision globale de la flotte avec états instantanés (Actif 🟢, Ralenti 🟡, Arrêté 🔴). Mode plein écran Mur d\'Images avec affichage tête haute télématique (HUD).'}
                </p>
              </div>

              {/* Module 2 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px]">2</span>
                  <span>{lang === 'ar' ? 'المناطق الجغرافية الافتراضية (Géofencing)' : 'Périmètres Virtuels & Géofencing Intuitif'}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'رسم مباشر على الخريطة بنمط الدائرة (نصف القطر 300م - 15كم) أو المضلع الحر مع إمكانية إلغاء وحذف النقاط أو إلغاء الرسم بالكامل (زر تراجع وزر مسح). تخصيص مركبات وقواعد حظر أو إلزام.'
                    : 'Tracé interactif direct sur carte (Cercle ou Polygone libre). Commandes d\'annulation et suppression des sommets en cours (Touche Retour / Échap), affectation multi-véhicules et règles de confinement vs exclusion.'}
                </p>
              </div>

              {/* Module 3 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px]">3</span>
                  <span>{lang === 'ar' ? 'الصيانة الاستباقية وتنبيهات العداد (Odomètre)' : 'Maintenance Prédictive & Rappels Odomètre'}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'جدولة دورية حسب عداد الكيلومترات (مثل تغيير زيت المحرك كل 10,000 كم) مع تنبيه استباقي قبل 1,000 كم وخاصية التجديد التلقائي (Auto-renew) وتوثيق فواتير الورشة.'
                    : 'Paramétrage d\'échéances kilométriques récurrentes (vidange 10 000 km, filtres 20 000 km, plaquettes). Alerte d\'approche (< 1 000 km), renouvellement automatique et journal d\'atelier.'}
                </p>
              </div>

              {/* Module 4 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px]">4</span>
                  <span>{lang === 'ar' ? 'السائقين والسلامة الطرقية RSE والقيادة الاقتصادية' : 'Chauffeurs, RSE & Éco-Conduite'}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'مراقبة سقف السياقة المتواصلة (حد أقصى 4h30 قبل استراحة إجبارية بـ 45 دقيقة)، وسقف 9 ساعات يومياً، واحتساب تصنيف القيادة الاقتصادية وتخصيص السائقين.'
                    : 'Surveillance des heures de conduite continue (limite 4h30 avant pause obligatoire de 45 min) et du plafond journalier (9h). Calcul d\'éco-score basé sur les accélérations et freinages brusques.'}
                </p>
              </div>

              {/* Module 5 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px]">5</span>
                  <span>{lang === 'ar' ? 'مراقبة الوقود ورصد السحب غير المصرح به' : 'Intelligence Carburant & Alarme Siphonnage'}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'رصد فوري لأي انخفاض مفاجئ في مستوى الخزان (أكثر من 15 لتر أثناء التوقف) وإطلاق إنذار سرقة مباشر مع إحداثيات الموقع وتاريخه.'
                    : 'Mesure continue via sondes capacitives/ultrasons. Alerte immédiate en cas de chute anormale (> 15L en arrêt) avec localisation GPS précise du lieu de l\'incident.'}
                </p>
              </div>

              {/* Module 6 */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px]">6</span>
                  <span>{lang === 'ar' ? 'تطبيق الهاتف وبنك اختبارات السيناريوهات' : 'App Mobile & Banc d\'Essais Télématiques'}</span>
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'تطبيق هاتف للميدان مع 5 تبويبات وتفعيل قاطع المحرك عن بعد. بالإضافة إلى محاكي السيناريوهات التلأماتية بـ 7 سيناريوهات جاهزة بنقرة واحدة.'
                    : 'Application mobile native à 5 onglets avec coupe-circuit anti-démarrage télécommandé. Banc d\'essais avec 7 scénarios d\'alarmes d\'un clic et injecteur manuel de trames.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 7: Operational Runbook & SOPs (FLEET_RUNBOOK.md) */}
      {activeSection === 'runbook' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'كراس إجراءات التشغيل القياسية (FLEET_RUNBOOK.md)' : 'Runbook d\'Exploitation & Procédures d\'Urgence (SOP)'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'مخطط تصعيد الحوادث وإجراءات قاطع المحرك وسحب الوقود وخروج النطاق' : 'Matrice d\'escalade et protocoles d\'intervention pour la salle de contrôle'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300">
                SOP OPERATIONAL
              </span>
            </div>

            {/* Incident Matrix */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left rtl:text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px] font-mono">
                    <th className="py-2.5 px-3">Priorité</th>
                    <th className="py-2.5 px-3">Type d'Alarme</th>
                    <th className="py-2.5 px-3">Condition Déclenchante</th>
                    <th className="py-2.5 px-3">Délai Max</th>
                    <th className="py-2.5 px-3">Action Standard</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">P0 CRITIQUE</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">Vol / Démarrage Forcé</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">Mouvement non autorisé / Coupure 24V</td>
                    <td className="py-2.5 px-3 text-rose-600 font-bold">&lt; 3 min</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">Télé-coupure moteur immédiate + Appel Forces de l'Ordre</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">P0 CRITIQUE</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">Sortie de Géofence</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">Franchissement limite extérieure assignée</td>
                    <td className="py-2.5 px-3 text-rose-600 font-bold">&lt; 5 min</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">Appel direct chauffeur + Télémétrie haute fréquence (5s)</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">P0 CRITIQUE</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">Siphonnage Carburant</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">Chute &gt; 15L en stationnement (ACC OFF)</td>
                    <td className="py-2.5 px-3 text-rose-600 font-bold">&lt; 5 min</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">Localisation précise + Rapport PDF avec horodatage sonde</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">P1 ALERTE</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">Seuil Odomètre Imminent</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">Distance restante &le; 1 000 km avant vidange</td>
                    <td className="py-2.5 px-3 text-amber-600 font-bold">&lt; 24 h</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">Réservation créneau atelier + Bon de commande filtres/huile</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">P1 ALERTE</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">Dépassement RSE Fatigue</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">&gt; 4h30 de conduite continue sans pause</td>
                    <td className="py-2.5 px-3 text-amber-600 font-bold">&lt; 15 min</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">Ordre d'arrêt sur aire de repos la plus proche (pause 45 min)</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* SOP Details Box */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
              <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                {lang === 'ar' ? 'بروتوكول تسليم المهام بين فرق المداومة (Relève de Quart) :' : 'Protocole de Relève de Quart (06h00 / 14h00 / 22h00) :'}
              </h4>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-disc list-inside">
                <li>Acquittement formel de toutes les alertes critiques résolues dans le centre d'alertes.</li>
                <li>Inventaire des véhicules avec coupe-circuit moteur actif.</li>
                <li>Contrôle de la disponibilité du port Traccar 5027 et de la latence moyenne de transmission (&lt; 2s).</li>
                <li>Archivage automatique de la main courante d'exploitation.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
