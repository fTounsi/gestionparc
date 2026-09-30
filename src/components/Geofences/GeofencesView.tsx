import React, { useState } from 'react';
import { 
  Shield, 
  Plus, 
  MapPin, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  Compass, 
  Gauge, 
  Building, 
  Car, 
  Eye, 
  ToggleLeft, 
  ToggleRight,
  Search,
  Check,
  X,
  Radio
} from 'lucide-react';
import { GeofenceZone, Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface GeofencesViewProps {
  geofences: GeofenceZone[];
  vehicles: Vehicle[];
  lang: Language;
  onAddGeofence: (newZone: GeofenceZone) => void;
  onDeleteGeofence: (id: string) => void;
  onSimulateViolation: (zoneName: string, vehiclePlate: string) => void;
  onViewOnMap?: (zoneId: string) => void;
}

export const GeofencesView: React.FC<GeofencesViewProps> = ({
  geofences,
  vehicles,
  lang,
  onAddGeofence,
  onDeleteGeofence,
  onSimulateViolation,
  onViewOnMap
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'allowed' | 'restricted' | 'depot'>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedZoneForDetails, setSelectedZoneForDetails] = useState<GeofenceZone | null>(null);
  const [activeStatusMap, setActiveStatusMap] = useState<Record<string, boolean>>({
    'geo-casa-hub': true,
    'geo-bouskoura-depot': true,
    'geo-zenata-logistics': true,
    'geo-tanger-med': true
  });

  // New Geofence Form State
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneType, setNewZoneType] = useState<'allowed' | 'restricted' | 'depot'>('allowed');
  const [newZoneDesc, setNewZoneDesc] = useState('');
  const [newZoneSpeedLimit, setNewZoneSpeedLimit] = useState(60);
  const [newZoneRadius, setNewZoneRadius] = useState(1200); // meters
  const [newZoneCity, setNewZoneCity] = useState('Casablanca');

  // Toggle active state
  const handleToggleZone = (id: string) => {
    setActiveStatusMap(prev => ({
      ...prev,
      [id]: prev[id] !== undefined ? !prev[id] : false
    }));
  };

  // Filter geofences
  const filteredGeofences = geofences.filter(zone => {
    const matchesSearch = 
      zone.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (zone.nameAr && zone.nameAr.includes(searchTerm)) ||
      zone.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = filterType === 'all' || zone.type === filterType;
    return matchesSearch && matchesType;
  });

  // Calculate vehicles currently in each geofence (simulated proximity)
  const getVehiclesInZone = (zone: GeofenceZone) => {
    if (zone.id.includes('casa') || zone.name.includes('Casablanca')) {
      return vehicles.filter(v => v.currentLocationName.toLowerCase().includes('casa') || v.currentLocationName.toLowerCase().includes('port') || v.currentLocationName.toLowerCase().includes('zerktouni'));
    }
    if (zone.id.includes('bouskoura') || zone.name.includes('Bouskoura')) {
      return vehicles.filter(v => v.currentLocationName.toLowerCase().includes('bouskoura'));
    }
    if (zone.id.includes('zenata') || zone.name.includes('Zenata')) {
      return vehicles.filter(v => v.currentLocationName.toLowerCase().includes('zenata') || v.currentLocationName.toLowerCase().includes('sebaa'));
    }
    return vehicles.slice(0, 2);
  };

  const handleCreateZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) return;

    const colors: Record<string, string> = {
      allowed: '#10b981',
      restricted: '#ef4444',
      depot: '#3b82f6'
    };

    const newZone: GeofenceZone = {
      id: `geo-${Date.now()}`,
      name: newZoneName,
      nameAr: `نطاق: ${newZoneName}`,
      type: newZoneType,
      color: colors[newZoneType] || '#10b981',
      description: newZoneDesc || `Zone opérationnelle surveillée - Rayon: ${newZoneRadius}m - Vitesse max: ${newZoneSpeedLimit} km/h`,
      descriptionAr: `منطقة مراقبة بنظام التليماتيك - السرعة القصوى: ${newZoneSpeedLimit} كم/س`,
      coordinates: [
        [33.5731, -7.5898],
        [33.5850, -7.5700],
        [33.5600, -7.5500],
        [33.5500, -7.5800],
        [33.5731, -7.5898]
      ]
    };

    onAddGeofence(newZone);
    setActiveStatusMap(prev => ({ ...prev, [newZone.id]: true }));
    setIsAddModalOpen(false);
    setNewZoneName('');
    setNewZoneDesc('');
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <Shield className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Gestionnaire des Zones Géofencing' 
                : lang === 'ar' 
                ? 'نظام النطاقات الجغرافية والقواعد الافتراضية' 
                : 'Geofencing Rules & Virtual Perimeters'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Périmètres virtuels de sécurité, seuils de vitesse sectoriels et détection automatique des entrées/sorties de sites.'
              : lang === 'ar'
              ? 'تحديد الحدود الافتراضية، ومراقبة الالتزام بالمسار، وتنبيهات الدخول والخروج اللحظية.'
              : 'Virtual security boundaries, sector speed thresholds, and automatic site arrival/departure alerts.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onSimulateViolation(geofences[0]?.name || 'Port de Casablanca', vehicles[0]?.plate || '12345-A-1')}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-100 dark:bg-rose-950/40 hover:bg-rose-200 dark:hover:bg-rose-900/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold shadow-xs transition-all cursor-pointer"
            title={lang === 'fr' ? 'Déclencher une simulation de franchissement non autorisé pour la démo client' : 'تجربة إشعار خرق نطاق جغرافي'}
          >
            <Radio className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 animate-pulse" />
            <span>{lang === 'fr' ? 'Tester Violation (Démo)' : lang === 'ar' ? 'محاكاة خرق النطاق' : 'Simulate Breach'}</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-md transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Nouvelle Zone Géofence' : lang === 'ar' ? '+ إضافة نطاق جديد' : '+ New Geofence'}</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Périmètres Actifs' : lang === 'ar' ? 'النطاقات المفعلة' : 'Active Zones'}</span>
            <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {geofences.length}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            100% {lang === 'fr' ? 'sous surveillance GPS' : lang === 'ar' ? 'تحت المراقبة الآنية' : 'under GPS watch'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Véhicules en Zone' : lang === 'ar' ? 'مركبات داخل النطاقات' : 'Vehicles in Zones'}</span>
            <Car className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {vehicles.filter(v => v.status === 'active' || v.status === 'stopped').length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr' ? 'Sur 19 unités surveillées' : lang === 'ar' ? 'من أصل 19 شاحنة ومركبة' : 'Out of 19 tracked units'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Zones Restreintes' : lang === 'ar' ? 'المناطق المحظورة' : 'Restricted Zones'}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono">
            {geofences.filter(z => z.type === 'restricted').length || 1}
          </div>
          <div className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1">
            {lang === 'fr' ? 'Alerte immédiate en cas d\'accès' : lang === 'ar' ? 'إنذار فوري عند الدخول' : 'Instant intrusion alert'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Dépôts & Parcs Fermés' : lang === 'ar' ? 'المستودعات والمواقف' : 'Depots & Hubs'}</span>
            <Building className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            {geofences.filter(z => z.type === 'depot').length || 2}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr' ? 'Pointage horaire automatique' : lang === 'ar' ? 'تسجيل وقت الدخول تلقائياً' : 'Auto arrival times'}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={lang === 'fr' ? 'Rechercher une zone, site, ville...' : lang === 'ar' ? 'بحث عن نطاق، منشأة، مدينة...' : 'Search geofence...'}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              filterType === 'all' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'Toutes' : lang === 'ar' ? 'الكل' : 'All'}
          </button>
          <button
            onClick={() => setFilterType('allowed')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              filterType === 'allowed' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'Autorisées' : lang === 'ar' ? 'مرخصة' : 'Allowed'}
          </button>
          <button
            onClick={() => setFilterType('depot')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              filterType === 'depot' ? 'bg-blue-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'Dépôts' : lang === 'ar' ? 'مستودعات' : 'Depots'}
          </button>
          <button
            onClick={() => setFilterType('restricted')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              filterType === 'restricted' ? 'bg-rose-600 text-white font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'Restreintes' : lang === 'ar' ? 'محظورة' : 'Restricted'}
          </button>
        </div>
      </div>

      {/* Geofences Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredGeofences.map((zone) => {
          const isActive = activeStatusMap[zone.id] !== false;
          const vehiclesInside = getVehiclesInZone(zone);
          const typeBadge = zone.type === 'allowed'
            ? { label: lang === 'fr' ? 'Périmètre Autorisé' : lang === 'ar' ? 'نطاق مرخص' : 'Allowed Perimeter', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30' }
            : zone.type === 'depot'
            ? { label: lang === 'fr' ? 'Dépôt / Base Logistique' : lang === 'ar' ? 'مستودع / قاعدة لوجستية' : 'Depot Hub', color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30' }
            : { label: lang === 'fr' ? 'Zone Restreinte / Interdite' : lang === 'ar' ? 'نطاق محظور ومشدد' : 'Restricted Zone', color: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30' };

          return (
            <div
              key={zone.id}
              className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 shadow-sm dark:shadow-xl transition-all relative flex flex-col justify-between ${
                isActive ? 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700' : 'border-slate-200/60 dark:border-slate-800/40 opacity-60'
              }`}
            >
              <div>
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div 
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-inner"
                      style={{ backgroundColor: zone.color + '25', borderColor: zone.color, borderWidth: 1 }}
                    >
                      <MapPin className="w-4 h-4" style={{ color: zone.color }} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                        {lang === 'ar' && zone.nameAr ? zone.nameAr : zone.name}
                      </h3>
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-semibold mt-1 ${typeBadge.color}`}>
                        {typeBadge.label}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleToggleZone(zone.id)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                    title={isActive ? (lang === 'fr' ? 'Désactiver la zone' : 'تعطيل النطاق') : (lang === 'fr' ? 'Activer la zone' : 'تفعيل النطاق')}
                  >
                    {isActive ? (
                      <ToggleRight className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-slate-400 dark:text-slate-600" />
                    )}
                  </button>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 line-clamp-2">
                  {lang === 'ar' && zone.descriptionAr ? zone.descriptionAr : zone.description}
                </p>

                {/* Stats Row */}
                <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800/80 mb-4 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                      {lang === 'fr' ? 'Véhicules présents' : lang === 'ar' ? 'المركبات المتواجدة' : 'Vehicles Inside'}
                    </span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      {vehiclesInside.length} {lang === 'fr' ? 'unités' : lang === 'ar' ? 'مركبة' : 'units'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                      {lang === 'fr' ? 'Règle de Vitesse' : lang === 'ar' ? 'حد السرعة' : 'Speed Cap'}
                    </span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400 text-sm">
                      60 km/h
                    </span>
                  </div>
                </div>

                {/* Vehicles List Preview */}
                {vehiclesInside.length > 0 && (
                  <div className="space-y-1.5 mb-4">
                    <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                      {lang === 'fr' ? 'Dernières unités détectées :' : lang === 'ar' ? 'آخر المركبات المسجلة :' : 'Detected Units:'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {vehiclesInside.slice(0, 3).map(v => (
                        <span key={v.id} className="font-mono text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                          {v.plate}
                        </span>
                      ))}
                      {vehiclesInside.length > 3 && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 self-center">
                          +{vehiclesInside.length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                <button
                  onClick={() => onSimulateViolation(zone.name, vehiclesInside[0]?.plate || '12345-A-1')}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 flex items-center gap-1 font-medium cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{lang === 'fr' ? 'Simuler Alerte' : lang === 'ar' ? 'اختبار التنبيه' : 'Test Alert'}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onDeleteGeofence(zone.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                    title={lang === 'fr' ? 'Supprimer ce géofence' : 'حذف هذا النطاق'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Geofence Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Créer un Périmètre Virtuel (Géofence)' : lang === 'ar' ? 'إنشاء نطاق جغرافي افتراضي جديد' : 'Create New Geofence Perimeter'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateZone} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Nom du site ou périmètre *' : lang === 'ar' ? 'اسم النطاق أو الموقع *' : 'Site / Zone Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  placeholder="Ex: Hub Logistique Tanger Med, Zone Industrielle Ain Sebaa..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Catégorie de la Zone' : lang === 'ar' ? 'نوع النطاق' : 'Zone Category'}
                  </label>
                  <select
                    value={newZoneType}
                    onChange={(e) => setNewZoneType(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="allowed">{lang === 'fr' ? 'Périmètre Autorisé' : 'نطاق مرخص به'}</option>
                    <option value="depot">{lang === 'fr' ? 'Dépôt / Parc Fermé' : 'مستودع / مرأب رسمي'}</option>
                    <option value="restricted">{lang === 'fr' ? 'Zone Interdite / Restreinte' : 'منطقة محظورة وممنوعة'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Vitesse Maximale Autorisée' : lang === 'ar' ? 'السرعة القصوى المسموحة' : 'Speed Limit'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={20}
                      max={120}
                      value={newZoneSpeedLimit}
                      onChange={(e) => setNewZoneSpeedLimit(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <span className="text-slate-500 dark:text-slate-400 font-mono">km/h</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Rayon de couverture approximatif' : lang === 'ar' ? 'نصف قطر التغطية' : 'Coverage Radius'}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={300}
                    max={5000}
                    step={100}
                    value={newZoneRadius}
                    onChange={(e) => setNewZoneRadius(Number(e.target.value))}
                    className="flex-1 accent-emerald-500"
                  />
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold w-16 text-end">{newZoneRadius} m</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Description & Consignes de Sécurité' : lang === 'ar' ? 'وصف النطاق وتعليمات المراقبة' : 'Description & Notes'}
                </label>
                <textarea
                  rows={2}
                  value={newZoneDesc}
                  onChange={(e) => setNewZoneDesc(e.target.value)}
                  placeholder={lang === 'fr' ? 'Préciser les consignes d\'accès, horaires autorisés...' : 'أدخل شروط الدخول وأوقات العمل...'}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  {lang === 'fr' ? 'Annuler' : lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-md cursor-pointer"
                >
                  {lang === 'fr' ? 'Enregistrer le Géofence' : lang === 'ar' ? 'حفظ وتفعيل النطاق' : 'Save Geofence'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
