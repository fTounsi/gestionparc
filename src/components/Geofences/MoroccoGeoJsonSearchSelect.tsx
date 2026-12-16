import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  ChevronDown,
  Check,
  MapPin,
  Globe,
  Code2,
  Plus,
  Sparkles,
  X,
  ShieldCheck,
  AlertOctagon,
  Building,
} from 'lucide-react';
import {
  MOROCCO_GEOJSON_OPTIONS,
  MoroccoGeoSearchOption,
  mapCityOrRegionToGeoJsonBoundary,
} from '../../data/moroccoGeofences';
import { GeofenceRuleType } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface MoroccoGeoJsonSearchSelectProps {
  lang: Language;
  selectedOptionId?: string;
  onPreviewOption?: (option: MoroccoGeoSearchOption, ruleType: GeofenceRuleType) => void;
  onApplyGeofence: (
    option: MoroccoGeoSearchOption,
    ruleType: GeofenceRuleType,
    speedLimitKmH: number
  ) => void;
}

export const MoroccoGeoJsonSearchSelect: React.FC<MoroccoGeoJsonSearchSelectProps> = ({
  lang,
  selectedOptionId,
  onPreviewOption,
  onApplyGeofence,
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [scopeFilter, setScopeFilter] = useState<'all' | 'city' | 'region'>('all');
  const [activeOption, setActiveOption] = useState<MoroccoGeoSearchOption>(() => {
    return (
      (selectedOptionId && mapCityOrRegionToGeoJsonBoundary(selectedOptionId)) ||
      MOROCCO_GEOJSON_OPTIONS[0]
    );
  });
  const [ruleType, setRuleType] = useState<GeofenceRuleType>('must_stay_inside');
  const [speedLimit, setSpeedLimit] = useState<number>(activeOption.defaultSpeedLimit);
  const [showGeoJsonInspector, setShowGeoJsonInspector] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter options by search query and scope filter
  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOROCCO_GEOJSON_OPTIONS.filter((opt) => {
      if (scopeFilter !== 'all' && opt.scopeType !== scopeFilter) return false;
      if (!q) return true;
      return (
        opt.name.toLowerCase().includes(q) ||
        opt.nameEn.toLowerCase().includes(q) ||
        opt.nameAr.includes(query.trim()) ||
        opt.regionName.toLowerCase().includes(q) ||
        (opt.plateCode && opt.plateCode === q)
      );
    });
  }, [query, scopeFilter]);

  const cityOptions = useMemo(
    () => filteredOptions.filter((o) => o.scopeType === 'city'),
    [filteredOptions]
  );
  const regionOptions = useMemo(
    () => filteredOptions.filter((o) => o.scopeType === 'region'),
    [filteredOptions]
  );

  const handleSelectOption = (option: MoroccoGeoSearchOption) => {
    setActiveOption(option);
    setSpeedLimit(option.defaultSpeedLimit);
    setQuery('');
    setIsOpen(false);
    onPreviewOption?.(option, ruleType);
  };

  const handleNativeDropdownChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = mapCityOrRegionToGeoJsonBoundary(e.target.value);
    if (found) {
      handleSelectOption(found);
    }
  };

  const geoJsonRingCount =
    activeOption.geoJsonFeature.geometry.type === 'Polygon'
      ? (activeOption.geoJsonFeature.geometry.coordinates[0] as number[][]).length
      : activeOption.geoJsonFeature.geometry.coordinates.length;

  return (
    <div
      ref={containerRef}
      data-testid="morocco-geojson-search-select"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3.5"
    >
      {/* Top Row: Label + GeoJSON Status Badge + Inspector Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tracking-tight">
                {lang === 'ar'
                  ? 'البحث والاختيار الفوري لمدينة أو جهة مغربية (GeoJSON)'
                  : 'Sélecteur Rapide Ville / Région du Maroc (Contour GeoJSON Automatique)'}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold">
                GeoJSON RFC 7946
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'اختر مدينة أو جهة بالاسم ليتم تحويلها تلقائياً إلى مضلع GeoJSON جاهز للمراقبة والتنبيه.'
                : 'Recherchez ou sélectionnez une ville (Rabat, Casablanca, Marrakech...) ou une région pour générer automatiquement sa frontière GeoJSON.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowGeoJsonInspector((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-mono font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              showGeoJsonInspector
                ? 'bg-slate-900 text-emerald-400 border-slate-700'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
            }`}
          >
            <Code2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              {showGeoJsonInspector
                ? lang === 'ar'
                  ? 'إخفاء GeoJSON'
                  : 'Masquer GeoJSON'
                : lang === 'ar'
                ? 'معاينة GeoJSON'
                : `GeoJSON (${geoJsonRingCount} pts)`}
            </span>
          </button>
        </div>
      </div>

      {/* Main Controls Grid: 1. Searchable Dropdown Combobox | 2. Direct Select Dropdown | 3. Rule Type | 4. Apply Button */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        {/* Col 1-5: Interactive Search-Select Combobox */}
        <div className="lg:col-span-5 relative">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {lang === 'ar'
              ? '1. ابحث عن مدينة أو جهة مغربية بالاسم'
              : '1. Rechercher & Sélectionner une Ville ou Région'}
          </label>

          <div
            onClick={() => setIsOpen(true)}
            className={`flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/90 border rounded-xl px-3 py-2 transition-all cursor-pointer ${
              isOpen
                ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <input
                type="text"
                value={query}
                onFocus={() => setIsOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIsOpen(true);
                }}
                placeholder={
                  activeOption
                    ? `${activeOption.scopeType === 'region' ? '🗺️ Région' : '🏙️ Ville'} : ${
                        lang === 'ar' ? activeOption.nameAr : activeOption.name
                      } (${activeOption.regionName})`
                    : lang === 'ar'
                    ? 'اكتب اسم المدينة أو الجهة (الرباط، الدار البيضاء...)'
                    : 'Tapez Rabat, Casablanca, Marrakech, Souss-Massa...'
                }
                className="w-full bg-transparent text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-700 dark:placeholder-slate-200 focus:outline-none"
              />
            </div>

            {query ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  isOpen ? 'rotate-180 text-emerald-500' : ''
                }`}
              />
            )}
          </div>

          {/* Search-Select Dropdown Popover */}
          {isOpen && (
            <div className="absolute start-0 end-0 top-full mt-1.5 z-[1200] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in duration-150">
              {/* Filter Pills inside Dropdown */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 text-[11px]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setScopeFilter('all')}
                    className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                      scopeFilter === 'all'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'ar' ? 'الكل (32)' : 'Tous (32)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopeFilter('city')}
                    className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                      scopeFilter === 'city'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    🏙️ {lang === 'ar' ? 'المدن (20)' : 'Villes (20)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopeFilter('region')}
                    className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                      scopeFilter === 'region'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    🗺️ {lang === 'ar' ? 'الجهات (12)' : 'Régions (12)'}
                  </button>
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {filteredOptions.length} résultat(s) GeoJSON
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                {/* Group 1: Moroccan Cities */}
                {cityOptions.length > 0 && (
                  <div className="p-1.5">
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      🏙️ {lang === 'ar' ? 'المدن المغربية (GeoJSON Polygon)' : 'Villes du Maroc (GeoJSON Polygon)'}
                    </div>
                    {cityOptions.map((opt) => {
                      const isSelected = activeOption.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectOption(opt)}
                          className={`w-full px-2.5 py-2 rounded-xl text-start flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span>🏙️</span>
                            <div className="truncate">
                              <span>{opt.name}</span>
                              <span className="text-slate-400 mx-1.5">•</span>
                              <span className="text-slate-500 dark:text-slate-400 font-normal">
                                {opt.nameAr}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              {opt.regionName}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Group 2: Moroccan Regions */}
                {regionOptions.length > 0 && (
                  <div className="p-1.5">
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      🗺️{' '}
                      {lang === 'ar'
                        ? 'الجهات الإدارية للمملكة (12 جهة - GeoJSON)'
                        : 'Régions Administratives du Maroc (12 Régions - GeoJSON)'}
                    </div>
                    {regionOptions.map((opt) => {
                      const isSelected = activeOption.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectOption(opt)}
                          className={`w-full px-2.5 py-2 rounded-xl text-start flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span>🗺️</span>
                            <div className="truncate">
                              <span>{opt.name}</span>
                              <span className="text-slate-400 mx-1.5">•</span>
                              <span className="text-slate-500 dark:text-slate-400 font-normal">
                                {opt.nameAr}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400">
                              GeoJSON Région
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {filteredOptions.length === 0 && (
                  <div className="p-4 text-center text-xs text-slate-400">
                    {lang === 'ar'
                      ? 'لا توجد مدينة أو جهة مطابقة للبحث.'
                      : 'Aucune ville ou région marocaine trouvée pour cette recherche.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Col 6-8: Native Select Dropdown for Quick Selection & Rule Selector */}
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {lang === 'ar' ? 'قائمة الاختيار المباشر' : 'Menu Déroulant Direct'}
            </label>
            <select
              aria-label="Sélectionner une ville ou région marocaine"
              value={activeOption.id}
              onChange={handleNativeDropdownChange}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <optgroup label={lang === 'ar' ? '🏙️ المدن المغربية (20)' : '🏙️ Villes du Maroc (20)'}>
                {MOROCCO_GEOJSON_OPTIONS.filter((o) => o.scopeType === 'city').map((city) => (
                  <option key={city.id} value={city.id}>
                    🏙️ {lang === 'ar' ? city.nameAr : city.name} ({city.regionName})
                  </option>
                ))}
              </optgroup>
              <optgroup
                label={lang === 'ar' ? '🗺️ جهات المملكة (12)' : '🗺️ Régions du Maroc (12)'}
              >
                {MOROCCO_GEOJSON_OPTIONS.filter((o) => o.scopeType === 'region').map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    🗺️ {lang === 'ar' ? reg.nameAr : reg.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {lang === 'ar' ? 'قاعدة التنبيه' : 'Règle d’Alerte'}
            </label>
            <select
              value={ruleType}
              onChange={(e) => {
                const nextRule = e.target.value as GeofenceRuleType;
                setRuleType(nextRule);
                onPreviewOption?.(activeOption, nextRule);
              }}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="must_stay_inside">
                🛡️ {lang === 'ar' ? 'تنبيه عند الخروج / التجاوز' : 'Alerte si Sortie / Dépassement'}
              </option>
              <option value="forbidden_to_enter">
                ⛔ {lang === 'ar' ? 'تنبيه عند الدخول (محظور)' : 'Alerte si Entrée (Zone Interdite)'}
              </option>
              <option value="monitored_all">
                👁️ {lang === 'ar' ? 'مراقبة العبور والسرعة' : 'Pointage Passage & Vitesse'}
              </option>
            </select>
          </div>
        </div>

        {/* Col 9-12: Action CTA to Apply Mapped GeoJSON Geofence */}
        <div className="lg:col-span-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPreviewOption?.(activeOption, ruleType)}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shrink-0"
            title="Centrer la carte sur le contour GeoJSON"
          >
            <MapPin className="w-4 h-4 text-emerald-600 inline me-1" />
            <span>{lang === 'ar' ? 'معاينة' : 'Voir'}</span>
          </button>

          <button
            type="button"
            onClick={() => onApplyGeofence(activeOption, ruleType, speedLimit)}
            className="flex-1 py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {lang === 'ar'
                ? `إضافة نطاق ${activeOption.nameAr}`
                : `Créer Géofence ${activeOption.name}`}
            </span>
          </button>
        </div>
      </div>

      {/* Collapsible GeoJSON Boundary Inspector */}
      {showGeoJsonInspector && (
        <div className="p-3 rounded-xl bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[11px] space-y-2 animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-xs text-emerald-400 border-b border-slate-800 pb-1.5">
            <span>
              Feature GeoJSON mappée : <strong>{activeOption.name}</strong> ({activeOption.scopeType.toUpperCase()})
            </span>
            <span className="text-[10px] text-slate-400">
              {activeOption.geoJsonFeature.geometry.type} • CRS: EPSG:4326 [lng, lat]
            </span>
          </div>
          <pre className="max-h-36 overflow-y-auto text-[10px] text-slate-300 leading-relaxed">
            {JSON.stringify(activeOption.geoJsonFeature, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
