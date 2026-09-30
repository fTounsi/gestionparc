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
  Radio
} from 'lucide-react';
import { Tracker, Vehicle, UserRole } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';

interface TrackerListProps {
  trackers: Tracker[];
  vehicles: Vehicle[];
  currentRole: UserRole;
  lang: Language;
  onAddTracker: (tracker: Omit<Tracker, 'id'>) => void;
  onBindTracker: (trackerId: string, vehicleId: string) => void;
  onUnbindTracker: (trackerId: string) => void;
}

export const TrackerList: React.FC<TrackerListProps> = ({
  trackers,
  vehicles,
  currentRole,
  lang,
  onAddTracker,
  onBindTracker,
  onUnbindTracker,
}) => {
  const t = translations[lang];

  const [searchQuery, setSearchQuery] = useState('');
  const [operatorFilter, setOperatorFilter] = useState('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [bindingModalTracker, setBindingModalTracker] = useState<Tracker | null>(null);
  const [selectedVehicleForBinding, setSelectedVehicleForBinding] = useState('');

  // Form state for new tracker
  const [newImei, setNewImei] = useState('');
  const [newModel, setNewModel] = useState('Teltonika FMB920');
  const [newProtocol, setNewProtocol] = useState<'Teltonika TCP' | 'GT06 / Concox' | 'Queclink' | 'Ruptela'>('Teltonika TCP');
  const [newSimNumber, setNewSimNumber] = useState('');
  const [newSimOperator, setNewSimOperator] = useState<'Maroc Telecom' | 'Orange Maroc' | 'inwi'>('Maroc Telecom');

  const canManageTrackers = currentRole === 'admin';

  // Vehicles without trackers
  const unassignedVehicles = vehicles.filter((v) => !v.trackerId);

  // Filter trackers
  const filteredTrackers = trackers.filter((tr) => {
    const matchesSearch =
      tr.imei.includes(searchQuery) ||
      tr.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tr.simNumber.includes(searchQuery);

    const matchesOperator = operatorFilter === 'all' || tr.simOperator === operatorFilter;

    return matchesSearch && matchesOperator;
  });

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
      lastPing: 'À l\'instant',
      firmwareVersion: '03.28.02',
    });

    setIsAddModalOpen(false);
    setNewImei('');
    setNewSimNumber('');
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>{t.trackersTitle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t.trackersSubtitle} • {trackers.length} {lang === 'fr' ? 'balises enregistrées' : 'أجهزة مسجلة'}
          </p>
        </div>

        {canManageTrackers && (
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addTracker}</span>
          </button>
        )}
      </div>

      {/* Role notice if not admin */}
      {!canManageTrackers && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            {lang === 'fr'
              ? 'Conformément au PRD (Section 3.4), la gestion du matériel télématique et le binding boîtiers sont réservés à l\'Administrateur.'
              : 'وفقاً لدفتر التحملات (المادة 3.4)، فإن إدارة أجهزة التتبع وربط الشرائح من الصلاحيات الحصرية للمدير العام.'}
          </span>
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث برقم IMEI، الطراز، رقم SIM...' : 'Rechercher par IMEI, modèle, N° SIM...'}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-9 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={operatorFilter}
            onChange={(e) => setOperatorFilter(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full sm:w-auto"
          >
            <option value="all">{lang === 'fr' ? 'Tous les opérateurs SIM' : 'جميع شبكات الاتصال'}</option>
            <option value="Maroc Telecom">Maroc Telecom (IAM)</option>
            <option value="Orange Maroc">Orange Maroc</option>
            <option value="inwi">inwi</option>
          </select>
        </div>
      </div>

      {/* Trackers Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{t.trackerImei}</th>
                <th className="px-4 py-3 text-start">{t.trackerModel}</th>
                <th className="px-4 py-3 text-start">{t.trackerProtocol}</th>
                <th className="px-4 py-3 text-start">{t.trackerSim}</th>
                <th className="px-4 py-3 text-start">{t.trackerStatus}</th>
                <th className="px-4 py-3 text-start">{t.trackerBattery} / GPS</th>
                <th className="px-4 py-3 text-start">{t.trackerBoundVehicle}</th>
                {canManageTrackers && <th className="px-4 py-3 text-end">{t.actions}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredTrackers.map((tr) => {
                const boundVehicle = vehicles.find((v) => v.id === tr.vehicleId || v.trackerId === tr.id);

                return (
                  <tr key={tr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    {/* IMEI */}
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {tr.imei}
                    </td>

                    {/* Model */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">{tr.model}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">FW: {tr.firmwareVersion}</div>
                    </td>

                    {/* Protocol */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
                        {tr.protocol}
                      </span>
                    </td>

                    {/* SIM Number & Operator */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono text-slate-800 dark:text-slate-200">{tr.simNumber}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{tr.simOperator}</div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3 whitespace-nowrap">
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
                        <span className="capitalize font-medium">
                          {tr.status === 'online' && t.trackerStatusOnline}
                          {tr.status === 'standby' && t.trackerStatusStandby}
                          {tr.status === 'offline' && t.trackerStatusOffline}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Ping: {tr.lastPing}</div>
                    </td>

                    {/* Battery & Satellites */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300">
                          <BatteryCharging className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{tr.batteryPct}%</span>
                        </div>
                        <div className="flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300">
                          <Signal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          <span>{tr.satellites} sat.</span>
                        </div>
                      </div>
                    </td>

                    {/* Associated Vehicle (Binding) */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      {boundVehicle ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-800 dark:text-white px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            {boundVehicle.plate}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {boundVehicle.brand} {boundVehicle.model}
                          </span>
                        </div>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400 text-xs italic">
                          {lang === 'fr' ? 'Non associé (En stock)' : 'غير مقترن (في المخزن)'}
                        </span>
                      )}
                    </td>

                    {/* Actions (Admin only) */}
                    {canManageTrackers && (
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        {boundVehicle ? (
                          <button
                            onClick={() => onUnbindTracker(tr.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-slate-700 dark:hover:border-rose-800 text-[11px] font-medium transition-colors"
                            title={t.unbindTracker}
                          >
                            <Unlink className="w-3 h-3" />
                            <span>{t.unbindTracker}</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setBindingModalTracker(tr);
                              setSelectedVehicleForBinding(unassignedVehicles[0]?.id || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-medium transition-colors"
                            title={t.bindTracker}
                          >
                            <Link2 className="w-3 h-3" />
                            <span>{t.bindTracker}</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Tracker */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-5 text-slate-800 dark:text-slate-200">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-3 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>{t.addTracker}</span>
            </h3>

            <form onSubmit={handleCreateTracker} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'رقم التسلسل IMEI (15 رقماً) *' : 'Numéro IMEI (15 chiffres) *'}
                </label>
                <input
                  type="text"
                  required
                  value={newImei}
                  onChange={(e) => setNewImei(e.target.value)}
                  placeholder="864201048921099"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'طراز الجهاز' : 'Modèle Matériel'}
                </label>
                <select
                  value={newModel}
                  onChange={(e) => setNewModel(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="Teltonika FMB920">Teltonika FMB920 (Compact 2G/GNSS)</option>
                  <option value="Teltonika FMC130">Teltonika FMC130 (4G LTE Cat 1)</option>
                  <option value="Concox GT06N">Concox GT06N / WeTrack2</option>
                  <option value="Queclink GV300">Queclink GV300 / GV500</option>
                  <option value="Ruptela Trace5">Ruptela Trace5 standard</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'بروتوكول الاتصال' : 'Protocole de communication'}
                </label>
                <select
                  value={newProtocol}
                  onChange={(e) => setNewProtocol(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="Teltonika TCP">Teltonika TCP Binary</option>
                  <option value="GT06 / Concox">GT06 / Concox ASCII</option>
                  <option value="Queclink">Queclink @Track UDP</option>
                  <option value="Ruptela">Ruptela Protocol</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'رقم شريحة الاتصال SIM *' : 'Numéro de Carte SIM Télécom *'}
                </label>
                <input
                  type="text"
                  required
                  value={newSimNumber}
                  onChange={(e) => setNewSimNumber(e.target.value)}
                  placeholder="+212 6 61 00 11 22"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {lang === 'ar' ? 'شركة الاتصالات المغربية' : 'Opérateur Télécom Marocain'}
                </label>
                <select
                  value={newSimOperator}
                  onChange={(e) => setNewSimOperator(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="Maroc Telecom">Maroc Telecom (IAM)</option>
                  <option value="Orange Maroc">Orange Maroc</option>
                  <option value="inwi">inwi</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bind Tracker to Vehicle */}
      {bindingModalTracker && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-5 text-slate-800 dark:text-slate-200">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center gap-2">
              <Link2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'ar' ? `ربط جهاز التتبع ${bindingModalTracker.imei}` : `Associer le traceur ${bindingModalTracker.imei}`}</span>
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {lang === 'ar' 
                ? 'اختر مركبة متاحة من الحظيرة لربط هذا الجهاز التخاطري بها:' 
                : 'Sélectionnez un véhicule disponible pour lui associer ce boîtier télématique :'}
            </p>

            {unassignedVehicles.length === 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                {lang === 'ar' 
                  ? 'جميع مركبات الأسطول مرتبطة بالفعل بأجهزة تتبع GPS.' 
                  : 'Tous les véhicules du parc sont déjà équipés d\'un traceur GPS.'}
              </div>
            ) : (
              <div className="space-y-3">
                <select
                  value={selectedVehicleForBinding}
                  onChange={(e) => setSelectedVehicleForBinding(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {unassignedVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} ({v.department})
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => setBindingModalTracker(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium"
                  >
                    {t.cancel}
                  </button>
                  <button
                    onClick={() => {
                      if (selectedVehicleForBinding) {
                        onBindTracker(bindingModalTracker.id, selectedVehicleForBinding);
                        setBindingModalTracker(null);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md"
                  >
                    {lang === 'ar' ? 'تأكيد الربط' : 'Confirmer l\'association'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
