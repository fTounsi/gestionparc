import React, { useState } from 'react';
import { 
  Car, 
  Plus, 
  Search, 
  Link2, 
  Unlink, 
  MapPin, 
  Edit2, 
  Trash2, 
  Fuel, 
  Gauge, 
  Cpu,
  CheckCircle2, 
  AlertTriangle,
  AlertCircle,
  LayoutGrid,
  List,
  BatteryCharging,
  Radio,
  ArrowRight
} from 'lucide-react';
import { Vehicle, Tracker, User, UserRole } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';
import { VehicleModal } from './VehicleModal';

interface VehicleListProps {
  vehicles: Vehicle[];
  allTrackers: Tracker[];
  users: User[];
  currentRole: UserRole;
  lang: Language;
  onSaveVehicle: (vehicle: Partial<Vehicle>) => void;
  onDeleteVehicle: (id: string) => void;
  onBindTracker: (vehicleId: string, trackerId: string) => void;
  onUnbindTracker: (vehicleId: string) => void;
  onViewOnMap: (vehicleId: string) => void;
  onNavigateTrackers?: () => void;
}

export const VehicleList: React.FC<VehicleListProps> = ({
  vehicles,
  allTrackers,
  users,
  currentRole,
  lang,
  onSaveVehicle,
  onDeleteVehicle,
  onBindTracker,
  onUnbindTracker,
  onViewOnMap,
  onNavigateTrackers,
}) => {
  const t = translations[lang];

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [filterTrackerStatus, setFilterTrackerStatus] = useState<'all' | 'bound' | 'unbound' | 'moving' | 'stopped'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  
  // Modals state
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  
  // Affect / Bind Tracker Modal state
  const [bindingModalVehicle, setBindingModalVehicle] = useState<Vehicle | null>(null);
  const [selectedTrackerIdForBinding, setSelectedTrackerIdForBinding] = useState<string>('');

  // Delete confirmation modal state
  const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);

  // Available trackers (not bound to any vehicle, or currently bound to the vehicle being edited)
  const availableTrackersForModal = allTrackers.filter(
    (tr) => !tr.vehicleId || tr.vehicleId === editingVehicle?.id
  );

  const availableTrackersForBinding = allTrackers.filter((tr) => !tr.vehicleId);

  const fleetManagers = users.filter((u) => u.role === 'manager');

  // Filtered vehicles
  const departments = Array.from(new Set(vehicles.map((v) => v.department)));
  
  const filteredVehicles = vehicles.filter((v) => {
    const boundTracker = allTrackers.find((tr) => tr.id === v.trackerId || tr.vehicleId === v.id);
    const hasTracker = !!v.trackerId || !!boundTracker;

    const matchesSearch =
      v.plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.plateCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.assignedDriver?.name.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (v.assignedDriver?.cin.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (boundTracker?.imei.includes(searchQuery) ?? false);

    const matchesDept = selectedDept === 'all' || v.department === selectedDept;

    let matchesFilterStatus = true;
    if (filterTrackerStatus === 'bound') matchesFilterStatus = hasTracker;
    if (filterTrackerStatus === 'unbound') matchesFilterStatus = !hasTracker;
    if (filterTrackerStatus === 'moving') matchesFilterStatus = v.status === 'active' && v.speedKmH > 5;
    if (filterTrackerStatus === 'stopped') matchesFilterStatus = v.status === 'stopped' || (!v.ignition && v.speedKmH === 0);

    return matchesSearch && matchesDept && matchesFilterStatus;
  });

  const canCreateVehicle = currentRole === 'admin';
  const canDeleteVehicle = currentRole === 'admin';
  const canBindTracker = currentRole === 'admin';
  const canEditVehicle = currentRole === 'admin' || currentRole === 'manager';

  // Statistics
  const totalVehiclesCount = vehicles.length;
  const boundVehiclesCount = vehicles.filter((v) => v.trackerId || allTrackers.some((t) => t.vehicleId === v.id)).length;
  const unboundVehiclesCount = totalVehiclesCount - boundVehiclesCount;
  const boundPercentage = totalVehiclesCount > 0 ? Math.round((boundVehiclesCount / totalVehiclesCount) * 100) : 0;
  const movingVehiclesCount = vehicles.filter((v) => v.status === 'active' && v.speedKmH > 5).length;
  const idleVehiclesCount = vehicles.filter((v) => v.ignition && v.speedKmH <= 5).length;
  const stoppedVehiclesCount = vehicles.filter((v) => !v.ignition || v.status === 'stopped').length;

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Car className="w-5 h-5" />
            </div>
            <span>{t.vehiclesTitle || 'Parc Véhicules & Inventaire'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' 
              ? `إدارة شاملة لمركبات الأسطول، ربط أجهزة التتبع GPS، وتعيين السائقين • ${totalVehiclesCount} مركبة مسجلة`
              : `Gestion globale du parc automobile, affectation des boîtiers GPS et chauffeurs • ${totalVehiclesCount} véhicules enregistrés`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {onNavigateTrackers && (
            <button
              onClick={onNavigateTrackers}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'ar' ? 'أجهزة التتبع (Traceurs)' : 'Parc Traceurs GPS'}</span>
            </button>
          )}

          {canCreateVehicle && (
            <button
              onClick={() => {
                setEditingVehicle(null);
                setIsVehicleModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-950/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addVehicle || '+ Nouveau Véhicule'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Vehicles */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'إجمالي الأسطول' : 'Total Parc'}</span>
            <Car className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {totalVehiclesCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'مركبات مسجلة رسمياً' : 'Unités opérationnelles'}
          </div>
        </div>

        {/* Bound to GPS Tracker */}
        <div 
          onClick={() => setFilterTrackerStatus('bound')}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs cursor-pointer hover:border-emerald-500/50 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'مزودة بجهاز GPS' : 'Équipés en Traceur'}</span>
            <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {boundVehiclesCount}
            </span>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
              {boundPercentage}%
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'تتبع مباشر نشط' : 'Télématique active'}
          </div>
        </div>

        {/* Unbound / Needs Tracker */}
        <div 
          onClick={() => setFilterTrackerStatus('unbound')}
          className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-xs cursor-pointer transition-all ${
            unboundVehiclesCount > 0
              ? 'border-amber-300 dark:border-amber-800/80 hover:border-amber-500'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'بدون جهاز تتبع' : 'Sans Traceur GPS'}</span>
            <AlertTriangle className={`w-4 h-4 ${unboundVehiclesCount > 0 ? 'text-amber-500 animate-pulse' : 'text-slate-400'}`} />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {unboundVehiclesCount}
          </div>
          <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-1">
            {unboundVehiclesCount > 0 
              ? (lang === 'ar' ? 'تتطلب ربط boîtier' : 'À équiper en priorité') 
              : (lang === 'ar' ? 'جميع المركبات مجهزة' : 'Parc 100% équipé')}
          </div>
        </div>

        {/* Live Status Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'حالة الحركة الحية' : 'Dynamique en Direct'}</span>
            <Radio className="w-4 h-4 text-emerald-500 animate-pulse" />
          </div>
          <div className="flex items-center gap-3 mt-1">
            <div className="flex items-center gap-1 font-mono text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="font-bold text-slate-800 dark:text-slate-200">{movingVehiclesCount}</span>
              <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'سير' : 'mouv.'}</span>
            </div>
            <div className="flex items-center gap-1 font-mono text-xs">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="font-bold text-slate-800 dark:text-slate-200">{idleVehiclesCount}</span>
              <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'تباطؤ' : 'ral.'}</span>
            </div>
            <div className="flex items-center gap-1 font-mono text-xs">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span className="font-bold text-slate-800 dark:text-slate-200">{stoppedVehiclesCount}</span>
              <span className="text-[10px] text-slate-400">{lang === 'ar' ? 'توقف' : 'arrêt'}</span>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            {lang === 'ar' ? 'تحديث فوري عبر السيرفر' : 'Télémétrie Traccar temps réel'}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث باللوحة، الطراز، السائق، رقم CIN أو رقم IMEI...' : 'Rechercher par immatriculation, marque, chauffeur, CIN ou IMEI...'}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <button
            onClick={() => setFilterTrackerStatus('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterTrackerStatus === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {lang === 'ar' ? 'الكل' : 'Tous'} ({vehicles.length})
          </button>

          <button
            onClick={() => setFilterTrackerStatus('bound')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterTrackerStatus === 'bound'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'مع جهاز تتبع' : 'Avec Boîtier'}</span>
            <span className="text-[10px] font-mono font-bold">({boundVehiclesCount})</span>
          </button>

          <button
            onClick={() => setFilterTrackerStatus('unbound')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterTrackerStatus === 'unbound'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'بدون جهاز' : 'Sans Boîtier'}</span>
            <span className="text-[10px] font-mono font-bold">({unboundVehiclesCount})</span>
          </button>

          <button
            onClick={() => setFilterTrackerStatus('moving')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              filterTrackerStatus === 'moving'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {lang === 'ar' ? 'في حركة' : 'En circulation'} ({movingVehiclesCount})
          </button>
        </div>

        {/* Right Controls: Department & View Mode */}
        <div className="flex items-center gap-2">
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">{lang === 'fr' ? 'Toutes les directions' : 'جميع المديريات'}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={lang === 'ar' ? 'عرض جدولي' : 'Vue Tableau'}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={lang === 'ar' ? 'عرض بطاقات' : 'Vue Cartes'}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Table or Cards View */}
      {filteredVehicles.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-slate-500 dark:text-slate-400">
          <Car className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
          <h3 className="font-bold text-base text-slate-700 dark:text-slate-300">
            {lang === 'ar' ? 'لم يتم العثور على أي مركبة' : 'Aucun véhicule correspondant'}
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto">
            {lang === 'ar' 
              ? 'يرجى تجربة معايير بحث أخرى أو إزالة الفلاتر لعرض أسطول المركبات.'
              : 'Essayez de modifier votre recherche ou réinitialisez les filtres de statut.'}
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedDept('all');
              setFilterTrackerStatus('all');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {lang === 'ar' ? 'إعادة ضبط الفلاتر' : 'Réinitialiser les filtres'}
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50/80 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3.5 text-start">{t.plateNumber || 'Immatriculation'}</th>
                  <th className="px-4 py-3.5 text-start">{t.brandModel || 'Véhicule'}</th>
                  <th className="px-4 py-3.5 text-start">{t.department || 'Département'}</th>
                  <th className="px-4 py-3.5 text-start">{t.mapDriver || 'Chauffeur Assigné'}</th>
                  <th className="px-4 py-3.5 text-start">
                    <div className="flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{lang === 'ar' ? 'جهاز التتبع المقترن (Tracker)' : 'Boîtier Télématique Affecté'}</span>
                    </div>
                  </th>
                  <th className="px-4 py-3.5 text-start">{lang === 'ar' ? 'الحالة والمؤشرات' : 'Statut & Télémétrie'}</th>
                  <th className="px-4 py-3.5 text-end">{t.actions || 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
                {filteredVehicles.map((vehicle) => {
                  const boundTracker = allTrackers.find(
                    (tr) => tr.id === vehicle.trackerId || tr.vehicleId === vehicle.id
                  );
                  const isMoving = vehicle.status === 'active' && vehicle.speedKmH > 5;
                  const isIdle = vehicle.ignition && vehicle.speedKmH <= 5;

                  return (
                    <tr 
                      key={vehicle.id} 
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      {/* Moroccan License Plate */}
                      <td className="px-4 py-3.5 font-medium whitespace-nowrap">
                        <div className="flex flex-col">
                          <div className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white text-xs shadow-2xs w-fit">
                            {vehicle.plate}
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {vehicle.plateCode}
                          </span>
                        </div>
                      </td>

                      {/* Brand & Model */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-bold text-slate-900 dark:text-white text-xs">
                          {vehicle.brand} {vehicle.model}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">
                          {vehicle.type} • {vehicle.year}
                        </div>
                      </td>

                      {/* Department & Division */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-slate-700 dark:text-slate-300 font-medium">
                          {vehicle.department}
                        </div>
                        {vehicle.division && (
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">
                            {vehicle.division}
                          </div>
                        )}
                      </td>

                      {/* Assigned Driver */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {vehicle.assignedDriver ? (
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-bold text-[10px] flex items-center justify-center">
                              {vehicle.assignedDriver.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white text-xs">
                                {vehicle.assignedDriver.name}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                CIN: {vehicle.assignedDriver.cin}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 italic text-[11px]">
                            {lang === 'ar' ? 'غير مسند لسائق' : 'Aucun chauffeur'}
                          </span>
                        )}
                      </td>

                      {/* Tracker Affected to Vehicle Column */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {boundTracker ? (
                          <div className="flex items-center justify-between gap-3 p-1.5 pe-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 max-w-xs">
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${
                                boundTracker.status === 'online'
                                  ? 'bg-emerald-500 animate-pulse'
                                  : boundTracker.status === 'standby'
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                              }`} />
                              <div>
                                <div className="font-mono text-xs text-slate-900 dark:text-white font-bold flex items-center gap-1.5">
                                  <span>{boundTracker.imei}</span>
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {boundTracker.model} • {boundTracker.simOperator}
                                </div>
                              </div>
                            </div>

                            {/* Quick Unbind Action */}
                            {canBindTracker && (
                              <button
                                onClick={() => onUnbindTracker(vehicle.id)}
                                className="p-1 rounded-lg text-rose-600 hover:text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                                title={lang === 'ar' ? 'فصل جهاز التتبع عن هذه المركبة' : 'Délier ce boîtier télématique'}
                              >
                                <Unlink className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          /* If NOT bound: prominent button to affect tracker */
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 text-[11px] font-semibold">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                              <span>{lang === 'ar' ? 'غير مرتبط بجهاز' : 'Non équipé'}</span>
                            </span>

                            {canBindTracker && (
                              <button
                                onClick={() => {
                                  setBindingModalVehicle(vehicle);
                                  setSelectedTrackerIdForBinding(availableTrackersForBinding[0]?.id || '');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer"
                                title={lang === 'ar' ? 'ربط جهاز تتبع بهذه المركبة' : 'Affecter un boîtier GPS à ce véhicule'}
                              >
                                <Link2 className="w-3 h-3" />
                                <span>{lang === 'ar' ? 'ربط boîtier' : 'Affecter traceur'}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Live Telematics & Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              vehicle.status === 'maintenance'
                                ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30'
                                : isMoving
                                ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30'
                                : isIdle
                                ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {vehicle.status === 'maintenance' && (t.statusMaintenance || 'Maintenance')}
                            {vehicle.status !== 'maintenance' && isMoving && `${t.statusActive || 'En route'} (${vehicle.speedKmH} km/h)`}
                            {vehicle.status !== 'maintenance' && isIdle && (t.statusIdle || 'Ralenti')}
                            {vehicle.status !== 'maintenance' && !isMoving && !isIdle && (t.statusStopped || 'À l\'arrêt')}
                          </span>
                          
                          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{vehicle.odometerKm.toLocaleString()} km</span>
                            <span>•</span>
                            <span>{vehicle.fuelLevelPct}% carb.</span>
                          </div>
                        </div>
                      </td>

                      {/* Action Buttons */}
                      <td className="px-4 py-3.5 text-end whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Locate on Live Map */}
                          <button
                            onClick={() => onViewOnMap(vehicle.id)}
                            className="p-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/50 text-slate-600 hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-400 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                            title={lang === 'ar' ? 'عرض على الخريطة المباشرة' : 'Localiser sur la carte en direct'}
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit Vehicle */}
                          {canEditVehicle && (
                            <button
                              onClick={() => {
                                setEditingVehicle(vehicle);
                                setIsVehicleModalOpen(true);
                              }}
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                              title={t.editVehicle || 'Modifier le véhicule'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Delete Vehicle */}
                          {canDeleteVehicle && (
                            <button
                              onClick={() => setDeletingVehicle(vehicle)}
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                              title={t.deleteVehicle || 'Supprimer du parc'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARDS GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVehicles.map((vehicle) => {
            const boundTracker = allTrackers.find(
              (tr) => tr.id === vehicle.trackerId || tr.vehicleId === vehicle.id
            );
            const isMoving = vehicle.status === 'active' && vehicle.speedKmH > 5;
            const isIdle = vehicle.ignition && vehicle.speedKmH <= 5;

            return (
              <div
                key={vehicle.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs hover:border-emerald-500/40 transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Header: Plate & Status */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="inline-flex items-center px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-black text-slate-900 dark:text-white text-xs">
                        {vehicle.plate}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {vehicle.plateCode}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        vehicle.status === 'maintenance'
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400'
                          : isMoving
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400'
                          : isIdle
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {vehicle.status === 'maintenance' && 'Maintenance'}
                      {vehicle.status !== 'maintenance' && isMoving && `${vehicle.speedKmH} km/h`}
                      {vehicle.status !== 'maintenance' && isIdle && 'Ralenti'}
                      {vehicle.status !== 'maintenance' && !isMoving && !isIdle && 'Arrêt'}
                    </span>
                  </div>

                  {/* Brand & Department */}
                  <div className="mb-3">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      {vehicle.brand} {vehicle.model}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {vehicle.department}
                      {vehicle.division ? ` · ${vehicle.division}` : ''} • <span className="capitalize">{vehicle.type}</span> ({vehicle.year})
                    </p>
                  </div>

                  {/* Driver Pill */}
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs mb-3 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      {lang === 'ar' ? 'السائق:' : 'Chauffeur :'}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white text-xs">
                      {vehicle.assignedDriver ? vehicle.assignedDriver.name : (lang === 'ar' ? 'غير مسند' : 'Non assigné')}
                    </span>
                  </div>

                  {/* Tracker Binding Area */}
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs mb-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <Cpu className="w-3 h-3 text-emerald-600" />
                        <span>{lang === 'ar' ? 'جهاز التتبع GPS' : 'Boîtier Télématique'}</span>
                      </span>

                      {boundTracker && canBindTracker && (
                        <button
                          onClick={() => onUnbindTracker(vehicle.id)}
                          className="text-[10px] text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                        >
                          {lang === 'ar' ? 'فصل' : 'Délier'}
                        </button>
                      )}
                    </div>

                    {boundTracker ? (
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {boundTracker.imei}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {boundTracker.model} • {boundTracker.simOperator}
                          </div>
                        </div>
                        <span className={`w-2.5 h-2.5 rounded-full ${
                          boundTracker.status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                        }`} />
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-amber-600 dark:text-amber-400 text-xs italic">
                          {lang === 'ar' ? 'لا يوجد جهاز مقترن' : 'Aucun traceur affecté'}
                        </span>
                        {canBindTracker && (
                          <button
                            onClick={() => {
                              setBindingModalVehicle(vehicle);
                              setSelectedTrackerIdForBinding(availableTrackersForBinding[0]?.id || '');
                            }}
                            className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] shadow-xs cursor-pointer"
                          >
                            {lang === 'ar' ? 'ربط جهاز' : 'Affecter'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Telematics stats */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <Gauge className="w-3.5 h-3.5 text-blue-500" />
                      <span>{vehicle.odometerKm.toLocaleString()} km</span>
                    </div>
                    <div className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <Fuel className="w-3.5 h-3.5 text-rose-500" />
                      <span>{vehicle.fuelLevelPct}% carb.</span>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => onViewOnMap(vehicle.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'الخريطة' : 'Carte'}</span>
                  </button>

                  {canEditVehicle && (
                    <button
                      onClick={() => {
                        setEditingVehicle(vehicle);
                        setIsVehicleModalOpen(true);
                      }}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                      title={t.editVehicle || 'Modifier'}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {canDeleteVehicle && (
                    <button
                      onClick={() => setDeletingVehicle(vehicle)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      title={t.deleteVehicle || 'Supprimer'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Create or Edit Vehicle */}
      {isVehicleModalOpen && (
        <VehicleModal
          vehicle={editingVehicle}
          onSave={(data) => {
            onSaveVehicle(editingVehicle ? { ...editingVehicle, ...data } : data);
            setIsVehicleModalOpen(false);
          }}
          onClose={() => setIsVehicleModalOpen(false)}
          availableTrackers={availableTrackersForModal}
          fleetManagers={fleetManagers}
          lang={lang}
        />
      )}

      {/* MODAL 2: Dedicated Affect / Bind Tracker to Vehicle */}
      {bindingModalVehicle && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl p-6 text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Link2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  {lang === 'ar' ? 'ربط جهاز تتبع GPS بالمركبة' : 'Affecter un Traceur GPS au Véhicule'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {bindingModalVehicle.plate} • {bindingModalVehicle.brand} {bindingModalVehicle.model} ({bindingModalVehicle.department})
                </p>
              </div>
            </div>

            {availableTrackersForBinding.length === 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs space-y-2 mb-4">
                <div className="font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>{lang === 'ar' ? 'لا يوجد جهاز تتبع متاح في المخزن' : 'Aucun traceur GPS disponible en stock'}</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  {lang === 'ar'
                    ? 'جميع الأجهزة التخاطرية الحالية مرتبطة بالفعل بمركبات أخرى. يرجى تسجيل جهاز جديد من قسم "أجهزة التتبع" أو فك ارتباط جهاز موجود.'
                    : 'Tous les boîtiers télématiques enregistrés sont déjà affectés à des véhicules. Vous devez enregistrer une nouvelle balise dans la section "Boîtiers" ou en délier une existante.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4 mb-4">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {lang === 'ar' ? 'اختر جهاز التتبع المتوفر من المخزن *' : 'Sélectionnez le boîtier disponible en stock *'}
                </label>

                <div className="space-y-2 max-h-60 overflow-y-auto pe-1">
                  {availableTrackersForBinding.map((tr) => {
                    const isSelected = (selectedTrackerIdForBinding || availableTrackersForBinding[0].id) === tr.id;
                    return (
                      <div
                        key={tr.id}
                        onClick={() => setSelectedTrackerIdForBinding(tr.id)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 dark:border-emerald-600 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
                            isSelected 
                              ? 'bg-emerald-600 text-white' 
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}>
                            <Cpu className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                              IMEI: {tr.imei}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {tr.model} • {tr.simOperator} ({tr.simNumber})
                            </div>
                          </div>
                        </div>

                        <div className="text-end">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            tr.status === 'online' 
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' 
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${tr.status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                            <span>{tr.status}</span>
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {tr.batteryPct}% batt.
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBindingModalVehicle(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {t.cancel || 'Annuler'}
              </button>

              {availableTrackersForBinding.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const trId = selectedTrackerIdForBinding || availableTrackersForBinding[0].id;
                    onBindTracker(bindingModalVehicle.id, trId);
                    setBindingModalVehicle(null);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تأكيد ربط الجهاز' : 'Confirmer l\'affectation'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Delete Vehicle Confirmation */}
      {deletingVehicle && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-black text-base text-slate-900 dark:text-white text-center mb-1">
              {lang === 'ar' ? 'تأكيد حذف المركبة من الأسطول' : 'Supprimer le véhicule de la flotte ?'}
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mb-4 leading-relaxed">
              {lang === 'ar' 
                ? `هل أنت متأكد من حذف المركبة ${deletingVehicle.plate} (${deletingVehicle.brand} ${deletingVehicle.model})؟ سيتم تلقائياً تحرير جهاز التتبع المقترن بها وإعادته إلى المخزن المتاح.`
                : `Êtes-vous sûr de vouloir supprimer le véhicule ${deletingVehicle.plate} (${deletingVehicle.brand} ${deletingVehicle.model}) ? Le boîtier GPS éventuellement lié sera automatiquement libéré et remis en stock disponible.`}
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingVehicle(null)}
                className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {t.cancel || 'Annuler'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteVehicle(deletingVehicle.id);
                  setDeletingVehicle(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                {lang === 'ar' ? 'حذف نهائي' : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
