import React, { useState, useEffect } from 'react';
import { Mail, ShieldCheck, ArrowRight, X, Building2, KeyRound, UserCheck, AlertCircle, Lock } from 'lucide-react';
import { Language } from '../../i18n/translations';
import { User } from '../../types/fleet';
import { FlotteMaestroLogo } from '../Common/FlotteMaestroLogo';
import { apiClient, AuthProfileHint } from '../../services/apiClient';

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
  const [initialized, setInitialized] = useState<boolean>(true);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);
  const [profiles, setProfiles] = useState<AuthProfileHint[]>(
    users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department,
    }))
  );
  const [selectedUserId, setSelectedUserId] = useState<string>(users[0]?.id || 'user-karim');
  const [email, setEmail] = useState(users[0]?.email || 'k.bennani@flottemaestro.ma');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getAuthStatus()
      .then((status) => {
        if (!active) return;
        setInitialized(status.initialized);
        if (status.profiles?.length) {
          setProfiles(status.profiles);
          setSelectedUserId(status.profiles[0].id);
          setEmail(status.profiles[0].email);
        }
      })
      .catch(() => {
        // Keep safe fallback UI if backend status check fails transiently
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectProfile = (u: AuthProfileHint) => {
    setSelectedUserId(u.id);
    setEmail(u.email);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!initialized) {
      if (password.trim().length < 6) {
        setErrorMsg(
          lang === 'ar'
            ? 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'
            : lang === 'en'
            ? 'Password must be at least 6 characters.'
            : 'Le mot de passe doit contenir au moins 6 caractères.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(
          lang === 'ar'
            ? 'كلمتا المرور غير متطابقتين.'
            : lang === 'en'
            ? 'Passwords do not match.'
            : 'Les mots de passe ne correspondent pas.'
        );
        return;
      }

      setSubmitting(true);
      try {
        const res = await apiClient.bootstrapAdmin(email, password);
        onLogin(res.user);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Setup error');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.login(email, password);
      onLogin(res.user);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'بيانات الدخول غير صحيحة.'
          : 'Identifiants invalides.'
      );
    } finally {
      setSubmitting(false);
    }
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

        {/* Auth Form (First-run Admin Claim OR Standard Sign-In) */}
        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {!checkingStatus && !initialized && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'الإعداد الأولي لحساب المدير العام'
                    : lang === 'en'
                    ? 'First-Run Admin Account Setup'
                    : 'Configuration Initiale du Compte Administrateur'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                {lang === 'ar'
                  ? 'قم بتعيين كلمة المرور الرئيسية لخادم الأسطول لحماية الوصول وتفعيل التتبع الفوري.'
                  : lang === 'en'
                  ? 'Choose the initial administrator password to lock server access and activate live GPS telemetry.'
                  : 'Définissez le mot de passe administrateur initial sur le serveur pour verrouiller l\'accès et activer la télémétrie en direct.'}
              </p>
            </div>
          )}

          {initialized && profiles.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                {lang === 'ar' ? 'اختيار حساب الدخول :' : 'Sélection rapide du profil :'}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {profiles.map((u) => {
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
                readOnly={!initialized}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-10 py-2.5 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              {!initialized
                ? lang === 'ar'
                  ? 'تعيين كلمة المرور الجديدة (6 أحرف+)'
                  : 'Définir le mot de passe Administrateur (6 car.+)'
                : lang === 'ar'
                ? 'كلمة المرور'
                : 'Mot de passe'}
            </label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-10 py-2.5 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          {!initialized && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirmer le mot de passe'}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-10 py-2.5 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || checkingStatus}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {!initialized
                  ? lang === 'ar'
                    ? 'حفظ كلمة المرور والدخول للبوابة'
                    : 'Activer le Compte & Ouvrir le Portail'
                  : lang === 'ar'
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
