import React, { useState } from 'react';
import { Lock, Mail, ShieldCheck, ArrowRight, X, Building2, KeyRound } from 'lucide-react';
import { Language } from '../../i18n/translations';

interface LoginPreviewModalProps {
  onClose: () => void;
  onLogin: () => void;
  lang?: Language;
}

export const LoginPreviewModal: React.FC<LoginPreviewModalProps> = ({ onClose, onLogin, lang = 'fr' }) => {
  const [email, setEmail] = useState('k.bennani@flottemaestro.ma');
  const [password, setPassword] = useState('••••••••••••');

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 relative text-slate-800 dark:text-slate-200">
        <button
          onClick={onClose}
          className="absolute top-4 end-4 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand Banner */}
        <div className="p-8 pb-6 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-950 flex items-center justify-center shadow-md mb-3 border border-slate-800">
            <svg className="w-7 h-7 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7z" />
              <circle cx="12" cy="9" r="2.5" fill="currentColor" />
            </svg>
          </div>

          <div className="flex items-center tracking-tight text-xl">
            <span className="font-extrabold text-slate-950 dark:text-white italic">FLOTTE</span>
            <span className="font-black italic text-slate-500 dark:text-slate-400 tracking-wider">MAESTRO</span>
          </div>
          <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-bold mt-1">
            {lang === 'ar' ? 'هندسة التزامن والتتبع المباشر' : 'L’ARCHITECTURE DE LA SYNCHRONISATION'}
          </span>

          <div className="mt-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold">
            <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'إدارة أسطول المركبات (الدار البيضاء)' : 'Direction de la Flotte (Casablanca)'}</span>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={(e) => { e.preventDefault(); onLogin(); }} className="p-8 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {lang === 'ar' ? 'الحساب المؤسسي / البريد الإلكتروني' : 'Compte Professionnel / Email'}
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-10 py-2.5 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {lang === 'ar' ? 'كلمة المرور ومفتاح الأمان (2FA)' : 'Mot de passe & Jeton de sécurité (2FA)'}
            </label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-10 py-2.5 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تسجيل الدخول إلى مركز القيادة' : 'Se Connecter au Centre de Commande'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 pt-2">
            {lang === 'ar' 
              ? 'مؤمن عبر بروتوكول TLS 1.3 • معتمد ومطابق لمعايير CNDP و DGSSI المغربية' 
              : 'Sécurisé via TLS 1.3 • Conforme aux normes CNDP & DGSSI (Maroc)'}
          </p>
        </form>
      </div>
    </div>
  );
};
