import React, { useState } from 'react';
import { X, Truck, Save } from 'lucide-react';
import { Vehicle, VehicleType, Tracker, User } from '../../types/fleet';
import { translations, Language } from '../../i18n/translations';
import {
  DEPARTMENT_DIVISIONS_MAP,
  getDivisionsForDepartment,
  getDefaultDivisionForDepartment,
} from '../../utils/fleetOrganization';

interface VehicleModalProps {
  vehicle?: Vehicle | null;
  onSave: (vehicleData: Partial<Vehicle>) => void;
  onClose: () => void;
  availableTrackers: Tracker[];
  fleetManagers: User[];
  lang: Language;
}

export const VehicleModal: React.FC<VehicleModalProps> = ({
  vehicle,
  onSave,
  onClose,
  availableTrackers,
  fleetManagers: _fleetManagers,
  lang,
}) => {
  const t = translations[lang];

  const initialDepartment = vehicle?.department || 'Direction Flotte Poids Lourds';
  const [plateCode, setPlateCode] = useState(vehicle?.plateCode || '');
  const [plate, setPlate] = useState(vehicle?.plate || '');
  const [brand, setBrand] = useState(vehicle?.brand || '');
  const [model, setModel] = useState(vehicle?.model || '');
  const [year, setYear] = useState(vehicle?.year || 2023);
  const [type, setType] = useState<VehicleType>(vehicle?.type || 'truck');
  const [department, setDepartment] = useState(initialDepartment);
  const [division, setDivision] = useState(
    vehicle?.division || getDefaultDivisionForDepartment(initialDepartment)
  );
  const [trackerId, setTrackerId] = useState(vehicle?.trackerId || '');
  const [driverName, setDriverName] = useState(vehicle?.assignedDriver?.name || '');
  const [driverCin, setDriverCin] = useState(vehicle?.assignedDriver?.cin || '');
  const [driverPhone, setDriverPhone] = useState(vehicle?.assignedDriver?.phone || '');

  const departmentOptions = Array.from(
    new Set([...Object.keys(DEPARTMENT_DIVISIONS_MAP), department].filter(Boolean))
  );
  const divisionOptions = Array.from(
    new Set([...getDivisionsForDepartment(department), division].filter(Boolean))
  );

  const handleDepartmentChange = (nextDept: string) => {
    setDepartment(nextDept);
    setDivision(getDefaultDivisionForDepartment(nextDept));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateCode && !plate) return;

    onSave({
      ...(vehicle || {}),
      plateCode: plateCode || plate,
      plate: plate || plateCode,
      brand: brand || 'Volvo',
      model: model || 'FH16',
      year: Number(year),
      type,
      department,
      division: division || getDefaultDivisionForDepartment(department),
      trackerId: trackerId || undefined,
      assignedDriver: driverName ? {
        name: driverName,
        cin: driverCin || 'BK-102938',
        phone: driverPhone || '+212 6 61 00 00 00',
      } : undefined,
      currentLocationName: vehicle?.currentLocationName || 'Casablanca Port Terminal',
      speedKmH: vehicle?.speedKmH ?? 0,
      fuelLevelPct: vehicle?.fuelLevelPct ?? 85,
      todayDistanceKm: vehicle?.todayDistanceKm ?? 0,
      batteryLevelPct: vehicle?.batteryLevelPct ?? 98,
      batteryVoltage: vehicle?.batteryVoltage ?? 24.2,
      immobilizerActive: vehicle?.immobilizerActive ?? false,
      status: vehicle?.status ?? 'stopped',
      ignition: vehicle?.ignition ?? false,
      latitude: vehicle?.latitude ?? 33.5731,
      longitude: vehicle?.longitude ?? -7.5898,
      headingDeg: vehicle?.headingDeg ?? 45,
      lastUpdate: lang === 'fr' ? "À l'instant" : 'الآن',
      odometerKm: vehicle?.odometerKm ?? 125000,
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-xl shadow-2xl text-slate-800 dark:text-slate-200 overflow-hidden animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold">
              <Truck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900 dark:text-white">
                {vehicle 
                  ? (lang === 'fr' ? 'Modifier le véhicule de la flotte' : 'تعديل بيانات مركبة الأسطول')
                  : (lang === 'fr' ? 'Ajouter un nouveau véhicule' : 'إضافة مركبة جديدة إلى الأسطول')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'fr' ? 'Parc Flotte Central (Casablanca)' : 'الأسطول المركزي (الدار البيضاء)'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Code Immatriculation (ex: 12345-A-1) *' : 'رمز اللوحة (مثال: 12345-A-1) *'}
              </label>
              <input
                type="text"
                required
                value={plateCode}
                onChange={(e) => setPlateCode(e.target.value)}
                placeholder="12345-A-1"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Plaque d\'immatriculation marocaine (ex: 12345 | أ | 1)' : 'اللوحة المغربية الرسمية (مثال: 12345 | أ | 1)'}
              </label>
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                placeholder="12345 | أ | 1"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Marque *' : 'العلامة التجارية *'}
              </label>
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Volvo, Scania, Mercedes..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Modèle *' : 'الطراز *'}
              </label>
              <input
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="FH16, Actros, R450..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Année' : 'سنة الصنع'}
              </label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                min={2015}
                max={2027}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Catégorie du véhicule' : 'صنف المركبة'}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as VehicleType)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="truck">{lang === 'fr' ? 'Poids lourd / Semi-remorque' : 'شاحنة ثقيلة / نصف مقطورة'}</option>
                <option value="van">{lang === 'fr' ? 'Fourgon utilitaire de livraison' : 'شاحنة صغيرة لنقل البضائع'}</option>
                <option value="pickup">{lang === 'fr' ? 'Pick-up 4x4 d\'intervention' : 'بيك آب 4x4 للتدخل'}</option>
                <option value="suv">{lang === 'fr' ? 'SUV / Tout-terrain d\'inspection' : 'دفع رباعي للتفتيش'}</option>
                <option value="sedan">{lang === 'fr' ? 'Berline de service' : 'سيارة خدمة سياحية'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Département / Direction' : lang === 'ar' ? 'الإدارة / المصلحة' : 'Department'}
              </label>
              <select
                value={department}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {lang === 'fr' ? 'Division' : lang === 'ar' ? 'القسم الفرعي' : 'Division'}
              </label>
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {divisionOptions.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* GPS Tracker Binding */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-1.5">
            <label className="block text-xs font-bold text-emerald-800 dark:text-emerald-400">
              {lang === 'fr' ? 'Association Boîtier GPS (Socket Traccar Netty)' : 'ربط جهاز التتبع GPS (Traccar Socket)'}
            </label>
            <select
              value={trackerId}
              onChange={(e) => setTrackerId(e.target.value)}
              className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">{lang === 'fr' ? '-- Aucun boîtier associé --' : '-- لا يوجد جهاز مقترن --'}</option>
              {availableTrackers.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.model} — IMEI: {tr.imei} ({tr.simOperator})
                </option>
              ))}
            </select>
          </div>

          {/* Driver */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              {lang === 'fr' ? 'Conducteur assigné' : 'السائق المعين'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder={lang === 'fr' ? 'Nom du chauffeur' : 'اسم السائق'}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
              />
              <input
                type="text"
                value={driverCin}
                onChange={(e) => setDriverCin(e.target.value)}
                placeholder="CIN: BK-..."
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
              />
              <input
                type="text"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="Tél: +212..."
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{lang === 'fr' ? 'Enregistrer le véhicule' : 'حفظ بيانات المركبة'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
