import React from 'react';
import { 
  Building2, 
  ShieldCheck, 
  Server, 
  Award, 
  MapPin, 
  Phone, 
  Mail, 
  Globe, 
  FileCheck, 
  CheckCircle2, 
  Clock, 
  Download,
  Printer
} from 'lucide-react';
import { Language } from '../../i18n/translations';

interface OrganizationProfileViewProps {
  lang: Language;
}

export const OrganizationProfileView: React.FC<OrganizationProfileViewProps> = ({
  lang,
}) => {
  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-5xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <Building2 className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Profil Entreprise & Conformité Télématique' 
                : lang === 'ar' 
                ? 'بيانات المؤسسة والترخيص القانوني CNDP' 
                : 'Enterprise Profile & Regulatory Compliance'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Identifiants légaux, conformité CNDP marocaine (Loi 09-08) et hébergement souverain des données GPS.'
              : lang === 'ar'
              ? 'المعرفات القانونية والجبائية، والمطابقة مع متطلبات اللجنة الوطنية CNDP وتوطين البيانات بالمغرب.'
              : 'Legal identifiers, Moroccan CNDP data sovereignty, and active subscription SLA.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>{lang === 'fr' ? 'CNDP CONFORME' : 'مطابق لـ CNDP'}</span>
          </span>
        </div>
      </div>

      {/* Main Enterprise Info Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm dark:shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800 gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-emerald-950/20">
              F
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Flotte Entreprise SARL-AU
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Zone Industrielle Bouskoura, Casablanca - Maroc</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end text-xs font-mono">
            <span className="text-slate-500 dark:text-slate-400">Licence Plateforme :</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">FLOTTEMAESTRO Enterprise Tier</span>
          </div>
        </div>

        {/* Legal Identifiers Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-mono">Identifiant Commun (ICE)</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-1 block">001928492000034</span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">Actif & Vérifié</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-mono">Registre du Commerce</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-1 block">RC Casablanca 489201</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">Tribunal de Commerce</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-mono">Identifiant Fiscal (IF)</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-1 block">39401928</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">DGI Casablanca</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-mono">Numéro de Patente</span>
            <span className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-1 block">34910294</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">Transport & Logistique</span>
          </div>
        </div>

        {/* Server & Data Sovereignty Details */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
            <Server className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Hébergement Souverain des Données Télématiques</span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Conformément à la législation marocaine régissant la géolocalisation des salariés et des flottes professionnelles (Loi n° 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel) :
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">Datacenter Marocain</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Casablanca Data Center Tier III (Maroc Telecom / inwi IX)</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">Récépissé CNDP</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Dossier N° D-W-492/2026 visé par la Commission</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">Chiffrement TLS 1.3</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Protocoles Traccar Netty sécurisés et stockage chiffré AES-256</span>
              </div>
            </div>
          </div>
        </div>

        {/* Subscription & SLA Card */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-500/30 dark:border-emerald-800/40 gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>Contrat de Maintenance & Support Télématique 24/7</span>
            </span>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Capacité souscrite : <strong className="text-slate-900 dark:text-white font-mono">19 / 50</strong> véhicules actifs • Disponibilité garantie 99.9% SLA
            </p>
          </div>

          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 sm:text-end">
            <div>Renouvellement : <span className="text-slate-900 dark:text-white font-bold">14/10/2027</span></div>
            <div className="text-emerald-700 dark:text-emerald-400 font-medium text-[11px]">Support Dédié : +212 5 22 89 00 00</div>
          </div>
        </div>
      </div>
    </div>
  );
};
