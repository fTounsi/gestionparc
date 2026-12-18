import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Shield, 
  Plus, 
  Key, 
  Check, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  UserCheck, 
  Lock, 
  Trash2, 
  Mail, 
  Phone, 
  Building,
  ShieldAlert
} from 'lucide-react';
import { User, UserRole } from '../../types/fleet';
import { Language } from '../../i18n/translations';

interface UsersPermissionsViewProps {
  users: User[];
  currentRole: UserRole;
  lang: Language;
  onAddUser?: (user: User & { password?: string }) => void;
}

export const UsersPermissionsView: React.FC<UsersPermissionsViewProps> = ({
  users,
  currentRole,
  lang,
  onAddUser,
}) => {
  const [userList, setUserList] = useState<User[]>(users);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);

  useEffect(() => {
    setUserList(users);
  }, [users]);

  // New user form state
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('manager');
  const [newUserDept, setNewUserDept] = useState('Opérations & Logistique Flotte');
  const [newUserPhone, setNewUserPhone] = useState('+212 6 61 ');
  const [newUserPassword, setNewUserPassword] = useState('');

  const handleAddUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newUser: User & { password?: string } = {
      id: `user-${Date.now()}`,
      name: newUserName,
      email: newUserEmail,
      role: newUserRole,
      department: newUserDept,
      assignedVehicleIds: [],
      phone: newUserPhone,
      ...(newUserPassword.trim().length >= 6 ? { password: newUserPassword.trim() } : {}),
    };

    setUserList(prev => [...prev, newUser]);
    onAddUser?.(newUser);
    setIsAddUserModalOpen(false);
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPassword('');
  };

  const rbacMatrix = [
    {
      featureFr: 'Coupure Moteur à Distance (Immobilizer)',
      featureAr: 'تفعيل قاطع المحرك عن بعد',
      admin: true,
      manager: true,
      viewer: false
    },
    {
      featureFr: 'Export Rapports & Téléchargement PDF / CSV',
      featureAr: 'تصدير التقارير واستخراج ملفات PDF / Excel',
      admin: true,
      manager: true,
      viewer: true
    },
    {
      featureFr: 'Configuration des Balises GPS & Liaisons',
      featureAr: 'إعداد أجهزة التتبع وربط الشرائح',
      admin: true,
      manager: false,
      viewer: false
    },
    {
      featureFr: 'Création & Édition des Géofences',
      featureAr: 'إنشاء وتعديل النطاقات الجغرافية',
      admin: true,
      manager: true,
      viewer: false
    },
    {
      featureFr: 'Génération de Liens Partage Live ETA',
      featureAr: 'إنشاء روابط مشاركة وقت الوصول للعملاء',
      admin: true,
      manager: true,
      viewer: false
    },
    {
      featureFr: 'Consultation Télématique & Replay en Direct',
      featureAr: 'المعاينة المباشرة وإعادة تشغيل المسارات',
      admin: true,
      manager: true,
      viewer: true
    }
  ];

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400">
              <Users className="w-5 h-5" />
            </div>
            <span>
              {lang === 'fr' 
                ? 'Gestion des Utilisateurs & Matrice RBAC' 
                : lang === 'ar' 
                ? 'المستخدمون والأدوار وحوكمة الصلاحيات (RBAC)' 
                : 'Users & Role-Based Access Control (RBAC)'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'fr'
              ? 'Contrôle d\'accès granulaire, gestion des habilitations de coupure moteur et conformité CNDP marocaine.'
              : lang === 'ar'
              ? 'إدارة صلاحيات المستخدمين، تفويض قطع المحرك، ومطابقة معايير اللجنة الوطنية لمراقبة حماية المعطيات ذات الطابع الشخصي CNDP.'
              : 'Granular access control, engine cutoff permissions, and Moroccan CNDP regulatory compliance.'}
          </p>
        </div>

        {/* Action Button */}
        <button
          onClick={() => setIsAddUserModalOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-purple-950/20 border border-purple-500/40 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'fr' ? 'Ajouter un Collaborateur' : lang === 'ar' ? '+ إضافة مستخدم جديد' : '+ Add User'}</span>
        </button>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-2xl">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{lang === 'fr' ? 'Comptes Actifs & Profils Opérationnels' : lang === 'ar' ? 'الحسابات والمستخدمين المسجلين' : 'Active User Accounts'}</span>
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {userList.length} {lang === 'fr' ? 'utilisateurs' : 'مستخدمين'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Nom & Contact' : lang === 'ar' ? 'المستخدم' : 'User'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Rôle Système' : lang === 'ar' ? 'الدور / الصلاحية' : 'Role'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Département' : lang === 'ar' ? 'القسم' : 'Department'}</th>
                <th className="px-4 py-3 text-start">{lang === 'fr' ? 'Coupure Moteur' : lang === 'ar' ? 'قطع المحرك' : 'Kill Switch'}</th>
                <th className="px-4 py-3 text-end">{lang === 'fr' ? 'Statut' : lang === 'ar' ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {userList.map((u) => {
                const roleBadge = u.role === 'admin'
                  ? { label: lang === 'fr' ? 'ADMINISTRATEUR' : lang === 'ar' ? 'مدير عام' : 'ADMINISTRATOR', color: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30' }
                  : u.role === 'manager'
                  ? { label: lang === 'fr' ? 'RESPONSABLE FLOTTE' : lang === 'ar' ? 'مسير أسطول' : 'FLEET MANAGER', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30' }
                  : { label: lang === 'fr' ? 'CONSULTANT' : lang === 'ar' ? 'مشاهد' : 'VIEWER', color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30' };

                return (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-800 dark:text-white text-xs border border-slate-200 dark:border-slate-700">
                          {u.name[0]}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{u.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${roleBadge.color}`}>
                        {roleBadge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {u.department}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono">
                      {u.role !== 'viewer' ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>{lang === 'fr' ? 'Autorisé' : lang === 'ar' ? 'مرخص' : 'Granted'}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          <X className="w-3.5 h-3.5" />
                          <span>{lang === 'fr' ? 'Verrouillé' : lang === 'ar' ? 'محجوب' : 'Locked'}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-end">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"></span>
                        <span>{lang === 'fr' ? 'Actif' : lang === 'ar' ? 'نشط' : 'Active'}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC Rights Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 lg:p-6 shadow-sm dark:shadow-2xl space-y-4">
        <div className="flex items-center gap-2">
          <Key className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">
            {lang === 'fr' ? 'Matrice Officielle des Privilèges Télématiques' : lang === 'ar' ? 'جدول حوكمة وتوزيع الصلاحيات' : 'Official Telematics RBAC Matrix'}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-mono border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-2.5 text-start">{lang === 'fr' ? 'Action / Fonctionnalité Sensible' : lang === 'ar' ? 'الإجراء والخاصية' : 'Feature'}</th>
                <th className="px-4 py-2.5 text-center text-rose-600 dark:text-rose-400">Administrateur</th>
                <th className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400">Responsable Flotte</th>
                <th className="px-4 py-2.5 text-center text-blue-600 dark:text-blue-400">Consultant (Viewer)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {rbacMatrix.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 font-medium text-slate-700 dark:text-slate-200">
                    {lang === 'ar' ? item.featureAr : item.featureFr}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {item.admin ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" /> : <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {item.manager ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" /> : <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {item.viewer ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" /> : <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Nouveau Collaborateur' : lang === 'ar' ? 'إضافة مستخدم جديد' : 'New User'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddUserModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddUserSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Nom complet *</label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Ex: Hicham Bennani"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Adresse Email Pro *</label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="h.bennani@flottemaestro.ma"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Rôle Système</label>
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="admin">Administrateur</option>
                    <option value="manager">Responsable Flotte</option>
                    <option value="viewer">Consultant (Lecture)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Téléphone</label>
                  <input
                    type="text"
                    value={newUserPhone}
                    onChange={(e) => setNewUserPhone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Mot de passe initial (6 car. min.)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold cursor-pointer hover:opacity-90 shadow-md"
                >
                  Créer le Compte
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
