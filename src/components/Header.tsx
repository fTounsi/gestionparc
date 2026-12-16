import React from 'react';
import {
  Building2,
  Smartphone,
  Bell,
  Moon,
  Sun,
  ChevronDown,
  Check,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  BellRing,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import { User, TopNavMode } from '../types/fleet';
import { Language, translations } from '../i18n/translations';
import { FlotteMaestroLogo } from './Common/FlotteMaestroLogo';

interface HeaderProps {
  topNavMode: TopNavMode;
  onSelectTopNav: (mode: TopNavMode) => void;
  lang: Language;
  onSelectLang: (lang: Language) => void;
  currentUser: User;
  allUsers: User[];
  onSelectUser: (user: User) => void;
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  unreadAlertsCount: number;
  onOpenAlerts: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  notificationPermission?: NotificationPermission;
  onRequestNotificationPermission?: () => void;
  onResetData?: () => void;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  topNavMode,
  onSelectTopNav,
  lang,
  onSelectLang,
  currentUser,
  allUsers,
  onSelectUser,
  isSidebarCollapsed,
  onToggleSidebar,
  unreadAlertsCount,
  onOpenAlerts,
  darkMode,
  onToggleDarkMode,
  notificationPermission,
  onRequestNotificationPermission,
  onResetData,
  onLogout,
}) => {
  const t = translations[lang];
  const [userDropdownOpen, setUserDropdownOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-30 shadow-2xs transition-colors">
      <div className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4">
        {/* Left Zone: Sidebar Toggle + Brand Lockup + Enterprise Context */}
        <div className="flex items-center gap-3 lg:gap-4 shrink-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            title={lang === 'ar' ? 'إظهار/إخفاء القائمة' : 'Afficher/Masquer le menu'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          {/* Brand Identity */}
          <div
            onClick={() => onSelectTopNav('portal')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <FlotteMaestroLogo size={36} className="shadow-xs rounded-xl" />
            <div className="flex flex-col">
              <div className="flex items-center tracking-tight leading-none text-base whitespace-nowrap">
                <span className="font-extrabold text-slate-950 dark:text-white italic">FLOTTE</span>
                <span className="font-black italic text-emerald-600 dark:text-emerald-400 tracking-wider">
                  MAESTRO
                </span>
              </div>
              <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase font-semibold mt-0.5 whitespace-nowrap">
                {t.brandSubtitle}
              </span>
            </div>
          </div>

          {/* Enterprise Context Text (Unboxed Metadata) */}
          <div className="hidden xl:flex items-center gap-2 ps-3 border-s border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">{t.companyName}</span>
            <span aria-hidden="true">·</span>
            <span>{t.location}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>CNDP 09-08</span>
            </span>
          </div>
        </div>

        {/* Center Zone: Clean Workspace Switcher (Portail Web Flotte | Application Mobile) */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/90 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700">
          <button
            type="button"
            onClick={() => onSelectTopNav('portal')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              topNavMode === 'portal'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.webAdminFleetPortal}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTopNav('mobile')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              topNavMode === 'mobile'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.mobileApp}</span>
          </button>
        </div>

        {/* Right Zone: Notifications, Theme, Language & Active Session Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Web Notification Permission Action (only if not yet granted) */}
          {onRequestNotificationPermission && notificationPermission !== 'granted' && (
            <button
              type="button"
              onClick={onRequestNotificationPermission}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 transition-colors cursor-pointer whitespace-nowrap"
              title={
                lang === 'ar'
                  ? 'انقر لتفعيل إشعارات المتصفح'
                  : 'Cliquer pour autoriser les notifications bureau'
              }
            >
              <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{lang === 'ar' ? 'تفعيل الإشعارات' : 'Activer Alertes'}</span>
            </button>
          )}

          {/* Alerts Drawer Trigger */}
          <button
            type="button"
            onClick={onOpenAlerts}
            className="relative p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70 transition-colors cursor-pointer"
            title={lang === 'ar' ? 'التنبيهات والأحداث' : 'Alertes & Événements'}
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white font-mono font-bold text-[9px] flex items-center justify-center shadow-xs">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {/* Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70 transition-colors cursor-pointer"
            title={lang === 'ar' ? 'تفعيل الوضع الداكن' : 'Basculer le thème Clair / Sombre'}
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>

          {/* Language Switcher: FR | عربي | EN */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onSelectLang('fr')}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                lang === 'fr'
                  ? 'bg-white dark:bg-emerald-600 text-slate-900 dark:text-white font-bold shadow-2xs'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => onSelectLang('ar')}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                lang === 'ar'
                  ? 'bg-white dark:bg-emerald-600 text-slate-900 dark:text-white font-bold shadow-2xs'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              عربي
            </button>
            <button
              type="button"
              onClick={() => onSelectLang('en')}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-white dark:bg-emerald-600 text-slate-900 dark:text-white font-bold shadow-2xs'
                  : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {/* Authenticated User Session Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2 py-1 px-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 transition-colors cursor-pointer"
            >
              <div className="w-6 h-6 rounded-lg bg-emerald-700 text-white font-bold flex items-center justify-center text-[10px] overflow-hidden shrink-0">
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:flex flex-col items-start leading-tight">
                <span className="font-bold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium whitespace-nowrap">
                  {currentUser.role === 'admin'
                    ? t.roleAdmin
                    : currentUser.role === 'manager'
                    ? t.roleManager
                    : t.roleViewer}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {userDropdownOpen && (
              <div className="absolute end-0 mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2 z-50 text-xs">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-bold text-slate-900 dark:text-white">{currentUser.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {currentUser.email} · {currentUser.department}
                  </div>
                </div>

                {/* Role / Account Switcher */}
                <div className="p-1 space-y-1 border-b border-slate-100 dark:border-slate-800">
                  <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase">
                    {t.switchUserRole}
                  </div>
                  {allUsers.map((u) => {
                    const roleLabel =
                      u.role === 'admin'
                        ? t.roleAdmin
                        : u.role === 'manager'
                        ? t.roleManager
                        : t.roleViewer;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          onSelectUser(u);
                          setUserDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-xl text-start transition-colors cursor-pointer ${
                          u.id === currentUser.id
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span>{u.name}</span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                            {roleLabel}
                          </span>
                        </div>
                        {u.id === currentUser.id && (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Data Reset & Logout Actions */}
                <div className="p-1 pt-1.5 space-y-1">
                  {onResetData && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onResetData();
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {lang === 'ar'
                          ? 'إعادة ضبط البيانات الافتراضية'
                          : lang === 'en'
                          ? 'Reset Fleet Data to Defaults'
                          : 'Réinitialiser les données par défaut'}
                      </span>
                    </button>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'ar'
                          ? 'تسجيل الخروج'
                          : lang === 'en'
                          ? 'Sign Out'
                          : 'Se déconnecter'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
