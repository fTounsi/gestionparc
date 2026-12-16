import React, { useState, useMemo } from 'react';
import { 
  UserCheck, 
  Search, 
  Filter, 
  Plus, 
  Car, 
  Clock, 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  Gauge, 
  Fuel, 
  Phone, 
  Calendar, 
  Award, 
  Download, 
  Check, 
  X, 
  ChevronRight, 
  ArrowUpDown, 
  LayoutGrid, 
  Table as TableIcon, 
  Trophy, 
  Leaf, 
  Activity, 
  UserPlus, 
  FileText, 
  Edit3, 
  Unlink, 
  Link2,
  AlertCircle,
  Eye,
  CheckCircle2,
  Zap,
  Info,
  Star
} from 'lucide-react';
import { Driver, Vehicle, DriverAward, AlertNotification } from '../../types/fleet';
import { Language, translations } from '../../i18n/translations';
import {
  DEPARTMENT_DIVISIONS_MAP,
  getDivisionsForDepartment,
  getDefaultDivisionForDepartment,
  getDriverAssignedVehicleIds,
} from '../../utils/fleetOrganization';

interface DriverManagementViewProps {
  drivers: Driver[];
  vehicles: Vehicle[];
  alerts?: AlertNotification[];
  lang: Language;
  currentAward?: DriverAward | null;
  onAssignDriver: (driverId: string, vehicleId?: string) => void;
  onAssignDriverVehicles?: (driverId: string, vehicleIds: string[], activeVehicleId?: string) => void;
  onAddDriver: (driver: Driver) => void;
  onUpdateDriver: (driver: Driver) => void;
}

type ViewMode = 'grid' | 'table' | 'ranking';
type StatusFilter = 'all' | 'driving' | 'on_break' | 'rest' | 'off_duty' | 'unassigned';

