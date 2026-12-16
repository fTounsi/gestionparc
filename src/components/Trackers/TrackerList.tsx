import React, { useState } from 'react';
import { 
  Cpu, 
  Plus, 
  Search, 
  Signal, 
  BatteryCharging, 
  Link2, 
  Unlink, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Car,
  AlertTriangle,
  Radio,
  Edit2,
  Trash2,
  Save,
  X,
  ShieldCheck,
  Check
} from 'lucide-react';
import { Tracker, Vehicle, UserRole, TrackerProtocol, TrackerStatus } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';

interface TrackerListProps {
  trackers: Tracker[];
  vehicles: Vehicle[];
  currentRole: UserRole;
  lang: Language;
  onAddTracker: (tracker: Omit<Tracker, 'id'>) => void;
  onUpdateTracker: (tracker: Tracker) => void;
  onDeleteTracker: (trackerId: string) => void;
  onBindTracker: (trackerId: string, vehicleId: string) => void;
  onUnbindTracker: (trackerId: string) => void;
  onNavigateVehicles?: () => void;
}

export const TrackerList: React.FC<TrackerListProps> = ({
  trackers,
  vehicles,
  currentRole,
  lang,
  onAddTracker,
  onUpdateTracker,
  onDeleteTracker,
  onBindTracker,
  onUnbindTracker,
  onNavigateVehicles,
}) => {
  const t = translations[lang];

  const [searchQuery, setSearchQuery] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'standby' | 'offline'>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'bound' | 'unassigned'>('all');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTracker, setEditingTracker] = useState<Tracker | null>(null);
  const [bindingModalTracker, setBindingModalTracker] = useState<Tracker | null>(null);
  const [selectedVehicleForBinding, setSelectedVehicleForBinding] = useState('');
  const [deletingTracker, setDeletingTracker] = useState<Tracker | null>(null);

  // Form state for new tracker
  const [newImei, setNewImei] = useState('');
  const [newModel, setNewModel] = useState('Teltonika FMB920');
  const [newProtocol, setNewProtocol] = useState<TrackerProtocol>('Teltonika TCP');
  const [newSimNumber, setNewSimNumber] = useState('');
  const [newSimOperator, setNewSimOperator] = useState<'Maroc Telecom' | 'Orange Maroc' | 'inwi'>('Maroc Telecom');
  const [newFirmware, setNewFirmware] = useState('03.28.02');
  const [initialVehicleId, setInitialVehicleId] = useState('');

  // Form state for editing tracker
  const [editImei, setEditImei] = useState('');
  const [editModel, setEditModel] = useState('');
  const [editProtocol, setEditProtocol] = useState<TrackerProtocol>('Teltonika TCP');
  const [editSimNumber, setEditSimNumber] = useState('');
  const [editSimOperator, setEditSimOperator] = useState<'Maroc Telecom' | 'Orange Maroc' | 'inwi'>('Maroc Telecom');
  const [editFirmware, setEditFirmware] = useState('');
  const [editStatus, setEditStatus] = useState<TrackerStatus>('online');
  const [editVehicleId, setEditVehicleId] = useState('');

  const canManageTrackers = currentRole === 'admin';

  // Vehicles without trackers or currently bound to the tracker being manipulated
  const unassignedVehicles = vehicles.filter((v) => !v.trackerId);

  // Filter trackers
  const filteredTrackers = trackers.filter((tr) => {
    const boundVehicle = vehicles.find((v) => v.id === tr.vehicleId || v.trackerId === tr.id);
    const isBound = !!tr.vehicleId || !!boundVehicle;

    const matchesSearch =
      tr.imei.includes(searchQuery) ||
      tr.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tr.simNumber.includes(searchQuery) ||
      (boundVehicle?.plate.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (boundVehicle?.brand.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);

    const matchesOperator = operatorFilter === 'all' || tr.simOperator === operatorFilter;
    const matchesStatus = statusFilter === 'all' || tr.status === statusFilter;
    
    let matchesAssignment = true;
    if (assignmentFilter === 'bound') matchesAssignment = isBound;
    if (assignmentFilter === 'unassigned') matchesAssignment = !isBound;

    return matchesSearch && matchesOperator && matchesStatus && matchesAssignment;
  });

  // KPI Statistics
  const totalTrackersCount = trackers.length;
  const onlineTrackersCount = trackers.filter((t) => t.status === 'online').length;
  const standbyTrackersCount = trackers.filter((t) => t.status === 'standby').length;
  const offlineTrackersCount = trackers.filter((t) => t.status === 'offline').length;
  const boundTrackersCount = trackers.filter((t) => t.vehicleId || vehicles.some((v) => v.trackerId === t.id)).length;
  const inStockTrackersCount = totalTrackersCount - boundTrackersCount;

  const handleOpenAddModal = () => {
    setNewImei(`864201048${Math.floor(100000 + Math.random() * 900000)}`);
    setNewModel('Teltonika FMB920');
    setNewProtocol('Teltonika TCP');
    setNewSimNumber(`+212 6 61 ${Math.floor(10 + Math.random() * 89)} ${Math.floor(10 + Math.random() * 89)} ${Math.floor(10 + Math.random() * 89)}`);
    setNewSimOperator('Maroc Telecom');
    setNewFirmware('03.28.02');
    setInitialVehicleId('');
    setIsAddModalOpen(true);
  };

  const handleCreateTracker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newImei || !newSimNumber) return;

    onAddTracker({
      imei: newImei,
      model: newModel,
      protocol: newProtocol,
      simNumber: newSimNumber,
      simOperator: newSimOperator,
      status: 'online',
      batteryPct: 100,
      satellites: 14,
      lastPing: lang === 'fr' ? "À l'instant" : 'الآن',
      firmwareVersion: newFirmware || '03.28.02',
      vehicleId: initialVehicleId || undefined,
    });

    setIsAddModalOpen(false);
  };

  const handleOpenEditModal = (tracker: Tracker) => {
    setEditingTracker(tracker);
    setEditImei(tracker.imei);
    setEditModel(tracker.model);
    setEditProtocol(tracker.protocol);
    setEditSimNumber(tracker.simNumber);
    setEditSimOperator(tracker.simOperator);
    setEditFirmware(tracker.firmwareVersion);
    setEditStatus(tracker.status);
    
    // Find current bound vehicle
    const boundVeh = vehicles.find((v) => v.id === tracker.vehicleId || v.trackerId === tracker.id);
    setEditVehicleId(boundVeh?.id || '');
  };

  const handleSaveEditTracker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTracker || !editImei) return;

    const updated: Tracker = {
      ...editingTracker,
      imei: editImei,
      model: editModel,
      protocol: editProtocol,
      simNumber: editSimNumber,
      simOperator: editSimOperator,
      firmwareVersion: editFirmware,
      status: editStatus,
      vehicleId: editVehicleId || undefined,
    };

    onUpdateTracker(updated);
    setEditingTracker(null);
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <span>{t.trackersTitle || 'Parc Traceurs & Balises GPS'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar'
              ? `إدارة الأجهزة التخاطرية، شرائح SIM، والربط المباشر مع مركبات الأسطول • ${totalTrackersCount} جهاز مسجل`
              : `Gestion du matériel télématique, cartes SIM opérateurs et affectation directe aux véhicules • ${totalTrackersCount} balises enregistrées`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {onNavigateVehicles && (
            <button
              onClick={onNavigateVehicles}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Car className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'ar' ? 'عرض حظيرة المركبات' : 'Parc Véhicules'}</span>
            </button>
          )}

          {canManageTrackers && (
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-950/20 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addTracker || '+ Enregistrer un Traceur'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Trackers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'إجمالي الأجهزة' : 'Total Traceurs'}</span>
            <Cpu className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {totalTrackersCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'مجهزة ببروتوكولات Teltonika/GT06' : 'Modules GNSS/GSM'}
          </div>
        </div>

        {/* Online Trackers */}
        <div 
          onClick={() => setStatusFilter('online')}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs cursor-pointer hover:border-emerald-500/50 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'متصلة بالشبكة' : 'Connectés en Ligne'}</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {onlineTrackersCount}
            </span>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
              {totalTrackersCount > 0 ? Math.round((onlineTrackersCount / totalTrackersCount) * 100) : 0}%
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'إرسال بيانات حية عبر TCP' : 'Pings Socket TCP actifs'}
          </div>
        </div>

        {/* Bound / Affected Trackers */}
        <div 
          onClick={() => setAssignmentFilter('bound')}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs cursor-pointer hover:border-blue-500/50 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'مرتبطة بمركبات' : 'Affectés aux Véhicules'}</span>
            <Link2 className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">
            {boundTrackersCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'ar' ? 'مثبتة في شاحنات وسيارات' : 'Installés en exploitation'}
          </div>
        </div>

        {/* Available in Stock */}
        <div 
          onClick={() => setAssignmentFilter('unassigned')}
          className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-xs cursor-pointer transition-all ${
            inStockTrackersCount > 0
              ? 'border-purple-300 dark:border-purple-800/80 hover:border-purple-500'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">
            <span>{lang === 'ar' ? 'متاحة في المخزن' : 'En Stock / Disponibles'}</span>
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          </div>
          <div className="text-2xl font-black text-purple-600 dark:text-purple-400 font-mono">
            {inStockTrackersCount}
          </div>
          <div className="text-[11px] text-purple-700 dark:text-purple-400 font-medium mt-1">
            {inStockTrackersCount > 0
              ? (lang === 'ar' ? 'جاهزة للربط فوراً' : 'Prêts pour affectation')
              : (lang === 'ar' ? 'المخزن فارغ' : 'Stock épuisé')}
          </div>
        </div>
      </div>

      {/* Role permission info banner */}
      {!canManageTrackers && (
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {lang === 'fr'
              ? 'Conformément aux directives de sécurité, la gestion du matériel télématique et l\'affectation des boîtiers GPS sont réservées à l\'Administrateur de Flotte.'
              : 'وفقاً لضوابط السلامة وحوكمة الأسطول، فإن إدارة الأجهزة التخاطرية وربط Boîtiers بالمركبات من الصلاحيات الحصرية للمدير العام.'}
          </span>
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث برقم IMEI، الطراز، رقم SIM، أو لوحة المركبة...' : 'Rechercher par IMEI, modèle, N° SIM, ou plaque véhicule...'}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl ps-9 pe-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <button
            onClick={() => {
              setAssignmentFilter('all');
              setStatusFilter('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              assignmentFilter === 'all' && statusFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {lang === 'ar' ? 'الكل' : 'Tous'} ({trackers.length})
          </button>

          <button
            onClick={() => setAssignmentFilter('bound')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              assignmentFilter === 'bound'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'مرتبطة بمركبة' : 'Affectés'}</span>
            <span className="text-[10px] font-mono font-bold">({boundTrackersCount})</span>
          </button>

          <button
            onClick={() => setAssignmentFilter('unassigned')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              assignmentFilter === 'unassigned'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-purple-500" />
            <span>{lang === 'ar' ? 'في المخزن' : 'En Stock'}</span>
            <span className="text-[10px] font-mono font-bold">({inStockTrackersCount})</span>
          </button>

          <button
            onClick={() => setStatusFilter(statusFilter === 'online' ? 'all' : 'online')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              statusFilter === 'online'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{lang === 'ar' ? 'متصل (Online)' : 'En Ligne'}</span>
            <span className="text-[10px] font-mono font-bold">({onlineTrackersCount})</span>
          </button>
        </div>

        {/* Operator Select */}
        <div className="flex items-center gap-2">
          <select
            value={operatorFilter}
            onChange={(e) => setOperatorFilter(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">{lang === 'fr' ? 'Tous les opérateurs SIM' : 'جميع شبكات الاتصال'}</option>
            <option value="Maroc Telecom">Maroc Telecom (IAM)</option>
            <option value="Orange Maroc">Orange Maroc</option>
            <option value="inwi">inwi</option>
          </select>
        </div>
      </div>

      {/* Trackers Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50/80 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3.5 text-start">{t.trackerImei || 'Numéro IMEI'}</th>
                <th className="px-4 py-3.5 text-start">{t.trackerModel || 'Modèle Matériel'}</th>
                <th className="px-4 py-3.5 text-start">{t.trackerProtocol || 'Protocole'}</th>
                <th className="px-4 py-3.5 text-start">{t.trackerSim || 'SIM & Opérateur'}</th>
                <th className="px-4 py-3.5 text-start">{t.trackerStatus || 'Statut Réseau'}</th>
                <th className="px-4 py-3.5 text-start">{t.trackerBattery || 'Batterie'} / GPS</th>
                <th className="px-4 py-3.5 text-start">
                  <div className="flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{lang === 'ar' ? 'المركبة المقترنة (Affectation)' : 'Véhicule Associé (Affectation)'}</span>
                  </div>
                </th>
                <th className="px-4 py-3.5 text-end">{t.actions || 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredTrackers.map((tr) => {
                const boundVehicle = vehicles.find((v) => v.id === tr.vehicleId || v.trackerId === tr.id);

                return (
                  <tr key={tr.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group">
                    {/* IMEI */}
                    <td className="px-4 py-3.5 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          <Cpu className="w-3.5 h-3.5" />
                        </span>
                        <span>{tr.imei}</span>
                      </div>
                    </td>

                    {/* Model */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white text-xs">{tr.model}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">FW: {tr.firmwareVersion}</div>
                    </td>

                    {/* Protocol */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-semibold">
                        {tr.protocol}
                      </span>
                    </td>

                    {/* SIM Number & Operator */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-mono font-medium text-slate-900 dark:text-white text-xs">{tr.simNumber}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{tr.simOperator}</span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            tr.status === 'online'
                              ? 'bg-emerald-500 animate-pulse'
                              : tr.status === 'standby'
                              ? 'bg-amber-400'
                              : 'bg-rose-500'
                          }`}
                        />
                        <span className="capitalize font-bold text-xs">
                          {tr.status === 'online' && (t.trackerStatusOnline || 'En Ligne')}
                          {tr.status === 'standby' && (t.trackerStatusStandby || 'En Veille')}
                          {tr.status === 'offline' && (t.trackerStatusOffline || 'Hors Ligne')}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Ping: {tr.lastPing}</div>
                    </td>

                    {/* Battery & Satellites */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300 font-semibold">
                          <BatteryCharging className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{tr.batteryPct}%</span>
                        </div>
                        <div className="flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300">
                          <Signal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          <span>{tr.satellites} sat.</span>
                        </div>
                      </div>
                    </td>

                    {/* Associated Vehicle (Tracker affected to Vehicle) */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {boundVehicle ? (
                        <div className="flex items-center justify-between gap-2 p-1.5 pe-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 max-w-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-slate-900 dark:text-white px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs shadow-2xs">
                              {boundVehicle.plate}
                            </span>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold truncate">
                              {boundVehicle.brand} {boundVehicle.model}
                            </div>
                          </div>

                          {canManageTrackers && (
                            <button
                              onClick={() => onUnbindTracker(tr.id)}
                              className="p-1 rounded-lg text-rose-600 hover:text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                              title={lang === 'ar' ? 'فصل هذا الجهاز عن المركبة' : 'Délier ce boîtier du véhicule'}
                            >
                              <Unlink className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/80 text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                            <span>{lang === 'ar' ? 'في المخزن (غير مقترن)' : 'En Stock (Non affecté)'}</span>
                          </span>

                          {canManageTrackers && (
                            <button
                              onClick={() => {
                                setBindingModalTracker(tr);
                                setSelectedVehicleForBinding(unassignedVehicles[0]?.id || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer"
                              title={lang === 'ar' ? 'ربط هذا الجهاز بمركبة' : 'Affecter ce boîtier à un véhicule'}
                            >
                              <Link2 className="w-3 h-3" />
                              <span>{lang === 'ar' ? 'ربط بمركبة' : 'Affecter'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Actions Column (CRUD: Edit, Delete, Bind/Unbind) */}
                    <td className="px-4 py-3.5 text-end whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {canManageTrackers && (
                          <>
                            {/* Edit Tracker */}
                            <button
                              onClick={() => handleOpenEditModal(tr)}
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                              title={lang === 'ar' ? 'تعديل بيانات الجهاز' : 'Modifier les paramètres du traceur'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Tracker */}
                            <button
                              onClick={() => setDeletingTracker(tr)}
                              className="p-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                              title={lang === 'ar' ? 'حذف الجهاز من النظام' : 'Supprimer définitivement le boîtier'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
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

      {/* MODAL 1: Create New Tracker (with Optional Immediate Vehicle Affection) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'تسجيل جهاز تتبع جديد' : 'Enregistrer un Nouveau Traceur'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? 'إضافة جهاز تتبع GPS إلى مخزن الحظيرة' : 'Ajout d\'un boîtier télématique à l\'inventaire'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTracker} className="space-y-3.5 max-h-[75vh] overflow-y-auto pe-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'رقم التسلسل IMEI (15 رقماً) *' : 'Numéro IMEI (15 chiffres) *'}
                </label>
                <input
                  type="text"
                  required
                  value={newImei}
                  onChange={(e) => setNewImei(e.target.value)}
                  placeholder="864201048921099"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'طراز الجهاز' : 'Modèle Matériel'}
                  </label>
                  <select
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Teltonika FMB920">Teltonika FMB920 (2G)</option>
                    <option value="Teltonika FMC130">Teltonika FMC130 (4G LTE)</option>
                    <option value="Teltonika FMB640">Teltonika FMB640 (Heavy Truck)</option>
                    <option value="Concox GT06N">Concox GT06N / WeTrack2</option>
                    <option value="Queclink GV300">Queclink GV300</option>
                    <option value="Ruptela Trace5">Ruptela Trace5</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'البروتوكول' : 'Protocole'}
                  </label>
                  <select
                    value={newProtocol}
                    onChange={(e) => setNewProtocol(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Teltonika TCP">Teltonika TCP Binary</option>
                    <option value="GT06 / Concox">GT06 / Concox ASCII</option>
                    <option value="Queclink">Queclink UDP</option>
                    <option value="Ruptela">Ruptela Protocol</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'رقم شريحة SIM *' : 'N° Carte SIM *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newSimNumber}
                    onChange={(e) => setNewSimNumber(e.target.value)}
                    placeholder="+212 6 61 00 11 22"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'الشبكة' : 'Opérateur'}
                  </label>
                  <select
                    value={newSimOperator}
                    onChange={(e) => setNewSimOperator(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Maroc Telecom">Maroc Telecom (IAM)</option>
                    <option value="Orange Maroc">Orange Maroc</option>
                    <option value="inwi">inwi</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'إصدار البرنامج الثابت (Firmware)' : 'Version Firmware'}
                </label>
                <input
                  type="text"
                  value={newFirmware}
                  onChange={(e) => setNewFirmware(e.target.value)}
                  placeholder="03.28.02"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              {/* Optional: Immediate vehicle affection upon registration */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1.5">
                <label className="block text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'ar' ? 'ربط فوري بمركبة (اختياري)' : 'Affectation immédiate à un véhicule (Optionnel)'}</span>
                </label>
                <select
                  value={initialVehicleId}
                  onChange={(e) => setInitialVehicleId(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">{lang === 'ar' ? '-- ترك الجهاز في المخزن كاحتياط --' : '-- Laisser en stock disponible --'}</option>
                  {unassignedVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} ({v.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {t.cancel || 'Annuler'}
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'حفظ الجهاز' : 'Enregistrer le traceur'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Tracker Properties (Update CRUD) */}
      {editingTracker && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'تعديل بيانات جهاز التتبع' : 'Modifier le Boîtier Télématique'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    IMEI: {editingTracker.imei}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditingTracker(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditTracker} className="space-y-3.5 max-h-[75vh] overflow-y-auto pe-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'رقم التسلسل IMEI *' : 'Numéro IMEI *'}
                </label>
                <input
                  type="text"
                  required
                  value={editImei}
                  onChange={(e) => setEditImei(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'الطراز' : 'Modèle'}
                  </label>
                  <select
                    value={editModel}
                    onChange={(e) => setEditModel(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Teltonika FMB920">Teltonika FMB920 (2G)</option>
                    <option value="Teltonika FMC130">Teltonika FMC130 (4G LTE)</option>
                    <option value="Teltonika FMB640">Teltonika FMB640 (Heavy Truck)</option>
                    <option value="Concox GT06N">Concox GT06N / WeTrack2</option>
                    <option value="Queclink GV300">Queclink GV300</option>
                    <option value="Ruptela Trace5">Ruptela Trace5</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'البروتوكول' : 'Protocole'}
                  </label>
                  <select
                    value={editProtocol}
                    onChange={(e) => setEditProtocol(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Teltonika TCP">Teltonika TCP Binary</option>
                    <option value="GT06 / Concox">GT06 / Concox ASCII</option>
                    <option value="Queclink">Queclink UDP</option>
                    <option value="Ruptela">Ruptela Protocol</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'رقم SIM *' : 'Numéro SIM *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editSimNumber}
                    onChange={(e) => setEditSimNumber(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'الشبكة' : 'Opérateur'}
                  </label>
                  <select
                    value={editSimOperator}
                    onChange={(e) => setEditSimOperator(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Maroc Telecom">Maroc Telecom (IAM)</option>
                    <option value="Orange Maroc">Orange Maroc</option>
                    <option value="inwi">inwi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'حالة الاتصال' : 'Statut Réseau'}
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TrackerStatus)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="online">En Ligne (Online)</option>
                    <option value="standby">En Veille (Standby)</option>
                    <option value="offline">Hors Ligne (Offline)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {lang === 'ar' ? 'إصدار Firmware' : 'Version Firmware'}
                  </label>
                  <input
                    type="text"
                    value={editFirmware}
                    onChange={(e) => setEditFirmware(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Change Affected Vehicle */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-blue-500" />
                  <span>{lang === 'ar' ? 'المركبة المقترنة بهذا الجهاز' : 'Véhicule associé à ce traceur'}</span>
                </label>
                <select
                  value={editVehicleId}
                  onChange={(e) => setEditVehicleId(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">{lang === 'ar' ? '-- بدون مركبة (وضع الجهاز في المخزن) --' : '-- Aucun véhicule (Mettre en stock) --'}</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} ({v.department}) {v.trackerId && v.trackerId !== editingTracker.id ? '⚠️ [Remplacement]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTracker(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  {t.cancel || 'Annuler'}
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'حفظ التغييرات' : 'Enregistrer les modifications'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Affect Tracker to Vehicle Modal */}
      {bindingModalTracker && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Link2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  {lang === 'ar' ? `ربط الجهاز ${bindingModalTracker.imei}` : `Affecter le Boîtier ${bindingModalTracker.imei}`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {bindingModalTracker.model} • {bindingModalTracker.simOperator} ({bindingModalTracker.simNumber})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
              {lang === 'ar' 
                ? 'اختر مركبة من الأسطول غير مجهزة لربط هذا الجهاز بها والبدء باستقبال الإحداثيات المباشرة:' 
                : 'Sélectionnez un véhicule disponible dans le parc pour lui affecter ce boîtier télématique et démarrer la transmission GPS :'}
            </p>

            {unassignedVehicles.length === 0 ? (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs mb-4">
                {lang === 'ar' 
                  ? 'جميع مركبات الأسطول مرتبطة بالفعل بأجهزة تتبع GPS نشطة.' 
                  : 'Tous les véhicules de la flotte sont déjà équipés d\'un traceur GPS.'}
              </div>
            ) : (
              <div className="space-y-4 mb-4">
                <select
                  value={selectedVehicleForBinding}
                  onChange={(e) => setSelectedVehicleForBinding(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {unassignedVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} ({v.department})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBindingModalTracker(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {t.cancel || 'Annuler'}
              </button>

              {unassignedVehicles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const targetVehId = selectedVehicleForBinding || unassignedVehicles[0].id;
                    onBindTracker(bindingModalTracker.id, targetVehId);
                    setBindingModalTracker(null);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تأكيد الربط' : 'Confirmer l\'affectation'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Delete Tracker Confirmation (Delete CRUD) */}
      {deletingTracker && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-black text-base text-slate-900 dark:text-white text-center mb-1">
              {lang === 'ar' ? 'تأكيد حذف جهاز التتبع' : 'Supprimer le boîtier télématique ?'}
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mb-4 leading-relaxed">
              {lang === 'ar'
                ? `هل أنت متأكد من حذف الجهاز ${deletingTracker.model} (IMEI: ${deletingTracker.imei})؟ سيتم فك ارتباطه فورياً عن أي مركبة مرتبطة.`
                : `Êtes-vous certain de vouloir supprimer le boîtier ${deletingTracker.model} (IMEI : ${deletingTracker.imei}) ? S'il est actuellement affecté à un véhicule, la liaison sera immédiatement retirée.`}
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingTracker(null)}
                className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {t.cancel || 'Annuler'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTracker(deletingTracker.id);
                  setDeletingTracker(null);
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
