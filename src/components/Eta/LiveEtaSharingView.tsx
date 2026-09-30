import React, { useState } from 'react';
import { 
  Share2, 
  Clock, 
  MapPin, 
  Copy, 
  Check, 
  Plus, 
  QrCode, 
  ExternalLink, 
  Eye, 
  Trash2, 
  ShieldCheck, 
  Smartphone, 
  Navigation, 
  User, 
  Truck, 
  X,
  Phone,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import { Vehicle } from '../../types/fleet';
import { Language } from '../../i18n/translations';

export interface EtaShareLink {
  id: string;
  token: string;
  vehicleId: string;
  vehiclePlate: string;
  driverName: string;
  driverPhone: string;
  customerName: string;
  destinationAddress: string;
  orderReference: string;
  etaMinutes: number;
  expiresInHours: number;
  createdAt: string;
  status: 'active' | 'expired' | 'revoked';
  viewsCount: number;
  pinRequired: boolean;
}

interface LiveEtaSharingViewProps {
  vehicles: Vehicle[];
  lang: Language;
}

export const LiveEtaSharingView: React.FC<LiveEtaSharingViewProps> = ({
  vehicles,
  lang,
}) => {
  const [links, setLinks] = useState<EtaShareLink[]>([
    {
      id: 'eta-1',
      token: 'live_tk_98124891024',
      vehicleId: 'veh-1',
      vehiclePlate: '12345-A-1',
      driverName: 'Abdelilah Moussaoui',
      driverPhone: '+212 6 61 74 82 91',
      customerName: 'Centrale Danone - Dépôt Ain Sebaa',
      destinationAddress: 'Route Côtière 111, Ain Sebaa, Casablanca',
      orderReference: 'BL-2026-09-842',
      etaMinutes: 28,
      expiresInHours: 3,
      createdAt: 'Aujourd\'hui à 09:15',
      status: 'active',
      viewsCount: 4,
      pinRequired: false
    },
    {
      id: 'eta-2',
      token: 'live_tk_48920194012',
      vehicleId: 'veh-2',
      vehiclePlate: '90123-A-1',
      driverName: 'Mohamed Lemrabet',
      driverPhone: '+212 6 62 44 19 02',
      customerName: 'Marjane Holding - Hub Bouskoura',
      destinationAddress: 'Parc Industriel CFCIM, Bouskoura',
      orderReference: 'BL-2026-09-843',
      etaMinutes: 44,
      expiresInHours: 6,
      createdAt: 'Aujourd\'hui à 08:30',
      status: 'active',
      viewsCount: 7,
      pinRequired: true
    },
    {
      id: 'eta-3',
      token: 'live_tk_11029481920',
      vehicleId: 'veh-3',
      vehiclePlate: '88776-B-6',
      driverName: 'Yassine Belkacem',
      driverPhone: '+212 6 63 90 28 41',
      customerName: 'LabelVie Carrefour Market Rabat',
      destinationAddress: 'Avenue Hassan II, Agdal, Rabat',
      orderReference: 'BL-2026-09-839',
      etaMinutes: 0,
      expiresInHours: 0,
      createdAt: 'Hier à 14:00',
      status: 'expired',
      viewsCount: 12,
      pinRequired: false
    }
  ]);

  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [selectedPreviewLink, setSelectedPreviewLink] = useState<EtaShareLink | null>(null);
  const [selectedQrLink, setSelectedQrLink] = useState<EtaShareLink | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // New Link Form State
  const [selectedVehId, setSelectedVehId] = useState(vehicles[0]?.id || '');
  const [customerName, setCustomerName] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [validityHours, setValidityHours] = useState(4);
  const [pinRequired, setPinRequired] = useState(false);

  const handleCopyLink = (token: string) => {
    const fullUrl = `https://track.flottemaestro.ma/eta/${token}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 3000);
  };

  const handleRevokeLink = (id: string) => {
    setLinks(prev => prev.map(l => l.id === id ? { ...l, status: 'revoked' } : l));
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    const veh = vehicles.find(v => v.id === selectedVehId) || vehicles[0];

    const newLink: EtaShareLink = {
      id: `eta-${Date.now()}`,
      token: `live_tk_${Math.random().toString(36).substring(2, 12)}`,
      vehicleId: veh.id,
      vehiclePlate: veh.plate,
      driverName: veh.assignedDriver?.name || 'Chauffeur Non Assigné',
      driverPhone: veh.assignedDriver?.phone || '+212 6 61 00 00 00',
      customerName: customerName || 'Client Destinataire',
      destinationAddress: destinationAddress || 'Zone Logistique Casablanca',
      orderReference: orderRef || `BL-${Date.now().toString().slice(-6)}`,
      etaMinutes: Math.floor(20 + Math.random() * 40),
      expiresInHours: validityHours,
      createdAt: 'À l\'instant',
      status: 'active',
      viewsCount: 0,
      pinRequired
    };

    setLinks(prev => [newLink, ...prev]);
    setIsGenerateModalOpen(false);
    setCustomerName('');
    setDestinationAddress('');
    setOrderRef('');
  };

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400">
              <Share2 className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Partage Live ETA & Suivi de Livraison Client' 
                : lang === 'ar' 
                ? 'مشاركة وقت الوصول التقديري (ETA) مع العملاء' 
                : 'Customer Live ETA Sharing & Tracking'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Générez des liens temporaires tokenisés et sécurisés pour que vos clients suivent l\'approche de leur livraison en direct.'
              : lang === 'ar'
              ? 'إنشاء روابط مؤقتة ومشفرة لمتابعة مسار الشحنة من طرف المستلم النهائي دون ولوج للبوابة الإدارية.'
              : 'Generate secure, tokenized tracking links allowing customers to follow live delivery progression.'}
          </p>
        </div>

        {/* Action Button */}
        <button
          onClick={() => setIsGenerateModalOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-950/40 border border-blue-500/40 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'fr' ? 'Générer un Nouveau Lien ETA' : lang === 'ar' ? '+ إنشاء رابط تتبع جديد' : '+ Create ETA Link'}</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Liens Actifs' : lang === 'ar' ? 'الروابط النشطة' : 'Active Links'}</span>
            <Share2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {links.filter(l => l.status === 'active').length}
          </div>
          <div className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 font-medium">
            {lang === 'fr' ? 'Livraisons en cours de suivi' : lang === 'ar' ? 'شحنات قيد التتبع المباشر' : 'Live shipments'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Temps Moyen d\'Arrivée' : lang === 'ar' ? 'متوسط وقت الوصول' : 'Avg Arrival ETA'}</span>
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            ~36 <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">min</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr' ? 'Trafic Casablanca inclus' : lang === 'ar' ? 'محسوب وفق حركة المرور' : 'Traffic factored'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Consultations Clients' : lang === 'ar' ? 'معاينات المستلمين' : 'Customer Views'}</span>
            <Eye className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400 font-mono">
            {links.reduce((acc, l) => acc + l.viewsCount, 0)}
          </div>
          <div className="text-[11px] text-purple-600 dark:text-purple-400/80 mt-1 font-medium">
            {lang === 'fr' ? 'Sur mobile et PC' : lang === 'ar' ? 'على الهواتف والحواسب' : 'Mobile & Web'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span>{lang === 'fr' ? 'Protection & Sécurité' : lang === 'ar' ? 'حماية البيانات' : 'Security Mode'}</span>
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono">
            Tokenisé
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr' ? 'Accès isolé sans login' : lang === 'ar' ? 'وصول مقيد بدون كلمة سر' : 'Isolated client view'}
          </div>
        </div>
      </div>

      {/* Active Links Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-2xl">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{lang === 'fr' ? 'Liens de Suivi Actifs & Historique' : lang === 'ar' ? 'سجل روابط التتبع وحالتها' : 'Tracking Links Register'}</span>
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {links.length} {lang === 'fr' ? 'liens générés' : 'رابط مسجل'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Client / Destinataire' : lang === 'ar' ? 'العميل / المستلم' : 'Recipient'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Véhicule & Chauffeur' : lang === 'ar' ? 'المركبة والسائق' : 'Vehicle'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Destination' : lang === 'ar' ? 'الوجهة' : 'Destination'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'ETA Estimé' : lang === 'ar' ? 'الوقت المتبقي' : 'ETA'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Statut & Validité' : lang === 'ar' ? 'الصلاحية' : 'Status'}</th>
                <th className="px-4 py-3 text-end">{lang === 'fr' ? 'Actions & Partage' : lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {links.map((link) => (
                <tr key={link.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-bold text-slate-900 dark:text-white">{link.customerName}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{link.orderReference}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{link.vehiclePlate}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{link.driverName}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                    {link.destinationAddress}
                  </td>
                  <td className="px-4 py-3 font-mono whitespace-nowrap">
                    {link.status === 'active' ? (
                      <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{link.etaMinutes} min</span>
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {link.status === 'active' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"></span>
                        <span>{lang === 'fr' ? `Actif (${link.expiresInHours}h)` : lang === 'ar' ? `نشط (${link.expiresInHours}س)` : `Active (${link.expiresInHours}h)`}</span>
                      </span>
                    ) : link.status === 'revoked' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-500/10 text-rose-800 dark:text-rose-400 border border-rose-300 dark:border-rose-500/20">
                        {lang === 'fr' ? 'Révoqué' : lang === 'ar' ? 'ملغى' : 'Revoked'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                        {lang === 'fr' ? 'Expiré' : lang === 'ar' ? 'منتهي' : 'Expired'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-end">
                    <div className="flex items-center justify-end gap-1.5">
                      {/* Copy Link Button */}
                      <button
                        onClick={() => handleCopyLink(link.token)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        title={copiedToken === link.token ? 'Copié !' : 'Copier le lien public'}
                      >
                        {copiedToken === link.token ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {/* QR Code Button */}
                      <button
                        onClick={() => setSelectedQrLink(link)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        title="Afficher le QR Code pour smartphone"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>

                      {/* Preview Client Screen Button */}
                      <button
                        onClick={() => setSelectedPreviewLink(link)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-600/20 dark:hover:bg-blue-600/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                        title="Tester la vue client smartphone"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>{lang === 'fr' ? 'Aperçu Client' : lang === 'ar' ? 'معاينة المستلم' : 'Preview'}</span>
                      </button>

                      {link.status === 'active' && (
                        <button
                          onClick={() => handleRevokeLink(link.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          title="Révoquer le lien"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 1: Generate New Link */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  <Share2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Générer un Lien de Suivi Destinataire' : lang === 'ar' ? 'إنشاء رابط تتبع مباشر للمستلم' : 'Create Delivery Tracking Link'}
                </h3>
              </div>
              <button
                onClick={() => setIsGenerateModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Véhicule & Chauffeur en charge *' : lang === 'ar' ? 'المركبة والسائق المكلف *' : 'Vehicle & Driver *'}
                </label>
                <select
                  value={selectedVehId}
                  onChange={(e) => setSelectedVehId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.plate} — {v.brand} {v.model} ({v.assignedDriver?.name || 'Sans chauffeur'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Nom du Client ou Destinataire *' : lang === 'ar' ? 'اسم العميل أو الجهة المستلمة *' : 'Customer Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex: Marjane Ain Sebaa, Entrepôt LabelVie..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  {lang === 'fr' ? 'Adresse de Livraison' : lang === 'ar' ? 'عنوان وجهة التسليم' : 'Destination Address'}
                </label>
                <input
                  type="text"
                  value={destinationAddress}
                  onChange={(e) => setDestinationAddress(e.target.value)}
                  placeholder="Ex: Boulevard Chefchaouni, Ain Sebaa, Casablanca"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'N° Bon de Livraison (BL)' : lang === 'ar' ? 'رقم وصل التسليم' : 'Delivery BL #'}
                  </label>
                  <input
                    type="text"
                    value={orderRef}
                    onChange={(e) => setOrderRef(e.target.value)}
                    placeholder="BL-2026-09-901"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    {lang === 'fr' ? 'Validité du Lien' : lang === 'ar' ? 'مدة الصلاحية' : 'Link Duration'}
                  </label>
                  <select
                    value={validityHours}
                    onChange={(e) => setValidityHours(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={2}>2 heures</option>
                    <option value={4}>4 heures</option>
                    <option value={8}>8 heures</option>
                    <option value={24}>24 heures (Journée)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer transition-colors"
                >
                  {lang === 'fr' ? 'Annuler' : lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold shadow-lg shadow-blue-950/40 cursor-pointer"
                >
                  {lang === 'fr' ? 'Créer le Lien' : lang === 'ar' ? 'تأكيد وإنشاء الرابط' : 'Create Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: QR Code Presentation Modal */}
      {selectedQrLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                {lang === 'fr' ? 'Scanner pour Suivi Smartphone' : lang === 'ar' ? 'مسح الرابط بالهاتف الذكي' : 'Scan for Mobile Tracking'}
              </h3>
              <button
                onClick={() => setSelectedQrLink(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'fr' 
                ? 'Présentez ce QR Code au client ou scannez-le en démo pour ouvrir l\'interface mobile temps réel :' 
                : 'امسح الرمز بكاميرا الهاتف لفتح واجهة المستلم المباشرة :'}
            </p>

            <div className="bg-slate-50 dark:bg-white p-4 rounded-2xl inline-block shadow-inner mx-auto border border-slate-200 dark:border-transparent">
              {/* Responsive SVG QR Code Mockup */}
              <div className="w-48 h-48 bg-slate-900 rounded-xl flex items-center justify-center p-3 relative">
                <div className="grid grid-cols-5 gap-1.5 w-full h-full p-2 bg-white rounded-lg">
                  {Array.from({ length: 25 }).map((_, i) => (
                    <div 
                      key={i} 
                      className={`rounded-xs ${i % 2 === 0 || i === 0 || i === 4 || i === 20 || i === 24 ? 'bg-slate-900' : 'bg-transparent'}`} 
                    />
                  ))}
                </div>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="p-1.5 rounded-lg bg-blue-600 text-white shadow-lg">
                    <Navigation className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <div className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{selectedQrLink.vehiclePlate}</div>
              <div className="text-slate-700 dark:text-slate-300 font-medium">{selectedQrLink.customerName}</div>
              <div className="text-slate-400 dark:text-slate-500 font-mono text-[10px] break-all">
                https://track.flottemaestro.ma/eta/{selectedQrLink.token}
              </div>
            </div>

            <button
              onClick={() => handleCopyLink(selectedQrLink.token)}
              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedToken === selectedQrLink.token ? 'Lien copié dans le presse-papier !' : 'Copier l\'adresse URL'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal 3: Smartphone Customer View Interactive Preview */}
      {selectedPreviewLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Phone Top Notch Bar */}
            <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-white">Vue Client Live ETA</span>
              <button
                onClick={() => setSelectedPreviewLink(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mobile Interface Container */}
            <div className="p-4 space-y-4 overflow-y-auto flex-1 bg-slate-900">
              {/* Brand Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <span className="text-[10px] font-mono tracking-widest text-emerald-400 uppercase font-bold block">
                    FLOTTEMAESTRO LOGISTICS
                  </span>
                  <h4 className="text-sm font-bold text-white">Suivi de Livraison en Direct</h4>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  EN APPROCHE
                </span>
              </div>

              {/* Big Arrival ETA Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-900/60 to-indigo-950/80 border border-blue-500/30 text-center space-y-1">
                <span className="text-xs text-blue-300 font-medium">Heure d'arrivée estimée (ETA)</span>
                <div className="text-3xl font-black text-white font-mono">
                  {selectedPreviewLink.etaMinutes} min
                </div>
                <span className="text-[11px] text-blue-300/80 block">
                  Livraison prévue à ~14:45 • Trafic fluide
                </span>
              </div>

              {/* Live Map Schematic Preview */}
              <div className="h-36 rounded-2xl bg-slate-950 border border-slate-800 relative overflow-hidden flex items-center justify-center">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px]"></div>
                
                {/* Truck marker with pulse */}
                <div className="flex items-center gap-2 relative z-10 bg-slate-900/90 border border-emerald-500/40 px-3 py-1.5 rounded-xl shadow-xl">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></div>
                  <Truck className="w-4 h-4 text-emerald-400" />
                  <span className="font-mono text-xs font-bold text-white">{selectedPreviewLink.vehiclePlate}</span>
                </div>

                <div className="absolute bottom-2 start-2 text-[10px] text-slate-500 font-mono">
                  Autoroute A1 • Km 24
                </div>
              </div>

              {/* Delivery Details */}
              <div className="space-y-2 text-xs bg-slate-950/50 p-3.5 rounded-xl border border-slate-800/80">
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-400">Destinataire :</span>
                  <span className="font-bold text-white">{selectedPreviewLink.customerName}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800">
                  <span className="text-slate-400">Adresse :</span>
                  <span className="font-medium text-slate-200 text-end truncate max-w-[180px]">{selectedPreviewLink.destinationAddress}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">N° Bon Livraison :</span>
                  <span className="font-mono text-emerald-400 font-bold">{selectedPreviewLink.orderReference}</span>
                </div>
              </div>

              {/* Driver Contact Box */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold text-xs">
                    {selectedPreviewLink.driverName[0]}
                  </div>
                  <div>
                    <div className="font-bold text-white text-xs">{selectedPreviewLink.driverName}</div>
                    <div className="text-[10px] text-slate-400">Chauffeur Assigné</div>
                  </div>
                </div>

                <a
                  href={`tel:${selectedPreviewLink.driverPhone}`}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1.5 shadow"
                >
                  <Phone className="w-3 h-3" />
                  <span>Appeler</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
