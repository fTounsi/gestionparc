import React, { useState } from 'react';
import { 
  Sparkles, 
  Play, 
  ShieldAlert, 
  Fuel, 
  Share2, 
  Wrench, 
  X, 
  CheckCircle2, 
  MapPin, 
  Radio, 
  Car, 
  Lock,
  ArrowRight,
  UserCheck
} from 'lucide-react';
import { Language } from '../../i18n/translations';
import { ActiveSidebarTab } from '../../types/fleet';

interface ClientDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onRunScenario: (scenarioId: string) => void;
  onOpenSimulator?: () => void;
}

export const ClientDemoModal: React.FC<ClientDemoModalProps> = ({
  isOpen,
  onClose,
  lang,
  onRunScenario,
  onOpenSimulator,
}) => {
  if (!isOpen) return null;

  const scenarios = [
    {
      id: 'theft_killswitch',
      titleFr: 'Scénario 1 : Vol de Véhicule & Coupure Moteur à Distance',
      titleAr: 'سيناريو 1: رصد سرقة المركبة والتوقيف الفوري للمحرك',
      descFr: 'Active une alerte critique sur le camion Volvo FH16 (12345-A-1), centre la carte GPS et enclenche le coupe-circuit anti-démarrage en direct.',
      descAr: 'توجيه الكاميرا إلى شاحنة فولفو وإطلاق إنذار أمني ثم تفعيل قاطع تشغيل المحرك عن بعد.',
      icon: Lock,
      color: 'text-rose-400 bg-rose-500/10 border-rose-500/30 hover:border-rose-500',
      badgeFr: 'Sécurité & Anti-Vol',
      badgeAr: 'أمن وحماية'
    },
    {
      id: 'fuel_siphoning',
      titleFr: 'Scénario 2 : Détection Instantanée de Siphonnage de Carburant',
      titleAr: 'سيناريو 2: رصد سحب غير مصرح للوقود (سرقة بالخزان)',
      descFr: 'Simule une chute brutale de 55 Litres de gasoil à 02:45 du matin alors que le véhicule est à l\'arrêt. Ouvre le centre d\'intelligence carburant.',
      descAr: 'محاكاة انخفاض مفاجئ بـ 55 لتر ليلاً أثناء توقف الشاحنة وتوثيق حالة السرقة فورياً.',
      icon: Fuel,
      color: 'text-purple-400 bg-purple-500/10 border-purple-500/30 hover:border-purple-500',
      badgeFr: 'Audit Carburant',
      badgeAr: 'تدقيق المحروقات'
    },
    {
      id: 'geofence_breach',
      titleFr: 'Scénario 3 : Violation de Zone Portuaire Géofencée',
      titleAr: 'سيناريو 3: خرق النطاق الجغرافي لميناء الدار البيضاء',
      descFr: 'Déclenche une infraction de sortie non autorisée hors du Port de Casablanca avec dépassement de la vitesse autorisée à 74 km/h.',
      descAr: 'تسجيل خروج غير مرخص به خارج الميناء التجاري مع تجاوز السرعة المسموحة.',
      icon: Radio,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500',
      badgeFr: 'Géofencing',
      badgeAr: 'المناطق الافتراضية'
    },
    {
      id: 'live_eta_preview',
      titleFr: 'Scénario 4 : Partage de Suivi Client Live ETA (Mobile)',
      titleAr: 'سيناريو 4: تجربة تتبع الشحنة على الهاتف الذكي للمستلم',
      descFr: 'Génère un lien tokenisé et ouvre instantanément la vue smartphone que le client destinataire recevra par WhatsApp / SMS.',
      descAr: 'عرض شاشة الهاتف الذكي المباشرة التي يراها المستلم لمعرفة الوقت المتبقي لوصول الشحنة.',
      icon: Share2,
      color: 'text-blue-400 bg-blue-500/10 border-blue-500/30 hover:border-blue-500',
      badgeFr: 'Expérience Client',
      badgeAr: 'خدمة العملاء'
    },
    {
      id: 'obd_dtc_scan',
      titleFr: 'Scénario 5 : Diagnostic Télématique OBD-II & Alerte AdBlue',
      titleAr: 'سيناريو 5: فحص الأعطال الذاتي عبر شبكة CAN-Bus',
      descFr: 'Bascule vers la maintenance prédictive, exécute le scan des 19 calculateurs et met en évidence le code défaut P204F SCR/AdBlue.',
      descAr: 'تشغيل الفحص الشامل لحافلات وشاحنات الأسطول ورصد رمز الخلل بنظام معالجة العادم.',
      icon: Wrench,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/30 hover:border-amber-500',
      badgeFr: 'Maintenance OBD-II',
      badgeAr: 'صيانة استباقية'
    },
    {
      id: 'driver_management_demo',
      titleFr: 'Scénario 6 : Gestion des Chauffeurs, RSE & Éco-Conduite',
      titleAr: 'سيناريو 6: إدارة السائقين، مراقبة ساعات العمل وتصنيف السلامة',
      descFr: 'Affiche la feuille de service des chauffeurs, les heures de volant (plafond 9h), la gestion des affectations de véhicules et le palmarès sécurité.',
      descAr: 'عرض سجل أداء السائقين، ساعات القيادة القانونية، تخصيص الشاحنات ولوحة شرف القيادة الاقتصادية.',
      icon: UserCheck,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500',
      badgeFr: 'Chauffeurs & RSE',
      badgeAr: 'إدارة السائقين'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/85 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-amber-500 to-emerald-500 text-white shadow-lg shadow-emerald-950/40">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Mode Démonstration Client : Scénarios Live en 1 Clic' : 'وضع العرض التقديمي للعميل: سيناريوهات حية بنقرة واحدة'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'fr' ? 'Sélectionnez un cas d\'usage réel à déclencher immédiatement devant le client :' : 'اختر حالة استخدام لتشغيلها مباشرة أمام العميل :'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          {scenarios.map((sc) => {
            const Icon = sc.icon;
            return (
              <div
                key={sc.id}
                onClick={() => {
                  onRunScenario(sc.id);
                  onClose();
                }}
                className={`p-4 rounded-2xl border transition-all cursor-pointer bg-slate-50/80 dark:bg-slate-950/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 group ${sc.color}`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 shadow-2xs">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors">
                        {lang === 'ar' ? sc.titleAr : sc.titleFr}
                      </h4>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                        {lang === 'ar' ? sc.badgeAr : sc.badgeFr}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {lang === 'ar' ? sc.descAr : sc.descFr}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center justify-end">
                  <span className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 group-hover:bg-emerald-600 text-slate-800 dark:text-white group-hover:text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow">
                    <Play className="w-3 h-3 fill-current" />
                    <span>{lang === 'fr' ? 'Déclencher' : 'تشغيل'}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Switch to Full Interactive Simulator */}
        {onOpenSimulator && (
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-500 animate-pulse" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {lang === 'ar' ? 'هل تريد تخصيص الحزم وتعديل السرعة والعداد يدوياً؟' : 'Banc d\'essais avancé : injecter des vitesses, carburant et odomètre personnalisés ?'}
              </span>
            </div>
            <button
              onClick={() => {
                onClose();
                onOpenSimulator();
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-xs cursor-pointer transition-colors"
            >
              {lang === 'ar' ? 'فتح المحاكي الشامل' : 'Banc d\'Essais Complet'}
            </button>
          </div>
        )}

        {/* Presenter Tip on Background Notifications */}
        <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 flex items-center gap-2.5 text-xs text-indigo-900 dark:text-indigo-200">
          <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
          <span>
            {lang === 'ar'
              ? '💡 نصيحة للعرض: عند تشغيل سيناريوهات الطوارئ (سرقة أو سحب وقود)، إذا كان المتصفح مصغراً أو في الخلفية، سيتم إرسال إشعار فوري لسطح المكتب مع نغمة التنبيه الصوتية.'
              : '💡 Astuce Présentation Client : Lors des alertes de Vol ou Siphonnage, si l\'onglet est minimisé ou en arrière-plan, une notification système OS native surgit avec avertisseur sonore.'}
          </span>
        </div>
      </div>
    </div>
  );
};
