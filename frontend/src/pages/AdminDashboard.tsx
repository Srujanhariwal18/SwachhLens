import React, { useState, useEffect } from 'react';
import { useReports } from '../hooks/useReports';
import { useAuthRole } from '../hooks/useAuthRole';
import { api, Ward, WasteCategory, EscalatedReport } from '../lib/api';
import { UserRole } from '../lib/constants';
import {
  Settings,
  Users,
  MapPin,
  Layers,
  FileText,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  ExternalLink,
  RefreshCw,
  Search,
} from 'lucide-react';
import { InteractiveHoverButton } from '@/components/ui/interactive-hover-button';

export function AdminDashboard() {
  const { wards: initialWards, categories: initialCategories } = useReports();
  const { userName } = useAuthRole();

  const [activeTab, setActiveTab] = useState<'users' | 'wards' | 'categories' | 'audit'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(true);
  const [userSearch, setUserSearch] = useState<string>('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('');

  const [wardsList, setWardsList] = useState<Ward[]>(initialWards);
  const [categoriesList, setCategoriesList] = useState<WasteCategory[]>(initialCategories);

  useEffect(() => {
    if (initialWards.length > 0) setWardsList(initialWards);
  }, [initialWards]);

  useEffect(() => {
    if (initialCategories.length > 0) setCategoriesList(initialCategories);
  }, [initialCategories]);

  const refreshWards = async () => {
    try {
      const data = await api.getWards();
      if (Array.isArray(data) && data.length > 0) setWardsList(data);
    } catch (e) {
      console.warn('Wards fetch note', e);
    }
  };

  const refreshCategories = async () => {
    try {
      const data = await api.getCategories();
      if (Array.isArray(data) && data.length > 0) setCategoriesList(data);
    } catch (e) {
      console.warn('Categories fetch note', e);
    }
  };

  const [escalations, setEscalations] = useState<EscalatedReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Create Ward Form state
  const [showAddWard, setShowAddWard] = useState<boolean>(false);
  const [newWardNumber, setNewWardNumber] = useState<number>(106);
  const [newWardName, setNewWardName] = useState<string>('');
  const [newWardZone, setNewWardZone] = useState<string>('Central Zone');
  const [newWardDesc, setNewWardDesc] = useState<string>('');

  // Create Category Form state
  const [showAddCat, setShowAddCat] = useState<boolean>(false);
  const [newCatCode, setNewCatCode] = useState<string>('E_WASTE');
  const [newCatName, setNewCatName] = useState<string>('Electronic Waste');
  const [newCatKn, setNewCatKn] = useState<string>('ವಿದ್ಯುನ್ಮಾನ ತ್ಯಾಜ್ಯ');
  const [newCatHi, setNewCatHi] = useState<string>('ई-कचरा');
  const [newCatColor, setNewCatColor] = useState<string>('#9333ea');
  const [newCatDesc, setNewCatDesc] = useState<string>('Discarded electronic devices, appliances, and circuitry.');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const data = await api.listUsers({
        role: selectedRoleFilter || undefined,
      });
      setUsers(data?.users || []);
    } catch {
      // Fallback
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchAuditData = async () => {
    try {
      const [esc, aud] = await Promise.all([
        api.getEscalatedReports(),
        api.getSupervisorAuditHistory(),
      ]);
      setEscalations(esc);
      setAuditLogs(aud);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'audit') fetchAuditData();
  }, [activeTab, selectedRoleFilter]);

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      await api.updateUserRole(userId, newRole);
      showToast(`User role updated to ${newRole}`);
      fetchUsers();
    } catch (e: any) {
      alert(e.message || 'Failed to update role');
    }
  };

  const handleToggleStatus = async (userId: string, currentStatus: boolean) => {
    try {
      await api.updateUserStatus(userId, !currentStatus);
      showToast(`User status set to ${!currentStatus ? 'Active' : 'Deactivated'}`);
      fetchUsers();
    } catch (e: any) {
      alert(e.message || 'Failed to update user status');
    }
  };

  const handleCreateWard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWardName.trim()) {
      alert('Ward name is required');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createWard({
        ward_number: Number(newWardNumber),
        name: newWardName.trim(),
        zone_name: newWardZone.trim(),
        description: newWardDesc.trim() || undefined,
      });
      showToast(`Ward "${newWardName}" registered in municipal boundaries.`);
      setShowAddWard(false);
      setNewWardName('');
      setNewWardDesc('');
      if (created) {
        setWardsList((prev) => [...prev.filter((w) => w.id !== created.id), created]);
      }
      refreshWards();
    } catch (e: any) {
      alert(e.message || 'Failed to create ward');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatCode.trim() || !newCatName.trim()) {
      alert('Category code and name are required');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createCategory({
        code: newCatCode.trim().toUpperCase(),
        name: newCatName.trim(),
        name_kn: newCatKn.trim() || undefined,
        name_hi: newCatHi.trim() || undefined,
        color_code: newCatColor,
        description: newCatDesc.trim() || undefined,
      });
      showToast(`Waste category "${newCatName}" added to system.`);
      setShowAddCat(false);
      if (created) {
        setCategoriesList((prev) => [...prev.filter((c) => c.id !== created.id), created]);
      }
      refreshCategories();
    } catch (e: any) {
      alert(e.message || 'Failed to create category');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase();
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="relative z-10 min-h-screen py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-6 pointer-events-auto">
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 right-5 z-50 p-4 rounded-xl border border-accent/40 bg-panel text-ink shadow-lg flex items-center gap-2 text-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-accent" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl glass-panel">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-state-reported/15 text-state-reported">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-headline font-extrabold text-2xl text-ink">
              System Administration
            </h1>
            <p className="text-xs text-muted">
              {userName} — Global Municipality Governance & RBAC Controls
            </p>
          </div>
        </div>

        {/* Tab Navigation Buttons */}
        <div className="flex items-center gap-1.5 p-1 rounded-full glass-card text-xs">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all ${
              activeTab === 'users'
                ? 'btn-accent font-bold shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users & Roles</span>
          </button>
          <button
            onClick={() => setActiveTab('wards')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all ${
              activeTab === 'wards'
                ? 'btn-accent font-bold shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Wards ({wardsList.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all ${
              activeTab === 'categories'
                ? 'btn-accent font-bold shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Categories ({categoriesList.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all ${
              activeTab === 'audit'
                ? 'btn-accent font-bold shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Audit & SLA</span>
          </button>
        </div>
      </div>

      {/* TAB 1: USERS & ROLES */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl glass-panel">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
                <input
                  type="text"
                  placeholder="Search user name, email, or role..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-line bg-bg text-xs text-ink focus:border-accent"
                />
              </div>
              <select
                value={selectedRoleFilter}
                onChange={(e) => setSelectedRoleFilter(e.target.value)}
                className="py-1.5 px-2.5 rounded-lg border border-line bg-bg text-xs text-ink focus:border-accent"
              >
                <option value="">All Roles</option>
                <option value="citizen">Citizen</option>
                <option value="driver">Driver</option>
                <option value="supervisor">Supervisor</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <button
              onClick={fetchUsers}
              className="px-3 py-1.5 rounded-full border border-line bg-glass hover:border-accent text-xs text-ink flex items-center gap-1.5"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl glass-panel border border-line shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-bg/50 text-muted font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Ward</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/40">
                {loadingUsers ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted">
                      Loading user accounts from PostgreSQL...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted">
                      No matching user accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-glass/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink">{u.full_name || 'Anonymous User'}</div>
                        <div className="text-[11px] text-muted font-mono">{u.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                          className="py-1 px-2 rounded-lg border border-line bg-bg font-mono text-xs text-ink focus:border-accent"
                        >
                          <option value="citizen">citizen</option>
                          <option value="driver">driver</option>
                          <option value="supervisor">supervisor</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-muted">
                        {u.ward_name || u.ward_id ? (
                          <span className="font-medium text-ink">{u.ward_name || u.ward_id}</span>
                        ) : (
                          <span className="italic text-muted/70">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            u.is_active
                              ? 'bg-accent/15 text-accent'
                              : 'bg-state-reported/15 text-state-reported'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleToggleStatus(u.id, u.is_active)}
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors ${
                            u.is_active
                              ? 'border-state-reported/40 hover:bg-state-reported/10 text-state-reported'
                              : 'border-accent/40 hover:bg-accent/10 text-accent'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: WARDS MANAGEMENT */}
      {activeTab === 'wards' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-lg text-ink">
              Municipal Wards & Zones
            </h2>
            <button
              onClick={() => setShowAddWard(true)}
              className="py-2 px-4 rounded-full btn-accent font-semibold text-xs flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Ward</span>
            </button>
          </div>

          {/* Modal / Form: Add Ward */}
          {showAddWard && (
            <form onSubmit={handleCreateWard} className="p-5 rounded-2xl glass-panel space-y-4 border border-accent/40">
              <h3 className="font-headline font-bold text-sm text-ink">Register New Municipal Ward</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Ward Number</label>
                  <input
                    type="number"
                    value={newWardNumber}
                    onChange={(e) => setNewWardNumber(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Ward Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ward 106 - Green Valley"
                    value={newWardName}
                    onChange={(e) => setNewWardName(e.target.value)}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Zone</label>
                  <input
                    type="text"
                    placeholder="e.g. South Zone"
                    value={newWardZone}
                    onChange={(e) => setNewWardZone(e.target.value)}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Ward geographical coverage and key civic hubs"
                  value={newWardDesc}
                  onChange={(e) => setNewWardDesc(e.target.value)}
                  className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddWard(false)}
                  className="px-4 py-1.5 rounded-full border border-line bg-glass text-xs text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-1.5 rounded-full btn-accent font-semibold text-xs disabled:opacity-50"
                >
                  {submitting ? 'Registering...' : 'Save Ward'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {wardsList.map((w) => (
              <div key={w.id} className="p-4 rounded-xl glass-card border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-accent">Ward #{w.ward_number}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-glass text-muted">
                    {w.zone_name}
                  </span>
                </div>
                <h3 className="font-headline font-bold text-sm text-ink">{w.name}</h3>
                <p className="text-xs text-muted line-clamp-2">{w.description}</p>
                <div className="pt-2 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
                  <span>UUID:</span>
                  <span className="font-mono text-[10px]">{w.id.slice(0, 13)}...</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-lg text-ink">
              Waste Classifications
            </h2>
            <button
              onClick={() => setShowAddCat(true)}
              className="py-2 px-4 rounded-full btn-accent font-semibold text-xs flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </div>

          {/* Add Category Form */}
          {showAddCat && (
            <form onSubmit={handleCreateCategory} className="p-5 rounded-2xl glass-panel space-y-4 border border-accent/40">
              <h3 className="font-headline font-bold text-sm text-ink">Register Waste Category</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Code</label>
                  <input
                    type="text"
                    value={newCatCode}
                    onChange={(e) => setNewCatCode(e.target.value)}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">English Name</label>
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Badge Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={(e) => setNewCatColor(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border border-line bg-transparent"
                    />
                    <span className="text-xs font-mono text-muted">{newCatColor}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Kannada Translation (name_kn)</label>
                  <input
                    type="text"
                    placeholder="ಉದಾ. ಪ್ಲಾಸ್ಟಿಕ್ ತ್ಯಾಜ್ಯ"
                    value={newCatKn}
                    onChange={(e) => setNewCatKn(e.target.value)}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Hindi Translation (name_hi)</label>
                  <input
                    type="text"
                    placeholder="उदा. इलेक्ट्रॉनिक कचरा"
                    value={newCatHi}
                    onChange={(e) => setNewCatHi(e.target.value)}
                    className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="w-full p-2 rounded-lg border border-line bg-bg text-xs text-ink"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCat(false)}
                  className="px-4 py-1.5 rounded-full border border-line bg-glass text-xs text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-1.5 rounded-full btn-accent font-semibold text-xs disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoriesList.map((c) => (
              <div key={c.id} className="p-4 rounded-xl glass-card border border-line space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: c.color_code || '#10b981' }}
                    />
                    <span className="font-mono text-xs font-bold text-ink">{c.code}</span>
                  </div>
                </div>
                <h3 className="font-headline font-bold text-sm text-ink">{c.name}</h3>
                <p className="text-xs text-muted line-clamp-2">{c.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT & SLA ESCALATIONS */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          {/* Overdue SLA Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-bold text-lg text-ink flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-state-reported" />
                <span>Overdue SLA & Escalated Reports</span>
              </h2>
              <span className="text-xs font-mono text-muted">{escalations.length} escalated</span>
            </div>

            {escalations.length === 0 ? (
              <div className="p-8 text-center rounded-2xl glass-panel border border-line text-xs text-muted">
                No reports are currently past their SLA deadline. All ward response times within standards.
              </div>
            ) : (
              <div className="space-y-2">
                {escalations.map((esc) => (
                  <div key={esc.id} className="p-4 rounded-xl glass-card border border-state-reported/40 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-ink">{esc.report_number}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-state-reported/20 text-state-reported uppercase">
                          {esc.hours_overdue}h Overdue
                        </span>
                        {esc.reopened_count > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent/20 text-accent">
                            Reopened {esc.reopened_count}x
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted">
                        Ward: {esc.ward_name} (#{esc.ward_number}) • Category: {esc.category_name}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <span className="text-muted block text-[11px]">SLA Deadline</span>
                      <span className="font-mono font-semibold text-ink">
                        {new Date(esc.sla_deadline).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Supervisor Assignment History Log */}
          <div className="space-y-3">
            <h2 className="font-headline font-bold text-lg text-ink">
              Supervisor Ward Assignment Audit Log
            </h2>
            <div className="overflow-x-auto rounded-2xl glass-panel border border-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-bg/50 text-muted font-semibold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Supervisor</th>
                    <th className="py-3 px-4">Ward</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Performed By</th>
                    <th className="py-3 px-4">Reason / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/40">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-muted">
                        No supervisor reassignment events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-glass/40">
                        <td className="py-3 px-4 font-mono text-[11px] text-muted">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-semibold text-ink">
                          {log.supervisor_name || log.supervisor_id}
                        </td>
                        <td className="py-3 px-4 text-muted">
                          {log.ward_name || log.ward_id}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              log.action === 'assigned'
                                ? 'bg-accent/20 text-accent'
                                : 'bg-state-reported/20 text-state-reported'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-muted">
                          {log.performed_by_name || log.performed_by?.slice(0, 8)}
                        </td>
                        <td className="py-3 px-4 text-muted text-[11px]">
                          {log.reason || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
