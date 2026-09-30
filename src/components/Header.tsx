import React from 'react';
import { 
  Building2, 
  Smartphone, 
  Sliders, 
  Terminal, 
  Lock, 
  Radio, 
  BookOpen, 
  Bell, 
  Moon, 
  Sun, 
  ChevronDown, 
  Check, 
  Menu, 
  ShieldCheck, 
  PanelLeftClose, 
  PanelLeftOpen,
  Sparkles,
  BellRing
} from 'lucide-react';
import { User, TopNavMode } from '../types/fleet';
import { Language, translations } from '../i18n/translations';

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
  onOpenDemoScenarios?: () => void;
  notificationPermission?: NotificationPermission;
  onRequestNotificationPermission?: () => void;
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
  onOpenDemoScenarios,
  notificationPermission,
  onRequestNotificationPermission,
}) => {
  const t = translations[lang];
  const [userDropdownOpen, setUserDropdownOpen] = React.useState(false);

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-colors">
      {/* Top Main Row */}
      <div className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
        {/* Left Section: Collapse + Logo + Brand + Organization Pill */}
        <div className="flex items-center gap-3 lg:gap-4 shrink-0">
          {/* Sidebar Collapse Toggle Icon */}
          <button
            onClick={onToggleSidebar}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
            title={lang === 'fr' ? 'Afficher/Masquer le menu' : 'إظهار/إخفاء القائمة'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          {/* Logo Badge & Brand Name */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-950 flex items-center justify-center shadow-sm relative group cursor-pointer border border-slate-800">
              <svg className="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7z" />
                <circle cx="12" cy="9" r="2.5" fill="currentColor" />
              </svg>
              <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse ring-2 ring-white dark:ring-slate-900" />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center tracking-tight leading-none text-base">
                <span className="font-extrabold text-slate-950 dark:text-white italic">FLOTTE</span>
                <span className="font-black italic text-slate-500 dark:text-slate-400 tracking-wider">MAESTRO</span>
              </div>
              <span className="text-[9px] font-mono tracking-widest text-slate-400 uppercase font-semibold mt-0.5">
                {t.brandSubtitle}
              </span>
            </div>
          </div>

          {/* Organization Pill: Flotte Entreprise (Casablanca) */}
          <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-xs">
            <Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span className="font-medium text-slate-700 dark:text-slate-200">{t.companyName}</span>
            <span className="text-slate-400 text-[11px]">({t.location})</span>

            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase tracking-wide">
              <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              {t.assigned}
            </span>

            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase tracking-wide">
              {t.proFleet}
            </span>
          </div>
        </div>

        {/* Right Section: Top-Level App Switcher Pills */}
        <div className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-inner">
          {/* Web Admin & Fleet Portal */}
          <button
            onClick={() => onSelectTopNav('portal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              topNavMode === 'portal'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>{t.webAdminFleetPortal}</span>
          </button>

          {/* Mobile App */}
          <button
            onClick={() => onSelectTopNav('mobile')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              topNavMode === 'mobile'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.mobileApp}</span>
          </button>

          {/* Simulator */}
          <button
            onClick={() => onSelectTopNav('simulator')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              topNavMode === 'simulator'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span className="hidden sm:inline">{t.simulator}</span>
          </button>

          {/* REST API & Gateway */}
          <button
            onClick={() => onSelectTopNav('api')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              topNavMode === 'api'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span className="hidden md:inline">{t.restApiGateway}</span>
          </button>
        </div>
      </div>

      {/* Sub-Header Row: Action Badges, Language, Profile */}
      <div className="h-12 px-4 lg:px-6 flex items-center justify-between text-xs bg-slate-50/70 dark:bg-slate-950/70 border-t border-slate-100 dark:border-slate-800 transition-colors">
        {/* Left Sub-Row Actions */}
        <div className="flex items-center gap-2.5 overflow-x-auto">
          {/* Preview Login Screen */}
          <button
            onClick={() => onSelectTopNav('login_preview')}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors shadow-2xs shrink-0 cursor-pointer"
          >
            <Lock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
            <span>{t.previewLoginScreen}</span>
          </button>

          {/* GPS Stream Active */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>{t.gpsStreamActive}</span>
          </div>

          {/* Mode Démo Client / Scénarios Live */}
          {onOpenDemoScenarios && (
            <button
              onClick={onOpenDemoScenarios}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/15 to-emerald-500/15 hover:from-amber-500/25 hover:to-emerald-500/25 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-all shadow-2xs hover:scale-[1.02] shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
              <span>{lang === 'ar' ? 'عرض حي للعميل (Scénarios)' : 'Scénarios Démo Client'}</span>
            </button>
          )}

          {/* Documentation & User Guide */}
          <button
            onClick={() => onSelectTopNav('api')}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors shadow-2xs shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3 h-3 text-slate-500 dark:text-slate-400" />
            <span>{t.documentationUserGuide}</span>
          </button>
        </div>

        {/* Right Sub-Row: Notifications + Theme + Language + Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Browser Notification Button / Status */}
          {onRequestNotificationPermission && (
            <button
              onClick={notificationPermission !== 'granted' ? onRequestNotificationPermission : undefined}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                notificationPermission === 'granted'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-2xs cursor-pointer animate-pulse'
              }`}
              title={
                notificationPermission === 'granted'
                  ? (lang === 'fr' ? 'Notifications bureau actives : alertes en arrière-plan activées' : 'إشعارات المتصفح مفعلة')
                  : (lang === 'fr' ? 'Cliquer pour autoriser les notifications bureau' : 'انقر لتفعيل إشعارات المتصفح')
              }
            >
              <BellRing className={`w-3.5 h-3.5 ${notificationPermission === 'granted' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} />
              <span className="hidden md:inline">
                {notificationPermission === 'granted'
                  ? (lang === 'fr' ? 'Alertes Web : On' : 'الإشعارات: مفعلة')
                  : (lang === 'fr' ? 'Activer Alertes Web' : 'تفعيل إشعارات المتصفح')}
              </span>
              {notificationPermission === 'granted' && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              )}
            </button>
          )}

          {/* Alerts Bell */}
          <button
            onClick={onOpenAlerts}
            className="relative p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title={lang === 'fr' ? 'Alertes & Événements' : 'التنبيهات والأحداث'}
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white font-bold text-[9px] flex items-center justify-center shadow-xs">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {/* Dark Mode toggle icon */}
          <button
            onClick={onToggleDarkMode}
            className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title={lang === 'fr' ? 'Basculer le mode sombre' : 'تفعيل الوضع الداكن'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          {/* Language Switcher: FR | عربي */}
          <div className="flex items-center bg-white dark:bg-slate-800 rounded-full p-0.5 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shadow-2xs">
            <button
              onClick={() => onSelectLang('fr')}
              className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                lang === 'fr' ? 'bg-slate-900 dark:bg-emerald-600 text-white font-bold' : 'hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Français"
            >
              FR
            </button>
            <button
              onClick={() => onSelectLang('ar')}
              className={`px-3 py-0.5 rounded-full transition-colors cursor-pointer ${
                lang === 'ar' ? 'bg-slate-900 dark:bg-emerald-600 text-white font-bold' : 'hover:text-slate-900 dark:hover:text-white'
              }`}
              title="العربية"
            >
              عربي
            </button>
          </div>

          {/* User Profile Pill */}
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2 p-1 pe-2 rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 transition-colors cursor-pointer"
            >
              <div className="w-6 h-6 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-[10px] overflow-hidden">
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                ) : (
                  currentUser.name.slice(0, 2).toUpperCase()
                )}
              </div>
              <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs hidden sm:inline">
                {currentUser.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {userDropdownOpen && (
              <div className="absolute end-0 mt-1 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2 z-50 text-xs">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-bold text-slate-900 dark:text-white">{currentUser.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{currentUser.department}</div>
                </div>

                <div className="p-1 space-y-1">
                  <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase">
                    {t.switchUserRole}
                  </div>
                  {allUsers.map((u) => {
                    const roleLabel = u.role === 'admin' ? t.roleAdmin : u.role === 'manager' ? t.roleManager : t.roleViewer;
                    return (
                      <button
                        key={u.id}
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
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">{roleLabel}</span>
                        </div>
                        {u.id === currentUser.id && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
