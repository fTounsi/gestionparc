import React, { useState } from 'react';
import { Mail, ShieldCheck, ArrowRight, X, Building2, KeyRound, UserCheck } from 'lucide-react';
import { Language } from '../../i18n/translations';
import { User } from '../../types/fleet';
import { FlotteMaestroLogo } from '../Common/FlotteMaestroLogo';

interface LoginPreviewModalProps {
  onClose?: () => void;
  onLogin: (selectedUser?: User) => void;
  lang?: Language;
  users?: User[];
  isFullScreen?: boolean;
}

export const LoginPreviewModal: React.FC<LoginPreviewModalProps> = ({
  onClose,
  onLogin,
  lang = 'fr',
  users = [],
  isFullScreen = false,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string>(users[0]?.id || 'user-karim');
  const [email, setEmail] = useState(users[0]?.email || 'k.bennani@flottemaestro.ma');
  const [password, setPassword] = useState('••••••••••••');

  const handleSelectProfile = (u: User) => {
    setSelectedUserId(u.id);
    setEmail(u.email);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedUser =
      users.find((u) => u.id === selectedUserId || u.email.toLowerCase() === email.toLowerCase()) ||
      users[0];
    onLogin(matchedUser);
  };

  return (
    <div
      className={`${
        isFullScreen
          ? 'min-h-screen w-full bg-slate-100 dark:bg-slate-950'
          : 'fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50'
      } flex items-center justify-center p-4`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-xl overflow-hidden relative text-slate-800 dark:text-slate-200">
        {!isFullScreen && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 end-4 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Brand Banner */}
        <div className="p-8 pb-6 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-col items-center text-center">
          <FlotteMaestroLogo size={52} className="rounded-2xl shadow-md mb-3" />

          <div className="flex items-center tracking-tight text-xl">
            <span className="font-extrabold text-slate-950 dark:text-white italic">FLOTTE</span>
            <span className="font-black italic text-emerald-600 dark:text-emerald-400 tracking-wider">
              MAESTRO
            </span>
          </div>
          <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-bold mt-1">
            {lang === 'ar'
              ? 'منصة تدبير الأساطيل والتتبع الجغرافي المباشر'
              : 'PLATEFORME DE GESTION DE FLOTTE & TÉLÉMÉTRIE GPS'}
          </span>

          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
            <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {lang === 'ar'
                ? 'إدارة أسطول المركبات — الدار البيضاء، المغرب'
                : 'Flotte Entreprise SARL — Casablanca, Maroc'}
            </span>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {users.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                {lang === 'ar' ? 'اختيار حساب الدخول :' : 'Sélection rapide du profil :'}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {users.map((u) => {
                  const isChosen = u.id === selectedUserId;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectProfile(u)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                        isChosen
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{u.name}</span>
                      </div>
                      <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                        {u.role === 'admin'
                          ? 'Administrateur'
                          : u.role === 'manager'
                          ? 'Gestionnaire'
                          : 'Superviseur'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {lang === 'ar' ? 'الحساب المؤسسي / البريد الإلكتروني' : 'Compte Professionnel / Email'}
            </label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-10 py-2.5 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {lang === 'ar' ? 'كلمة المرور' : 'Mot de passe'}
            </label>
            <div className="relative">
              <input
                type="password"
                required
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
              <span>
                {lang === 'ar'
                  ? 'تسجيل الدخول إلى بوابة الأسطول'
                  : 'Se Connecter au Portail FlotteMaestro'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 pt-1">
            {lang === 'ar'
              ? 'مؤمن عبر بروتوكول TLS 1.3 • معتمد ومطابق لمعايير CNDP المغربية'
              : 'Sécurisé via TLS 1.3 • Conforme aux normes CNDP (Loi 09-08 Maroc)'}
          </p>
        </form>
      </div>
    </div>
  );
};