export const DriverManagementView: React.FC<DriverManagementViewProps> = ({
  drivers,
  vehicles,
  lang,
  currentAward,
  onAssignDriver,
  onAssignDriverVehicles,
  onAddDriver,
  onUpdateDriver,
}) => {
  const t = translations[lang];

  // Filters & State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedDivision, setSelectedDivision] = useState('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Modals state
  const [assigningDriver, setAssigningDriver] = useState<Driver | null>(null);
  const [modalSelectedVehicleIds, setModalSelectedVehicleIds] = useState<string[]>([]);
  const [modalActiveVehicleId, setModalActiveVehicleId] = useState<string | undefined>(undefined);
  const [modalVehicleSearch, setModalVehicleSearch] = useState('');
  const [inspectingDriver, setInspectingDriver] = useState<Driver | null>(null);
  const [isAddDriverOpen, setIsAddDriverOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New Driver Form State
  const [formData, setFormData] = useState<Partial<Driver>>({
    name: '',
    cin: '',
    phone: '+212 6 ',
    licenseNumber: 'MA-',
    licenseCategory: 'B, C, EC',
    licenseExpiry: '2028-12-31',
    medicalCheckupDate: '2026-06-30',
    department: 'Direction Flotte Poids Lourds',
    division: getDefaultDivisionForDepartment('Direction Flotte Poids Lourds'),
    status: 'off_duty',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const openAssignModal = (driver: Driver) => {
    const ids = getDriverAssignedVehicleIds(driver);
    setAssigningDriver(driver);
    setModalSelectedVehicleIds(ids);
    setModalActiveVehicleId(
      driver.assignedVehicleId && ids.includes(driver.assignedVehicleId)
        ? driver.assignedVehicleId
        : ids[0]
    );
    setModalVehicleSearch('');
  };

  const getAssignedVehiclesForDriver = (driver: Driver) => {
    const ids = getDriverAssignedVehicleIds(driver);
    const list = vehicles.filter((v) => ids.includes(v.id));
    const active =
      list.find((v) => v.id === driver.assignedVehicleId) || list[0];
    return { ids, list, active };
  };

  // Unique departments & divisions for filters
  const departments = useMemo(() => {
    const set = new Set(drivers.map((d) => d.department));
    return ['all', ...Array.from(set)];
  }, [drivers]);

  const availableDivisions = useMemo(() => {
    const divSet = new Set<string>();
    if (selectedDepartment !== 'all') {
      getDivisionsForDepartment(selectedDepartment).forEach((d) => divSet.add(d));
    }
    drivers
      .filter((d) => selectedDepartment === 'all' || d.department === selectedDepartment)
      .forEach((d) => {
        if (d.division) divSet.add(d.division);
      });
    return ['all', ...Array.from(divSet)];
  }, [drivers, selectedDepartment]);

  // KPIs
  const totalDrivers = drivers.length;
  const assignedDriversCount = drivers.filter((d) => getDriverAssignedVehicleIds(d).length > 0).length;
  const activeDrivingCount = drivers.filter((d) => d.status === 'driving').length;
  const onBreakCount = drivers.filter((d) => d.status === 'on_break' || d.status === 'rest').length;
  const avgEcoScore = Math.round(drivers.reduce((acc, d) => acc + d.ecoScore, 0) / (totalDrivers || 1));
  const complianceRiskCount = drivers.filter((d) => d.complianceStatus !== 'compliant').length;

  // Filtered drivers
  const filteredDrivers = useMemo(() => {
    return drivers.filter((driver) => {
      const assignedIds = getDriverAssignedVehicleIds(driver);

      // Status filter
      if (statusFilter === 'unassigned' && assignedIds.length > 0) return false;
      if (statusFilter !== 'all' && statusFilter !== 'unassigned' && driver.status !== statusFilter) return false;

      // Department & Division filters
      if (selectedDepartment !== 'all' && driver.department !== selectedDepartment) return false;
      const driverDiv = driver.division || getDefaultDivisionForDepartment(driver.department);
      if (selectedDivision !== 'all' && driverDiv !== selectedDivision) return false;

      // Search query
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const assignedVehs = vehicles.filter((v) => assignedIds.includes(v.id));

      return (
        driver.name.toLowerCase().includes(q) ||
        driver.cin.toLowerCase().includes(q) ||
        driver.licenseNumber.toLowerCase().includes(q) ||
        driver.phone.includes(q) ||
        driver.department.toLowerCase().includes(q) ||
        driverDiv.toLowerCase().includes(q) ||
        assignedVehs.some(
          (v) =>
            v.plate.toLowerCase().includes(q) ||
            v.plateCode.toLowerCase().includes(q) ||
            v.brand.toLowerCase().includes(q)
        )
      );
    });
  }, [drivers, vehicles, statusFilter, selectedDepartment, selectedDivision, searchQuery]);

  // Ranked drivers for leaderboard view
  const rankedDrivers = useMemo(() => {
    return [...drivers].sort((a, b) => b.ecoScore - a.ecoScore);
  }, [drivers]);

  // Helper format minutes to hours and minutes (e.g. 285 min -> "4h 45m")
  const formatMinutes = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs}h ${mins.toString().padStart(2, '0')}m`;
  };

  // Export drivers timesheet & performance CSV
  const handleExportCSV = () => {
    const headers = [
      'Nom du Chauffeur',
      'CIN',
      'Telephone',
      'Departement',
      'Division',
      'Permis',
      'Categories',
      'Vehicule Actif',
      'Tous Vehicules Affectes',
      'Statut Actuel',
      'Heures Conduite Jour',
      'Heures Conduite Semaine',
      'Score Eco',
      'Score Securite',
      'Conso Moy (L/100km)',
      'Freinages Brusques',
      'Exces Vitesse',
      'Conformite RSE',
    ];

    const rows = drivers.map((d) => {
      const { list, active } = getAssignedVehiclesForDriver(d);
      const allPlates = list.map((veh) => veh.plateCode).join(' | ');
      return [
        `"${d.name}"`,
        `"${d.cin}"`,
        `"${d.phone}"`,
        `"${d.department}"`,
        `"${d.division || getDefaultDivisionForDepartment(d.department)}"`,
        `"${d.licenseNumber}"`,
        `"${d.licenseCategory}"`,
        `"${active ? active.plateCode : 'Aucun'}"`,
        `"${allPlates || 'Aucun'}"`,
        `"${d.status}"`,
        `"${formatMinutes(d.drivingHoursTodayMinutes)}"`,
        `"${formatMinutes(d.weeklyDrivingHoursMinutes)}"`,
        d.ecoScore,
        d.safetyScore,
        d.fuelEfficiencyL100km,
        d.harshBrakingCount,
        d.speedingIncidentsCount,
        `"${d.complianceStatus}"`,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `FlotteMaestro_Chauffeurs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(lang === 'ar' ? 'تم تصدير سجل أداء السائقين بنجاح' : 'Feuille d\'heures et performances exportée en CSV');
  };

  // Submit Add or Edit Driver Form
  const handleSubmitDriverForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.cin) {
      return;
    }

    const dept = formData.department || 'Direction Flotte Poids Lourds';
    const div = formData.division || getDefaultDivisionForDepartment(dept);
    const formVehIds = Array.from(
      new Set([
        ...(Array.isArray(formData.assignedVehicleIds) ? formData.assignedVehicleIds : []),
        ...(formData.assignedVehicleId ? [formData.assignedVehicleId] : []),
      ])
    );
    const primaryVehId =
      formData.assignedVehicleId && formVehIds.includes(formData.assignedVehicleId)
        ? formData.assignedVehicleId
        : formVehIds[0];

    if (editingDriver) {
      const updated: Driver = {
        ...editingDriver,
        ...(formData as Driver),
        department: dept,
        division: div,
        assignedVehicleIds: formVehIds,
        assignedVehicleId: primaryVehId,
      };
      onUpdateDriver(updated);
      if (onAssignDriverVehicles) {
        onAssignDriverVehicles(updated.id, formVehIds, primaryVehId);
      } else if (primaryVehId !== editingDriver.assignedVehicleId) {
        onAssignDriver(updated.id, primaryVehId);
      }
      showToast(lang === 'ar' ? 'تم تحديث بيانات السائق بنجاح' : 'Profil chauffeur mis à jour');
      setEditingDriver(null);
    } else {
      const newDriver: Driver = {
        id: `drv-${Date.now()}`,
        name: formData.name || '',
        cin: formData.cin || '',
        phone: formData.phone || '+212 6 ',
        licenseNumber: formData.licenseNumber || 'MA-100000',
        licenseCategory: formData.licenseCategory || 'B, C',
        licenseExpiry: formData.licenseExpiry || '2028-12-31',
        medicalCheckupDate: formData.medicalCheckupDate || '2026-12-31',
        status: (formData.status as any) || 'off_duty',
        department: dept,
        division: div,
        assignedVehicleId: primaryVehId,
        assignedVehicleIds: formVehIds,
        ecoScore: 85,
        safetyScore: 88,
        fuelEfficiencyL100km: 28.5,
        harshBrakingCount: 0,
        rapidAccelCount: 0,
        speedingIncidentsCount: 0,
        totalDistanceKm: 0,
        ranking: drivers.length + 1,
        drivingHoursTodayMinutes: 0,
        maxDailyHoursMinutes: 540,
        weeklyDrivingHoursMinutes: 0,
        maxWeeklyHoursMinutes: 2640,
        currentShiftStartedAt: '--:--',
        continuousDrivingMinutes: 0,
        restHoursTodayMinutes: 0,
        nightDrivingMinutes: 0,
        complianceStatus: 'compliant',
      };

      onAddDriver(newDriver);
      if (formVehIds.length > 0) {
        if (onAssignDriverVehicles) {
          onAssignDriverVehicles(newDriver.id, formVehIds, primaryVehId);
        } else if (primaryVehId) {
          onAssignDriver(newDriver.id, primaryVehId);
        }
      }
      showToast(lang === 'ar' ? 'تم تسجيل السائق الجديد في الأسطول' : 'Nouveau chauffeur enregistré avec succès');
      setIsAddDriverOpen(false);
    }

    setFormData({
      name: '',
      cin: '',
      phone: '+212 6 ',
      licenseNumber: 'MA-',
      licenseCategory: 'B, C, EC',
      licenseExpiry: '2028-12-31',
      medicalCheckupDate: '2026-06-30',
      department: 'Direction Flotte Poids Lourds',
      division: getDefaultDivisionForDepartment('Direction Flotte Poids Lourds'),
      status: 'off_duty',
      assignedVehicleIds: [],
      assignedVehicleId: undefined,
    });
  };

  return (
    <div className="flex-1 flex flex-col p-4 md:p-6 space-y-5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-y-auto transition-colors">
      
      {/* Toast Alert Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                {lang === 'ar' ? 'إدارة السائقين والأداء المهني' : 'Gestion des Chauffeurs & Temps de Service'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'تعيين المركبات، مراقبة ساعات السياقة القانونية (RSE) وتتبع مؤشرات الأداء والسلامة'
                  : 'Affectations aux véhicules, conformité des heures de conduite (RSE), et écoconduite'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons: Add Driver & Export */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>{lang === 'ar' ? 'تصدير السجل (CSV)' : 'Exporter Feuille RSE'}</span>
          </button>

          <button
            onClick={() => {
              setEditingDriver(null);
              setIsAddDriverOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/30 transition-transform active:scale-95 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{lang === 'ar' ? '+ إضافة سائق جديد' : '+ Nouveau Chauffeur'}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {/* KPI 1: Total Drivers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{lang === 'ar' ? 'إجمالي السائقين' : 'Effectif Chauffeurs'}</span>
            <UserCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {totalDrivers}
          </div>
          <div className="text-[11px] text-slate-400">
            {assignedDriversCount} {lang === 'ar' ? 'مع مركبة مخصصة' : 'affectés aux véhicules'}
          </div>
        </div>

        {/* KPI 2: Active Driving Now */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{lang === 'ar' ? 'في حالة قيادة' : 'En Mission / Au Volant'}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            {activeDrivingCount}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
            <Activity className="w-3 h-3" />
            <span>{Math.round((activeDrivingCount / (totalDrivers || 1)) * 100)}% de disponibilité</span>
          </div>
        </div>

        {/* KPI 3: On Break / Rest */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{lang === 'ar' ? 'في استراحة / راحة' : 'En Pause / Repos'}</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
            {onBreakCount}
          </div>
          <div className="text-[11px] text-slate-400">
            {lang === 'ar' ? 'التوقفات الإلزامية محترمة' : 'Pauses réglementaires 45m'}
          </div>
        </div>

        {/* KPI 4: Fleet Eco-Score */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{lang === 'ar' ? 'مؤشر السياقة الاقتصادية' : 'Éco-Score Moyen Flotte'}</span>
            <Leaf className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white flex items-baseline gap-1">
            <span>{avgEcoScore}</span>
            <span className="text-xs text-slate-400 font-normal">/ 100</span>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            {lang === 'ar' ? 'مستوى متميز (اقتصاد 8.4% وقود)' : 'Niveau Exemplaire (-8.4% carburant)'}
          </div>
        </div>

        {/* KPI 5: Hours Compliance Risk */}
        <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{lang === 'ar' ? 'تنبيهات الإرهاق / RSE' : 'Alertes Amplitude RSE'}</span>
            <ShieldAlert className={`w-4 h-4 ${complianceRiskCount > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-2xl font-black font-mono text-amber-500">
            {complianceRiskCount}
          </div>
          <div className="text-[11px] text-slate-400">
            {complianceRiskCount > 0
              ? (lang === 'ar' ? 'سائق يقترب من حد 4h30 متصلة' : '1 conducteur approche 4h30 continu')
              : (lang === 'ar' ? 'جميع السائقين في نطاق آمن' : '100% conformes aux plafonds')}
          </div>
        </div>
      </div>

      {/* Control Bar: Search, Filters & View Toggle */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
        
        {/* Left: Search input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالاسم، رقم CIN، رقم اللوحة...' : 'Rechercher par nom, CIN, permis, immatriculation...'}
            className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500 text-slate-900 dark:text-slate-100 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Center: Status Tabs & Department Filter */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status filters */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'الكل' : 'Tous'} ({drivers.length})
            </button>
            <button
              onClick={() => setStatusFilter('driving')}
              className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                statusFilter === 'driving'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{lang === 'ar' ? 'في سياقة' : 'En route'} ({activeDrivingCount})</span>
            </button>
            <button
              onClick={() => setStatusFilter('on_break')}
              className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                statusFilter === 'on_break'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{lang === 'ar' ? 'في استراحة' : 'En pause'}</span>
            </button>
            <button
              onClick={() => setStatusFilter('unassigned')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'unassigned'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'ar' ? 'احتياطي (بدون مركبة)' : 'Réserve'}
            </button>
          </div>

          {/* Department Dropdown */}
          <select
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              setSelectedDivision('all');
            }}
            className="px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
          >
            <option value="all">{lang === 'ar' ? 'جميع الإدارات' : 'Tous les départements'}</option>
            {departments.filter((d) => d !== 'all').map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          {/* Division Dropdown (cascading) */}
          <select
            value={selectedDivision}
            onChange={(e) => setSelectedDivision(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 outline-none cursor-pointer"
          >
            <option value="all">{lang === 'ar' ? 'جميع الأقسام الفرعية' : 'Toutes les divisions'}</option>
            {availableDivisions.filter((div) => div !== 'all').map((div) => (
              <option key={div} value={div}>{div}</option>
            ))}
          </select>
        </div>

        {/* Right: View Mode Toggle */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('grid')}
            title="Vue Cartes Conducteurs"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('table')}
            title="Vue Tableau & Feuilles d'Heures"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <TableIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('ranking')}
            title="Palmarès Éco-Conduite & Sécurité"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'ranking'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ==============================================================
          VIEW 1: GRID VIEW (Rich Driver Cards with Telemetry & Hours)
         ============================================================== */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDrivers.map((driver) => {
            const { list: assignedVehiclesList, active: assignedVehicle } = getAssignedVehiclesForDriver(driver);
            const secondaryVehicles = assignedVehiclesList.filter((v) => v.id !== assignedVehicle?.id);
            const isDriving = driver.status === 'driving';
            const isOnBreak = driver.status === 'on_break';
            const isRest = driver.status === 'rest';
            const isCurrentAwardWinner = currentAward?.driverId === driver.id;

            // Percentages for driving hours
            const dailyPercent = Math.min(100, Math.round((driver.drivingHoursTodayMinutes / driver.maxDailyHoursMinutes) * 100));

            return (
              <div
                key={driver.id}
                className={`bg-white dark:bg-slate-900 border rounded-3xl p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 ${
                  isCurrentAwardWinner
                    ? 'border-amber-300 dark:border-amber-500/50'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                {/* Top Card: Driver Profile & Status */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold flex items-center justify-center text-sm shadow-md">
                          {driver.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                        </div>
                        <span
                          className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                            isDriving
                              ? 'bg-emerald-500'
                              : isOnBreak
                              ? 'bg-blue-500'
                              : isRest
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                        />
                      </div>

                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white leading-tight flex items-center gap-1.5 flex-wrap">
                          <span>{driver.name}</span>
                          {isCurrentAwardWinner && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 text-[10px] font-bold">
                              <Trophy className="w-3 h-3 text-amber-500" />
                              <span>{lang === 'ar' ? 'سائق الشهر' : 'Chauffeur du mois'}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          CIN: {driver.cin} • Permis {driver.licenseCategory}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">
                          {driver.department}
                          {driver.division ? ` · ${driver.division}` : ''}
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 shrink-0 ${
                        isDriving
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : isOnBreak
                          ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                          : isRest
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-500/15 text-slate-500'
                      }`}
                    >
                      {isDriving
                        ? (lang === 'ar' ? 'يقود الآن' : 'En conduite')
                        : isOnBreak
                        ? (lang === 'ar' ? 'استراحة 45 د' : 'En pause')
                        : isRest
                        ? (lang === 'ar' ? 'راحة يومية' : 'En repos')
                        : (lang === 'ar' ? 'غير مباشر' : 'Hors service')}
                    </span>
                  </div>

                  {/* Assigned Vehicles Section (1-to-Many with Active Vehicle Marker) */}
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5" />
                        <span>
                          {assignedVehiclesList.length > 1
                            ? (lang === 'ar' ? `المركبات المعينة (${assignedVehiclesList.length})` : `Véhicules Affectés (${assignedVehiclesList.length})`)
                            : (lang === 'ar' ? 'المركبة المعينة' : 'Véhicule Affecté')}
                        </span>
                      </span>

                      <button
                        onClick={() => openAssignModal(driver)}
                        className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Link2 className="w-3 h-3" />
                        <span>{assignedVehiclesList.length > 0 ? (lang === 'ar' ? 'تعديل التعيين' : 'Gérer') : (lang === 'ar' ? 'تعيين' : 'Assigner')}</span>
                      </button>
                    </div>

                    {assignedVehicle ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-xs px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white shadow-2xs shrink-0">
                              <Star className="w-3 h-3 text-emerald-500 fill-emerald-500" />
                              {assignedVehicle.plate}
                            </span>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                              {assignedVehicle.brand} {assignedVehicle.model}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              {lang === 'ar' ? 'نشط' : 'Actif'}
                            </span>
                            {assignedVehicle.speedKmH > 0 && (
                              <span className="font-mono text-emerald-500 text-xs font-bold">
                                {assignedVehicle.speedKmH} km/h
                              </span>
                            )}
                          </div>
                        </div>

                        {secondaryVehicles.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                            <span className="text-[10px] text-slate-400 mr-1">
                              {lang === 'ar' ? 'إضافية:' : 'Secondaires:'}
                            </span>
                            {secondaryVehicles.map((sec) => (
                              <span
                                key={sec.id}
                                className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                title={`${sec.brand} ${sec.model} (${sec.department})`}
                              >
                                {sec.plateCode} · {sec.brand}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs text-amber-600 dark:text-amber-400 font-medium">
                        <span>{lang === 'ar' ? 'سائق متاح في الاحتياط' : 'Chauffeur disponible en réserve'}</span>
                        <button
                          onClick={() => openAssignModal(driver)}
                          className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold hover:bg-amber-500/25 cursor-pointer"
                        >
                          + Assigner
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Hours of Operation (Heures de conduite du jour & semaine) */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{lang === 'ar' ? 'ساعات اليوم (حد 9 س)' : 'Heures de vol. aujourd\'hui'}</span>
                      </span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {formatMinutes(driver.drivingHoursTodayMinutes)} <span className="text-[10px] text-slate-400 font-normal">/ 9h00</span>
                      </span>
                    </div>

                    {/* Progress Bar Today */}
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          dailyPercent > 85 ? 'bg-amber-500' : dailyPercent > 95 ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${dailyPercent}%` }}
                      />
                    </div>

                    {/* Continuous driving limit warning */}
                    {driver.continuousDrivingMinutes >= 210 && (
                      <div className="flex items-center gap-1.5 p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                        <span>
                          {lang === 'ar'
                            ? `تنبيه إرهاق: ${formatMinutes(driver.continuousDrivingMinutes)} قيادة متواصلة بدون توقف`
                            : `Alerte RSE : ${formatMinutes(driver.continuousDrivingMinutes)} de conduite continue sans pause`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Performance Indicators Grid */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-center text-xs">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Leaf className="w-3 h-3 text-emerald-500" />
                        <span>Éco-Score</span>
                      </div>
                      <div className="font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
                        {driver.ecoScore} <span className="text-[9px]">/100</span>
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-blue-500" />
                        <span>Sécurité</span>
                      </div>
                      <div className="font-bold text-blue-600 dark:text-blue-400 font-mono mt-0.5">
                        {driver.safetyScore}%
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Fuel className="w-3 h-3 text-purple-500" />
                        <span>Conso Moy</span>
                      </div>
                      <div className="font-bold text-slate-700 dark:text-slate-300 font-mono mt-0.5">
                        {driver.fuelEfficiencyL100km} <span className="text-[9px]">L/100</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-2">
                  <a
                    href={`tel:${driver.phone}`}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    title="Appeler le chauffeur"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="hidden sm:inline">{lang === 'ar' ? 'اتصال' : 'Appeler'}</span>
                  </a>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setInspectingDriver(driver)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'تفاصيل الأداء' : 'Fiche Activité'}</span>
                    </button>
                    
                    <button
                      onClick={() => {
                        setEditingDriver(driver);
                        setFormData({ ...driver });
                      }}
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 cursor-pointer"
                      title="Modifier les informations"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==============================================================
          VIEW 2: TABLE VIEW (Timesheet & Shift Compliance)
         ============================================================== */}
      {viewMode === 'table' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'السائق' : 'Chauffeur'}</th>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'المركبة الحالية' : 'Véhicule Assigné'}</th>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'سياقة اليوم' : 'Conduite Jour (Max 9h)'}</th>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'سياقة الأسبوع' : 'Conduite Semaine (Max 44h)'}</th>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'إيكو-سكور' : 'Éco-Score'}</th>
                  <th className="py-3.5 px-4 font-bold">{lang === 'ar' ? 'مخالفات' : 'Infractions (30j)'}</th>
                  <th className="py-3.5 px-4 font-bold text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDrivers.map((driver) => {
                  const { list: assignedList, active: assignedVehicle } = getAssignedVehiclesForDriver(driver);
                  const extraCount = Math.max(0, assignedList.length - 1);

                  return (
                    <tr key={driver.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      {/* Driver info */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center text-xs">
                            {driver.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span>{driver.name}</span>
                              {currentAward?.driverId === driver.id && (
                                <span title="Chauffeur du mois" className="inline-flex items-center">
                                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              CIN: {driver.cin} • {driver.division || getDefaultDivisionForDepartment(driver.department)}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Assigned vehicles */}
                      <td className="py-3 px-4">
                        {assignedVehicle ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700">
                              <Star className="w-2.5 h-2.5 text-emerald-500 fill-emerald-500" />
                              {assignedVehicle.plate}
                            </span>
                            <span className="text-slate-600 dark:text-slate-400 text-[11px]">
                              {assignedVehicle.brand}
                            </span>
                            {extraCount > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                +{extraCount}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-medium text-[11px]">
                            {lang === 'ar' ? 'غير مسند' : 'Non assigné'}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          driver.status === 'driving'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : driver.status === 'on_break'
                            ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                            : 'bg-slate-500/15 text-slate-500'
                        }`}>
                          {driver.status === 'driving' ? 'En mission' : driver.status === 'on_break' ? 'En pause' : 'Repos'}
                        </span>
                      </td>

                      {/* Driving Hours Today */}
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold">{formatMinutes(driver.drivingHoursTodayMinutes)}</div>
                        <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${(driver.drivingHoursTodayMinutes / driver.maxDailyHoursMinutes) * 100}%` }}
                          />
                        </div>
                      </td>

                      {/* Driving Hours Week */}
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold">{formatMinutes(driver.weeklyDrivingHoursMinutes)}</div>
                        <div className="text-[10px] text-slate-400">{Math.round((driver.weeklyDrivingHoursMinutes / 60))}h / 44h</div>
                      </td>

                      {/* Eco Score */}
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-emerald-500 px-2 py-0.5 rounded-md bg-emerald-500/10">
                          {driver.ecoScore}/100
                        </span>
                      </td>

                      {/* Infractions */}
                      <td className="py-3 px-4 text-[11px]">
                        {driver.harshBrakingCount + driver.speedingIncidentsCount === 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                            <Check className="w-3 h-3" /> 0 anomalie
                          </span>
                        ) : (
                          <span className="text-amber-500 font-medium">
                            {driver.harshBrakingCount} freinages • {driver.speedingIncidentsCount} vitesse
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openAssignModal(driver)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-500 cursor-pointer"
                            title="Gérer les véhicules affectés"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setInspectingDriver(driver)}
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 cursor-pointer"
                            title="Voir la fiche détaillée"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==============================================================
          VIEW 3: LEADERBOARD / PALMARÈS ÉCO-CONDUITE
         ============================================================== */}
      {viewMode === 'ranking' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-800 text-white rounded-3xl p-6 shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-2 text-amber-300 font-bold text-xs uppercase tracking-wider">
                <Trophy className="w-4 h-4" />
                <span>{lang === 'ar' ? 'التصنيف المعتمد للأداء والسلامة' : 'Palmarès National d\'Éco-Conduite & Sécurité'}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-black">
                {lang === 'ar' ? 'أفضل السائقين التزاماً بمعايير السلامة واستهلاك الوقود' : 'Classement & Palmarès des Meilleurs Chauffeurs'}
              </h2>
              <p className="text-xs text-emerald-100 max-w-xl">
                {lang === 'ar'
                  ? 'يتم احتساب الرتبة آلياً بناءً على مستشعرات التسارع الجاذبي، كبح الفرامل المفاجئ، ومتوسط استهلاك اللتر لكل 100 كم'
                  : 'Calcul automatique basé sur les données télématiques : décélérations brusques, vitesse stabilisée et écoconduite'}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center border border-white/20">
              <div className="text-[10px] text-emerald-200 uppercase font-mono">{lang === 'ar' ? 'معدل الأسطول' : 'Score Général'}</div>
              <div className="text-3xl font-black font-mono">{avgEcoScore}/100</div>
              <div className="text-[10px] text-amber-300 font-semibold mt-1">Niveau Éco-Flotte A+</div>
            </div>
          </div>

          {/* Leaderboard Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xs">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {rankedDrivers.map((driver, index) => {
                const isTop3 = index < 3;
                const assignedVehicle = vehicles.find((v) => v.id === driver.assignedVehicleId);

                return (
                  <div
                    key={driver.id}
                    className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      {/* Rank Medal */}
                      <div className="w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0">
                        {index === 0 ? (
                          <div className="w-9 h-9 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md">
                            🥇 1
                          </div>
                        ) : index === 1 ? (
                          <div className="w-9 h-9 rounded-2xl bg-slate-300 text-slate-900 flex items-center justify-center font-black shadow-md">
                            🥈 2
                          </div>
                        ) : index === 2 ? (
                          <div className="w-9 h-9 rounded-2xl bg-amber-600 text-white flex items-center justify-center font-black shadow-md">
                            🥉 3
                          </div>
                        ) : (
                          <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono font-bold">
                            #{index + 1}
                          </div>
                        )}
                      </div>

                      {/* Driver details */}
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{driver.name}</span>
                          {isTop3 && (
                            <span className="text-[10px] px-2 py-0.2 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold">
                              {lang === 'ar' ? 'سائق متميز' : 'Éco-Champion'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {driver.department} • Véhicule : {assignedVehicle ? assignedVehicle.plate : 'En réserve'}
                        </div>
                      </div>
                    </div>

                    {/* Stats & Scores */}
                    <div className="flex items-center gap-6">
                      <div className="hidden sm:block text-right">
                        <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'استهلاك الوقود' : 'Conso Moyenne'}</div>
                        <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                          {driver.fuelEfficiencyL100km} L/100km
                        </div>
                      </div>

                      <div className="hidden md:block text-right">
                        <div className="text-[10px] text-slate-400">{lang === 'ar' ? 'سلوك السياقة' : 'Freinages brusques'}</div>
                        <div className="font-mono font-bold text-xs text-emerald-500">
                          {driver.harshBrakingCount} en 30j
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 font-mono">SCORE GLOBAL</div>
                        <div className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                          {driver.ecoScore}/100
                        </div>
                      </div>

                      <button
                        onClick={() => setInspectingDriver(driver)}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                        title="Consulter les détails"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==============================================================
          MODAL 1: MULTI-VEHICLE ASSIGNMENT MODAL (1-to-Many + Active Vehicle)
         ============================================================== */}
      {assigningDriver && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {lang === 'ar' ? 'تخصيص مركبات السائق (مركبة أو أكثر)' : 'Affecter un ou plusieurs Véhicules'}
                  </h3>
                  <div className="text-xs text-slate-500">
                    {assigningDriver.name} (CIN: {assigningDriver.cin}) • {assigningDriver.department}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setAssigningDriver(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active selection summary */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {lang === 'ar'
                    ? `المركبات المختارة: ${modalSelectedVehicleIds.length}`
                    : `Sélection actuelle : ${modalSelectedVehicleIds.length} véhicule(s)`}
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                  {modalActiveVehicleId ? (
                    <>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ★ {lang === 'ar' ? 'النشطة:' : 'Actif :'}
                      </span>{' '}
                      {vehicles.find((v) => v.id === modalActiveVehicleId)?.plateCode} —{' '}
                      {vehicles.find((v) => v.id === modalActiveVehicleId)?.brand}{' '}
                      {vehicles.find((v) => v.id === modalActiveVehicleId)?.model}
                    </>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">
                      {lang === 'ar' ? 'لا توجد مركبة مختارة (وضع الاحتياط)' : 'Aucun véhicule (chauffeur en réserve)'}
                    </span>
                  )}
                </div>
              </div>

              {modalSelectedVehicleIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setModalSelectedVehicleIds([]);
                    setModalActiveVehicleId(undefined);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-500/25 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'مسح الكل' : 'Tout dissocier'}</span>
                </button>
              )}
            </div>

            {/* Search & Vehicle checklist */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'حدد المركبات المخصصة وحدد المركبة النشطة (★):'
                    : 'Cochez les véhicules dédiés et marquez le véhicule actif (★) :'}
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={modalVehicleSearch}
                  onChange={(e) => setModalVehicleSearch(e.target.value)}
                  placeholder={lang === 'ar' ? 'تصفية باللوحة أو الطراز...' : 'Filtrer par plaque, marque, département...'}
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {vehicles
                  .filter((veh) => {
                    if (!modalVehicleSearch.trim()) return true;
                    const q = modalVehicleSearch.toLowerCase();
                    return (
                      veh.plate.toLowerCase().includes(q) ||
                      veh.plateCode.toLowerCase().includes(q) ||
                      veh.brand.toLowerCase().includes(q) ||
                      veh.model.toLowerCase().includes(q) ||
                      veh.department.toLowerCase().includes(q)
                    );
                  })
                  .map((veh) => {
                    const isChecked = modalSelectedVehicleIds.includes(veh.id);
                    const isActivePrimary = modalActiveVehicleId === veh.id;
                    const otherDriver = drivers.find(
                      (d) =>
                        d.id !== assigningDriver.id &&
                        getDriverAssignedVehicleIds(d).includes(veh.id)
                    );

                    const toggleVehicle = () => {
                      if (isChecked) {
                        const next = modalSelectedVehicleIds.filter((id) => id !== veh.id);
                        setModalSelectedVehicleIds(next);
                        if (modalActiveVehicleId === veh.id) {
                          setModalActiveVehicleId(next[0]);
                        }
                      } else {
                        const next = [...modalSelectedVehicleIds, veh.id];
                        setModalSelectedVehicleIds(next);
                        if (!modalActiveVehicleId) {
                          setModalActiveVehicleId(veh.id);
                        }
                      }
                    };

                    return (
                      <div
                        key={veh.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                          isChecked
                            ? 'bg-emerald-500/10 border-emerald-500/50 text-slate-900 dark:text-white'
                            : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-emerald-500/40'
                        }`}
                      >
                        <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={toggleVehicle}
                            className="w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
                          />
                          <div className="font-mono font-bold text-xs px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0">
                            {veh.plateCode}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {veh.brand} {veh.model}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {veh.department}
                              {veh.division ? ` · ${veh.division}` : ''}
                            </div>
                          </div>
                        </label>

                        <div className="flex items-center gap-2 shrink-0">
                          {isChecked ? (
                            <button
                              type="button"
                              onClick={() => setModalActiveVehicleId(veh.id)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                                isActivePrimary
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-500/15 hover:text-emerald-600'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${isActivePrimary ? 'fill-white' : ''}`} />
                              <span>
                                {isActivePrimary
                                  ? (lang === 'ar' ? 'المركبة النشطة' : 'Véhicule Actif')
                                  : (lang === 'ar' ? 'تعيين كنشطة' : 'Définir Actif')}
                              </span>
                            </button>
                          ) : otherDriver ? (
                            <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                              {lang === 'ar' ? `من ${otherDriver.name.split(' ')[0]}` : `Transférer (${otherDriver.name.split(' ')[0]})`}
                            </span>
                          ) : (
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                              {lang === 'ar' ? 'متاح' : 'Disponible'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAssigningDriver(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onAssignDriverVehicles) {
                    onAssignDriverVehicles(
                      assigningDriver.id,
                      modalSelectedVehicleIds,
                      modalActiveVehicleId
                    );
                  } else {
                    onAssignDriver(assigningDriver.id, modalActiveVehicleId);
                  }
                  showToast(
                    modalSelectedVehicleIds.length === 0
                      ? lang === 'ar'
                        ? 'تم إلغاء تعيين المركبات'
                        : `${assigningDriver.name} placé en réserve`
                      : lang === 'ar'
                      ? `تم تحديث تعيين ${modalSelectedVehicleIds.length} مركبة للسائق`
                      : `${modalSelectedVehicleIds.length} véhicule(s) affecté(s) à ${assigningDriver.name}`
                  );
                  setAssigningDriver(null);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar'
                    ? `حفظ التخصيص (${modalSelectedVehicleIds.length})`
                    : `Enregistrer l'affectation (${modalSelectedVehicleIds.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==============================================================
          MODAL 2: INSPECT DRIVER ACTIVITY & TIMESHEET DETAILS
         ============================================================== */}
      {inspectingDriver && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white font-bold flex items-center justify-center text-base shadow-md">
                  {inspectingDriver.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {inspectingDriver.name}
                  </h3>
                  <div className="text-xs text-slate-500 font-mono">
                    CIN: {inspectingDriver.cin} • Tél: {inspectingDriver.phone}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setInspectingDriver(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Metrics Dials */}
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="text-[10px] text-slate-400">Score Éco</div>
                <div className="font-mono font-bold text-base text-emerald-500 mt-0.5">
                  {inspectingDriver.ecoScore}/100
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="text-[10px] text-slate-400">Sécurité</div>
                <div className="font-mono font-bold text-base text-blue-500 mt-0.5">
                  {inspectingDriver.safetyScore}%
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="text-[10px] text-slate-400">Conso Moyenne</div>
                <div className="font-mono font-bold text-base text-purple-500 mt-0.5">
                  {inspectingDriver.fuelEfficiencyL100km} L
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="text-[10px] text-slate-400">Rang Flotte</div>
                <div className="font-mono font-bold text-base text-amber-500 mt-0.5">
                  #{inspectingDriver.ranking}
                </div>
              </div>
            </div>

            {/* Hours of Operation Detail */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-3">
              <div className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Réglementation & Heures de Service (RSE)</span>
                <span className="text-emerald-500 text-[11px] font-bold">Conforme Code de la Route</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-[11px] text-slate-400">Prise de service aujourd'hui :</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {inspectingDriver.currentShiftStartedAt}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-slate-400">Temps de conduite continue :</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatMinutes(inspectingDriver.continuousDrivingMinutes)} (Plafond 4h30)
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-slate-400">Total conduite jour :</div>
                  <div className="font-mono font-bold text-emerald-500">
                    {formatMinutes(inspectingDriver.drivingHoursTodayMinutes)} / 9h00
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-slate-400">Total semaine cumulé :</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatMinutes(inspectingDriver.weeklyDrivingHoursMinutes)} / 44h00
                  </div>
                </div>
              </div>
            </div>

            {/* Infractions & Sensor Events */}
            <div className="space-y-2">
              <div className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Événements Télématiques Relevés (30 derniers jours)
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <div className="text-[10px] text-slate-400">Freinages Brusques</div>
                  <div className="font-mono font-bold text-sm text-amber-500 mt-0.5">
                    {inspectingDriver.harshBrakingCount}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <div className="text-[10px] text-slate-400">Accélérations Vives</div>
                  <div className="font-mono font-bold text-sm text-blue-500 mt-0.5">
                    {inspectingDriver.rapidAccelCount}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <div className="text-[10px] text-slate-400">Excès de Vitesse</div>
                  <div className="font-mono font-bold text-sm text-rose-500 mt-0.5">
                    {inspectingDriver.speedingIncidentsCount}
                  </div>
                </div>
              </div>
            </div>

            {/* License details, Organization & Assigned Vehicles */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Département / Division :</span>
                <span className="font-semibold text-right">
                  {inspectingDriver.department} · {inspectingDriver.division || getDefaultDivisionForDepartment(inspectingDriver.department)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-400 shrink-0">Véhicules Affectés :</span>
                <div className="flex flex-wrap justify-end gap-1">
                  {getAssignedVehiclesForDriver(inspectingDriver).list.length > 0 ? (
                    getAssignedVehiclesForDriver(inspectingDriver).list.map((v) => (
                      <span
                        key={v.id}
                        className={`font-mono px-1.5 py-0.5 rounded text-[10px] border ${
                          v.id === inspectingDriver.assignedVehicleId
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 font-bold'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {v.id === inspectingDriver.assignedVehicleId ? '★ ' : ''}
                        {v.plateCode} ({v.brand})
                      </span>
                    ))
                  ) : (
                    <span className="text-amber-500">Aucun (En réserve)</span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Permis de Conduire :</span>
                <span className="font-mono font-bold">{inspectingDriver.licenseNumber} ({inspectingDriver.licenseCategory})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Validité Permis :</span>
                <span className="font-mono">{inspectingDriver.licenseExpiry}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Dernière Visite Médicale Obligatoire :</span>
                <span className="font-mono text-emerald-500">{inspectingDriver.medicalCheckupDate} (À jour)</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <a
                href={`tel:${inspectingDriver.phone}`}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2"
              >
                <Phone className="w-4 h-4" />
                <span>Appeler {inspectingDriver.name.split(' ')[0]}</span>
              </a>

              <button
                onClick={() => setInspectingDriver(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {lang === 'ar' ? 'إغلاق' : 'Fermer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==============================================================
          MODAL 3: ADD OR EDIT DRIVER MODAL
         ============================================================== */}
      {(isAddDriverOpen || editingDriver) && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitDriverForm}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {editingDriver
                      ? (lang === 'ar' ? 'تعديل بيانات السائق' : 'Modifier le Chauffeur')
                      : (lang === 'ar' ? 'تسجيل سائق جديد في الأسطول' : 'Nouveau Chauffeur de Flotte')}
                  </h3>
                  <div className="text-xs text-slate-500">
                    {lang === 'ar' ? 'المعلومات الشخصية، رخصة السياقة، والمركبة' : 'Identité officielle, permis et affectation'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsAddDriverOpen(false);
                  setEditingDriver(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* Name */}
              <div className="col-span-2">
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'الاسم الكامل للسائق *' : 'Nom & Prénom du Chauffeur *'}
                </label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Youssef El Amrani"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              {/* CIN */}
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'رقم البطاقة الوطنية (CIN) *' : 'Numéro CIN Marocain *'}
                </label>
                <input
                  type="text"
                  required
                  value={formData.cin || ''}
                  onChange={(e) => setFormData({ ...formData, cin: e.target.value })}
                  placeholder="Ex: BK-192834"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500 font-mono font-bold"
                />
              </div>

              {/* Phone */}
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'رقم الهاتف *' : 'Téléphone Professionnel *'}
                </label>
                <input
                  type="text"
                  required
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+212 6..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              {/* License Number */}
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'رقم رخصة السياقة' : 'N° Permis de Conduire'}
                </label>
                <input
                  type="text"
                  value={formData.licenseNumber || ''}
                  onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                  placeholder="MA-092812"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              {/* License Categories */}
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'أصناف الرخصة' : 'Catégories Permis'}
                </label>
                <input
                  type="text"
                  value={formData.licenseCategory || ''}
                  onChange={(e) => setFormData({ ...formData, licenseCategory: e.target.value })}
                  placeholder="B, C, EC"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500"
                />
              </div>

              {/* Department & Cascading Division */}
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'الإدارة / المصلحة' : 'Département'}
                </label>
                <select
                  value={formData.department || ''}
                  onChange={(e) => {
                    const nextDept = e.target.value;
                    setFormData({
                      ...formData,
                      department: nextDept,
                      division: getDefaultDivisionForDepartment(nextDept),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500"
                >
                  {Array.from(
                    new Set([
                      ...Object.keys(DEPARTMENT_DIVISIONS_MAP),
                      ...(formData.department ? [formData.department] : []),
                    ])
                  ).map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'القسم الفرعي' : 'Division'}
                </label>
                <select
                  value={
                    formData.division ||
                    getDefaultDivisionForDepartment(
                      formData.department || 'Direction Flotte Poids Lourds'
                    )
                  }
                  onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500"
                >
                  {getDivisionsForDepartment(
                    formData.department || 'Direction Flotte Poids Lourds'
                  ).map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assigned Primary Vehicle */}
              <div className="col-span-2">
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  {lang === 'ar' ? 'المركبة النشطة الأساسية (يمكن إضافة مركبات أخرى من زر التعيين)' : 'Véhicule Actif Principal (Multi-affectation via bouton Gérer)'}
                </label>
                <select
                  value={formData.assignedVehicleId || ''}
                  onChange={(e) => {
                    const val = e.target.value || undefined;
                    const existing = Array.isArray(formData.assignedVehicleIds)
                      ? formData.assignedVehicleIds
                      : [];
                    setFormData({
                      ...formData,
                      assignedVehicleId: val,
                      assignedVehicleIds: val
                        ? Array.from(new Set([val, ...existing]))
                        : existing,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500 font-mono"
                >
                  <option value="">{lang === 'ar' ? '-- بدون مركبة (في الاحتياط) --' : '-- Aucun (Disponible en réserve) --'}</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} ({v.brand} {v.model})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsAddDriverOpen(false);
                  setEditingDriver(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/30 cursor-pointer"
              >
                {editingDriver ? (lang === 'ar' ? 'حفظ التغييرات' : 'Enregistrer') : (lang === 'ar' ? 'إضافة السائق' : 'Créer le Chauffeur')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
