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
  UserCheck, 
  ShieldAlert,
  Fuel,
  Gauge,
  CheckCircle2,
  Clock,
  Wrench,
  AlertCircle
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
}) => {
  const t = translations[lang];

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);

  // Available trackers (unbound + current vehicle tracker)
  const availableTrackers = allTrackers.filter(
    (tr) => !tr.vehicleId || tr.vehicleId === editingVehicle?.id
  );

  const fleetManagers = users.filter((u) => u.role === 'manager');

  // Filtered vehicles
  const departments = Array.from(new Set(vehicles.map((v) => v.department)));
  const filteredVehicles = vehicles.filter((v) => {
    const matchesSearch =
      v.plate.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.assignedDriver?.name.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);

    const matchesDept = selectedDept === 'all' || v.department === selectedDept;

    return matchesSearch && matchesDept;
  });

  const canCreateVehicle = currentRole === 'admin';
  const canDeleteVehicle = currentRole === 'admin';
  const canBindTracker = currentRole === 'admin';
  const canEditVehicle = currentRole === 'admin' || currentRole === 'manager';

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Car className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>{t.vehiclesTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.vehiclesSubtitle} • {vehicles.length} {lang === 'fr' ? 'véhicules sous votre supervision' : 'مركبات تحت إشرافك'}
          </p>
        </div>

        {canCreateVehicle && (
          <button
            onClick={() => {
              setEditingVehicle(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addVehicle}</span>
          </button>
        )}
      </div>

      {/* Role permission info banner */}
      {currentRole !== 'admin' && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <AlertCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {currentRole === 'manager'
              ? (lang === 'fr'
                  ? 'Mode Gestionnaire : Vous pouvez modifier l\'affectation des conducteurs et planifier les interventions sur vos véhicules.'
                  : 'وضع مدير الأسطول: يمكنك تعيين السائقين وإدارة المهام التشغيلية للمركبات المسندة إليك.')
              : (lang === 'fr'
                  ? 'Mode Observateur : Accès en lecture seule sur vos véhicules autorisés conformément au PRD.'
                  : 'وضع الملاحظ: صلاحيات قراءة واطلاع فقط على المركبات المرخص لك بها وفقاً لدفتر التحملات.')}
          </span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.search}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-9 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full sm:w-auto"
          >
            <option value="all">{lang === 'fr' ? 'Toutes les directions' : 'جميع المديريات'}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Vehicles Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{t.plateNumber}</th>
                <th className="px-4 py-3 text-start">{t.brandModel}</th>
                <th className="px-4 py-3 text-start">{t.department}</th>
                <th className="px-4 py-3 text-start">{t.mapDriver}</th>
                <th className="px-4 py-3 text-start">{t.associatedTracker}</th>
                <th className="px-4 py-3 text-center">{lang === 'fr' ? 'Statut' : 'الحالة'}</th>
                <th className="px-4 py-3 text-end">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredVehicles.map((vehicle) => {
                const boundTracker = allTrackers.find((tr) => tr.id === vehicle.trackerId);
                const isMoving = vehicle.status === 'active' && vehicle.speedKmH > 5;
                const isIdle = vehicle.ignition && vehicle.speedKmH <= 5;

                return (
                  <tr key={vehicle.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Moroccan License Plate */}
                    <td className="px-4 py-3 font-medium whitespace-nowrap">
                      <div className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white text-xs">
                        {vehicle.plate}
                      </div>
                    </td>

                    {/* Brand & Model */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {vehicle.brand} {vehicle.model}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">
                        {vehicle.type} • {vehicle.year}
                      </div>
                    </td>

                    {/* Department */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-slate-700 dark:text-slate-300">{vehicle.department}</span>
                    </td>

                    {/* Assigned Driver */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      {vehicle.assignedDriver ? (
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {vehicle.assignedDriver.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            CIN: {vehicle.assignedDriver.cin}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 italic">{t.unassigned}</span>
                      )}
                    </td>

                    {/* Tracker Status */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      {boundTracker ? (
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${
                            boundTracker.status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                          }`} />
                          <div>
                            <div className="font-mono text-xs text-slate-900 dark:text-white font-medium">
                              {boundTracker.imei}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {boundTracker.model} • {boundTracker.simOperator}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-[11px]">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'fr' ? 'Pas de traceur' : 'بدون جهاز'}</span>
                        </div>
                      )}
                    </td>

                    {/* Vehicle Live Status */}
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          vehicle.status === 'maintenance'
                            ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30'
                            : isMoving
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30'
                            : isIdle
                            ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {vehicle.status === 'maintenance' && t.statusMaintenance}
                        {vehicle.status !== 'maintenance' && isMoving && `${t.statusActive} (${vehicle.speedKmH} km/h)`}
                        {vehicle.status !== 'maintenance' && isIdle && t.statusIdle}
                        {vehicle.status !== 'maintenance' && !isMoving && !isIdle && t.statusStopped}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* View on Map */}
                        <button
                          onClick={() => onViewOnMap(vehicle.id)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors"
                          title="Localiser sur la carte"
                        >
                          <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        </button>

                        {/* Edit vehicle */}
                        {canEditVehicle && (
                          <button
                            onClick={() => {
                              setEditingVehicle(vehicle);
                              setIsModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-colors"
                            title={t.editVehicle}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Unbind Tracker quick action (Admin only) */}
                        {canBindTracker && vehicle.trackerId && (
                          <button
                            onClick={() => onUnbindTracker(vehicle.id)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-rose-600 hover:text-rose-700 dark:text-slate-300 dark:hover:text-rose-400 border border-rose-200 dark:border-slate-700 dark:hover:border-rose-800 transition-colors"
                            title={t.unbindTracker}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete vehicle (Admin only) */}
                        {canDeleteVehicle && (
                          <button
                            onClick={() => {
                              if (confirm(lang === 'fr' ? 'Supprimer ce véhicule du parc ?' : 'هل أنت متأكد من حذف هذه المركبة؟')) {
                                onDeleteVehicle(vehicle.id);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 dark:bg-slate-800 dark:hover:bg-rose-900/40 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                            title={t.deleteVehicle}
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

      {/* Add / Edit Vehicle Modal */}
      {isModalOpen && (
        <VehicleModal
          vehicle={editingVehicle}
          onSave={(data) => {
            onSaveVehicle(editingVehicle ? { ...editingVehicle, ...data } : data);
            setIsModalOpen(false);
          }}
          onClose={() => setIsModalOpen(false)}
          availableTrackers={availableTrackers}
          fleetManagers={fleetManagers}
          lang={lang}
        />
      )}
    </div>
  );
};
