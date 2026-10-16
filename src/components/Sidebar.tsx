import React from 'react';
import { 
  LayoutDashboard,
  Navigation, 
  Calendar, 
  Cpu, 
  Shield, 
  Bell, 
  FileText, 
  Fuel, 
  Share2, 
  Wrench, 
  Building2, 
  Users, 
  UserCheck,
  BookOpen,
  PanelLeftClose
} from 'lucide-react';
import { ActiveSidebarTab } from '../types/fleet';
import { Language, translations } from '../i18n/translations';
import { FlotteMaestroLogo } from './Common/FlotteMaestroLogo';

interface SidebarProps {
  activeTab: ActiveSidebarTab;
  onTabChange: (tab: ActiveSidebarTab) => void;
  lang: Language;
  unreadAlertsCount: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  lang,
  unreadAlertsCount,
  isCollapsed,
  onToggleCollapse,
}) => {
  const t = translations[lang];

  const getButtonClass = (tab: ActiveSidebarTab) => {
    const isActive = activeTab === tab;
    return `w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
      isActive
        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 font-semibold shadow-2xs'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
    }`;
  };

  return (
    <aside
      className={`bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-all duration-200 select-none shrink-0 ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Top Section */}
      <div className="p-3 space-y-4 overflow-y-auto">
        {/* Mini Brand Banner */}
        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/80">
          <div className="flex items-center gap-2 overflow-hidden">
            <FlotteMaestroLogo size={28} className="rounded-lg shadow-xs" />
            {!isCollapsed && (
              <div className="flex flex-col truncate">
                <span className="font-extrabold text-xs text-slate-900 dark:text-white tracking-tight leading-none uppercase">
                  FLOTTEMAESTRO
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {t.companyName}
                </span>
              </div>
            )}
          </div>

          {!isCollapsed && (
            <button
              onClick={onToggleCollapse}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
              title={lang === 'ar' ? 'طي القائمة' : 'Réduire le menu'}
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Section 1: CORE FLEET TELEMETRY */}
        <div className="space-y-1">
          {!isCollapsed && (
            <div className="px-3 text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.coreFleetTelemetry}
            </div>
          )}

          <nav className="space-y-0.5">
            {/* Dashboard Overview */}
            <button
              onClick={() => onTabChange('dashboard')}
              className={getButtonClass('dashboard')}
            >
              <div className="flex items-center gap-2.5">
                <LayoutDashboard className={`w-4 h-4 shrink-0 ${activeTab === 'dashboard' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} />
                {!isCollapsed && <span>{t.navDashboard || 'Tableau de Bord'}</span>}
              </div>
            </button>

            {/* Live GPS Map */}
            <button
              onClick={() => onTabChange('map')}
              className={getButtonClass('map')}
            >
              <div className="flex items-center gap-2.5">
                <Navigation className={`w-4 h-4 shrink-0 ${activeTab === 'map' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} />
                {!isCollapsed && <span>{t.navLiveMap}</span>}
              </div>
            </button>

            {/* Trips & Replay */}
            <button
              onClick={() => onTabChange('trips')}
              className={getButtonClass('trips')}
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navTripsReplay}</span>}
              </div>
            </button>

            {/* Hardware Trackers */}
            <button
              onClick={() => onTabChange('trackers')}
              className={getButtonClass('trackers')}
            >
              <div className="flex items-center gap-2.5">
                <Cpu className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navHardwareTrackers}</span>}
              </div>
            </button>

            {/* Geofences */}
            <button
              onClick={() => onTabChange('geofences')}
              className={getButtonClass('geofences')}
            >
              <div className="flex items-center gap-2.5">
                <Shield className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navGeofences}</span>}
              </div>
            </button>

            {/* Alerts & Events */}
            <button
              onClick={() => onTabChange('alerts')}
              className={getButtonClass('alerts')}
            >
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navAlertsEvents}</span>}
              </div>
              {!isCollapsed && unreadAlertsCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center">
                  {unreadAlertsCount}
                </span>
              )}
            </button>

            {/* Reports Studio */}
            <button
              onClick={() => onTabChange('reports')}
              className={getButtonClass('reports')}
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navReportsStudio}</span>}
              </div>
            </button>
          </nav>
        </div>

        {/* Section 2: SPECIALIZED ADD-ON MODULES */}
        <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {!isCollapsed && (
            <div className="px-3 flex items-center justify-between text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span>{t.specializedAddonModules}</span>
              <span className="w-3.5 h-3.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-sans text-[9px] flex items-center justify-center">
                3
              </span>
            </div>
          )}

          <nav className="space-y-0.5">
            {/* Fuel Intelligence */}
            <button
              onClick={() => onTabChange('fuel')}
              className={getButtonClass('fuel')}
            >
              <div className="flex items-center gap-2.5">
                <Fuel className="w-4 h-4 text-rose-500 shrink-0" />
                {!isCollapsed && <span>{t.navFuelIntelligence}</span>}
              </div>
              {!isCollapsed && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                  FUEL
                </span>
              )}
            </button>

            {/* Live ETA Sharing */}
            <button
              onClick={() => onTabChange('eta')}
              className={getButtonClass('eta')}
            >
              <div className="flex items-center gap-2.5">
                <Share2 className="w-4 h-4 text-blue-500 shrink-0" />
                {!isCollapsed && <span>{t.navLiveEtaSharing}</span>}
              </div>
              {!isCollapsed && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  ETA
                </span>
              )}
            </button>

            {/* Predictive Maintenance OBD-II */}
            <button
              onClick={() => onTabChange('maintenance')}
              className={getButtonClass('maintenance')}
            >
              <div className="flex items-center gap-2.5">
                <Wrench className="w-4 h-4 text-amber-500 shrink-0" />
                {!isCollapsed && <span>{t.navPredictiveMaintenance}</span>}
              </div>
              {!isCollapsed && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                  OBD-II
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Section 3: TENANCY & GOVERNANCE */}
        <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {!isCollapsed && (
            <div className="px-3 text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.tenancyGovernance}
            </div>
          )}

          <nav className="space-y-0.5">
            {/* Driver Management */}
            <button
              onClick={() => onTabChange('drivers')}
              className={getButtonClass('drivers')}
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                {!isCollapsed && <span>{t.navDriverManagement || 'Gestion des Chauffeurs'}</span>}
              </div>
              {!isCollapsed && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                  DRV
                </span>
              )}
            </button>

            {/* Organization Profile */}
            <button
              onClick={() => onTabChange('organization')}
              className={getButtonClass('organization')}
            >
              <div className="flex items-center gap-2.5">
                <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navOrganizationProfile}</span>}
              </div>
            </button>

            {/* Users & Permissions */}
            <button
              onClick={() => onTabChange('users')}
              className={getButtonClass('users')}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                {!isCollapsed && <span>{t.navUsersPermissions}</span>}
              </div>
            </button>
          </nav>
        </div>

        {/* Section 4: AIDE & DOCUMENTATION */}
        <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {!isCollapsed && (
            <div className="px-3 text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              {t.aideDocumentation}
            </div>
          )}

          <nav className="space-y-0.5">
            <button
              onClick={() => onTabChange('docs')}
              className={getButtonClass('docs')}
            >
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                {!isCollapsed && <span>{t.navDocumentation}</span>}
              </div>
              {!isCollapsed && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {lang === 'ar' ? 'عربي' : 'FR'}
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>

      {/* Bottom Info badge */}
      {!isCollapsed && (
        <div className="p-3 m-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-200">
            <span>Telematics Gateway</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div className="mt-1 text-[10px] font-mono text-slate-400 dark:text-slate-500">
            Traccar Core v5.12 • TCP/UDP 5027
          </div>
        </div>
      )}
    </aside>
  );
};
