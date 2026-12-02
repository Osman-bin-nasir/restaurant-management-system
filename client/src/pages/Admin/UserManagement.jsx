import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users, Plus, Search, Filter, Edit2, Trash2, Shield,
  Eye, RefreshCw, Download, AlertCircle, CheckCircle,
  Ban, UserX, X, Save, Key, UserCheck, UserMinus
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from '../../api/axios';

const api = {
  async getAll() {
    const res = await axios.get('/users');
    if (!res.data?.success) throw new Error(res.data?.message || 'Failed to fetch users');
    return res.data.users || [];
  },
  async getRoles() {
    const res = await axios.get('/roles');
    return res.data?.roles || [];
  },
  async create(payload) {
    const res = await axios.post('/users', payload);
    if (!res.data?.success) throw new Error(res.data?.message || 'Create failed');
    return res.data.user;
  },
  async update(id, payload) {
    const res = await axios.put(`/users/${id}`, payload);
    if (!res.data?.success) throw new Error(res.data?.message || 'Update failed');
    return res.data.user;
  },
  async delete(id) {
    const res = await axios.delete(`/users/${id}`);
    if (!res.data?.success) throw new Error(res.data?.message || 'Delete failed');
  },
  async sendPasswordReset(email) {
    const res = await axios.post('/auth/send-reset-otp', { email });
    if (!res.data?.success) throw new Error(res.data?.message || 'Reset failed');
  },
};

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: '',
  branchId: '',
  employeeId: '',
  shift: '',
  contact: '',
  isActive: true,
};

const AdminUserManagement = () => {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [userList, roleList] = await Promise.all([
        api.getAll(),
        api.getRoles().catch(() => []),
      ]);
      setUsers(userList);
      setRoles(roleList);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to load users');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fetchUsers();
    });
    return () => cancelAnimationFrame(id);
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const searchLower = searchTerm.trim().toLowerCase();
    return users.filter((user) => {
      if (!user) return false;
      const matchesSearch =
        !searchLower ||
        (user.name && user.name.toLowerCase().includes(searchLower)) ||
        (user.email && user.email.toLowerCase().includes(searchLower)) ||
        (user.employeeId && String(user.employeeId).toLowerCase().includes(searchLower));

      const matchesRole = filterRole === 'all' || user.role?.name === filterRole;
      const matchesStatus =
        filterStatus === 'all' ||
        (filterStatus === 'active' && user.isActive) ||
        (filterStatus === 'inactive' && !user.isActive);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, searchTerm, filterRole, filterStatus]);

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.isActive).length,
      inactive: users.filter((u) => !u.isActive).length,
      verified: users.filter((u) => u.isAccountVerified).length,
      unverified: users.filter((u) => !u.isAccountVerified).length,
    }),
    [users],
  );

  const rolesList = useMemo(() => {
    const map = new Map();
    roles.forEach((r) => {
      if (r?._id && r?.name) map.set(r._id, r.name);
    });
    users.forEach((u) => {
      if (u.role?._id && u.role?.name) map.set(u.role._id, u.role.name);
    });
    return Array.from(map.entries());
  }, [roles, users]);

  const branchesList = useMemo(() => {
    const map = new Map();
    users.forEach((u) => {
      if (u.branchId?._id && u.branchId?.name) {
        map.set(u.branchId._id, u.branchId.name);
      }
    });
    return Array.from(map.entries());
  }, [users]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const openCreate = () => {
    setSelectedUser(null);
    setFormData({
      ...EMPTY_FORM,
      branchId: branchesList[0]?.[0] || '',
    });
    setModalType('create');
    setShowModal(true);
  };

  const openEdit = (user) => {
    setSelectedUser(user);
    setFormData({
      name: user.name || '',
      email: user.email || '',
      password: '',
      role: user.role?._id || '',
      branchId: user.branchId?._id || '',
      employeeId: user.employeeId || '',
      shift: user.shift || '',
      contact: user.contact || '',
      isActive: user.isActive ?? true,
    });
    setModalType('edit');
    setShowModal(true);
  };

  const openDetails = (user) => {
    setSelectedUser(user);
    setModalType('details');
    setShowModal(true);
  };

  const openSecurity = (user) => {
    setSelectedUser(user);
    setModalType('security');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (modalType === 'create') {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          roleName: formData.role,
          branchId: formData.branchId || undefined,
          employeeId: formData.employeeId.trim() || undefined,
          shift: formData.shift || undefined,
          contact: formData.contact.trim() || undefined,
          isActive: formData.isActive,
        };
        const newUser = await api.create(payload);
        setUsers((prev) => [newUser, ...prev]);
        toast.success('User created successfully');
      } else if (modalType === 'edit' && selectedUser) {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          role: formData.role,
          branchId: formData.branchId || null,
          employeeId: formData.employeeId.trim(),
          shift: formData.shift || '',
          contact: formData.contact.trim(),
          isActive: formData.isActive,
        };
        const updated = await api.update(selectedUser._id, payload);
        setUsers((prev) => prev.map((u) => (u._id === selectedUser._id ? updated : u)));
        toast.success('User updated successfully');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (user) => {
    setUserToDelete(user);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    try {
      await api.delete(userToDelete._id);
      setUsers((prev) => prev.filter((u) => u._id !== userToDelete._id));
      toast.success(`Deleted ${userToDelete.name}`);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Delete failed');
    } finally {
      setShowDeleteConfirm(false);
      setUserToDelete(null);
    }
  };

  const toggleActive = async (user) => {
    const nextActive = !user.isActive;
    try {
      const updated = await api.update(user._id, { isActive: nextActive });
      setUsers((prev) => prev.map((u) => (u._id === user._id ? updated : u)));
      setSelectedUser((prev) => (prev?._id === user._id ? updated : prev));
      toast.success(`${user.name} ${nextActive ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const forcePasswordReset = async (user) => {
    try {
      await api.sendPasswordReset(user.email);
      toast.success(`Password reset OTP sent to ${user.email}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reset email');
    }
  };

  const exportCsv = () => {
    const headers = ['Name', 'Email', 'Role', 'Branch', 'Employee ID', 'Shift', 'Status'];
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredUsers.map((u) => [
      u.name,
      u.email,
      u.role?.name || '',
      u.branchId?.name || '',
      u.employeeId || '',
      u.shift || '',
      u.isActive ? 'Active' : 'Inactive',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `staff-users-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredUsers.length} users`);
  };

  const getRoleBadgeColor = (roleName) => {
    const colors = {
      admin: 'bg-red-100 text-red-700 border border-red-200',
      manager: 'bg-blue-100 text-blue-700 border border-blue-200',
      cashier: 'bg-green-100 text-green-700 border border-green-200',
      waiter: 'bg-purple-100 text-purple-700 border border-purple-200',
      chef: 'bg-orange-100 text-orange-700 border border-orange-200',
    };
    return colors[roleName] || 'bg-gray-100 text-gray-700 border border-gray-200';
  };

  const getStatusBadge = (user) => {
    if (!user.isActive) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-700 border border-gray-200">
          <UserX size={12} />Inactive
        </span>
      );
    }
    if (!user.isAccountVerified) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-700 border border-yellow-200">
          <AlertCircle size={12} />Unverified
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700 border border-green-200">
        <CheckCircle size={12} />Active
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <Users size={36} className="text-orange-500" />
              User Management
            </h1>
            <p className="text-gray-600 mt-1">Manage staff accounts, roles, shifts, and access</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={fetchUsers}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              <RefreshCw size={18} />
              Refresh
            </button>
            <button
              onClick={exportCsv}
              disabled={filteredUsers.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
            >
              <Download size={18} />
              Export CSV
            </button>
            <button
              onClick={openCreate}
              className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition shadow-lg"
            >
              <Plus size={18} />
              Add User
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          {[
            { key: 'total', label: 'Total', value: stats.total, icon: Users, color: 'text-blue-500' },
            { key: 'active', label: 'Active', value: stats.active, icon: UserCheck, color: 'text-green-500' },
            { key: 'inactive', label: 'Inactive', value: stats.inactive, icon: UserMinus, color: 'text-gray-500' },
            { key: 'verified', label: 'Verified', value: stats.verified, icon: CheckCircle, color: 'text-emerald-500' },
            { key: 'unverified', label: 'Unverified', value: stats.unverified, icon: AlertCircle, color: 'text-yellow-500' },
          ].map(({ key, label, value, icon: StatIcon, color }) => (
            <div key={key} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">{label}</p>
                  <p className="text-2xl font-bold text-gray-900">{value}</p>
                </div>
                <StatIcon className={color} size={28} />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search by name, email, employee ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer outline-none"
              >
                <option value="all">All Roles</option>
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="cashier">Cashier</option>
                <option value="waiter">Waiter</option>
                <option value="chef">Chef</option>
              </select>
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 cursor-pointer outline-none"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center">
            <RefreshCw className="animate-spin text-orange-500" size={32} />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">User</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Role</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Employee ID</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Branch</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Shift</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredUsers.map((user) => (
                  <tr key={user._id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-gray-900">{user.name}</p>
                      <p className="text-sm text-gray-600">{user.email}</p>
                      {user.contact && <p className="text-xs text-gray-500">{user.contact}</p>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full capitalize ${getRoleBadgeColor(user.role?.name)}`}>
                        {user.role?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="px-6 py-4">{getStatusBadge(user)}</td>
                    <td className="px-6 py-4 font-mono text-sm text-gray-900">{user.employeeId || '—'}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{user.branchId?.name || 'Unassigned'}</td>
                    <td className="px-6 py-4 text-sm text-gray-900 capitalize">{user.shift || '—'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => openDetails(user)} title="View" className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"><Eye size={16} /></button>
                        <button onClick={() => openEdit(user)} title="Edit" className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg"><Edit2 size={16} /></button>
                        <button onClick={() => openSecurity(user)} title="Security" className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg"><Shield size={16} /></button>
                        <button
                          onClick={() => toggleActive(user)}
                          title={user.isActive ? 'Deactivate' : 'Activate'}
                          className={`p-2 ${user.isActive ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'} rounded-lg`}
                        >
                          {user.isActive ? <Ban size={16} /> : <UserCheck size={16} />}
                        </button>
                        <button onClick={() => handleDelete(user)} title="Delete" className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (modalType === 'create' || modalType === 'edit') && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-2xl font-bold text-gray-900">
                {modalType === 'create' ? 'Create New User' : 'Edit User'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Full Name *</label>
                  <input required name="name" value={formData.name} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Email *</label>
                  <input required type="email" name="email" value={formData.email} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" />
                </div>

                {modalType === 'create' && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Password *</label>
                    <input required type="password" name="password" value={formData.password} onChange={handleInputChange} minLength={6} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Phone</label>
                  <input name="contact" value={formData.contact} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Role *</label>
                  <select required name="role" value={formData.role} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none">
                    <option value="">Select Role</option>
                    {rolesList.map(([id, name]) => (
                      <option key={id} value={id}>{name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Branch</label>
                  <select name="branchId" value={formData.branchId} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none">
                    <option value="">Default Branch</option>
                    {branchesList.map(([id, name]) => (
                      <option key={id} value={id}>{name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Employee ID</label>
                  <input name="employeeId" value={formData.employeeId} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Shift</label>
                  <select name="shift" value={formData.shift} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none">
                    <option value="">Select Shift</option>
                    <option value="morning">Morning</option>
                    <option value="evening">Evening</option>
                    <option value="night">Night</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" name="isActive" checked={formData.isActive} onChange={handleInputChange} className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500" />
                    <span className="text-sm font-medium text-gray-700">Account Active</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition">Cancel</button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition flex items-center gap-2 disabled:opacity-50">
                  <Save size={18} />
                  {submitting ? 'Saving...' : modalType === 'create' ? 'Create User' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showModal && modalType === 'details' && selectedUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-2xl font-bold text-gray-900">User Details</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={24} /></button>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div><p className="text-sm text-gray-600">Name</p><p className="font-semibold">{selectedUser.name}</p></div>
              <div><p className="text-sm text-gray-600">Email</p><p className="font-semibold">{selectedUser.email}</p></div>
              <div><p className="text-sm text-gray-600">Phone</p><p className="font-semibold">{selectedUser.contact || '—'}</p></div>
              <div><p className="text-sm text-gray-600">Role</p><p className="font-semibold capitalize">{selectedUser.role?.name || 'Unassigned'}</p></div>
              <div><p className="text-sm text-gray-600">Employee ID</p><p className="font-semibold">{selectedUser.employeeId || '—'}</p></div>
              <div><p className="text-sm text-gray-600">Branch</p><p className="font-semibold">{selectedUser.branchId?.name || 'Unassigned'}</p></div>
              <div><p className="text-sm text-gray-600">Shift</p><p className="font-semibold capitalize">{selectedUser.shift || '—'}</p></div>
              <div><p className="text-sm text-gray-600">Status</p>{getStatusBadge(selectedUser)}</div>
            </div>
          </div>
        </div>
      )}

      {showModal && modalType === 'security' && selectedUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">Account Access</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={24} /></button>
            </div>
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Account Status</p>
                  <p className="text-sm text-gray-600">Enable or suspend sign-in access for {selectedUser.name}</p>
                </div>
                <button
                  onClick={() => toggleActive(selectedUser)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${selectedUser.isActive ? 'bg-green-500' : 'bg-gray-300'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${selectedUser.isActive ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              <div className="pt-4 border-t border-gray-200">
                <button
                  onClick={() => forcePasswordReset(selectedUser)}
                  className="w-full py-2.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition flex items-center justify-center gap-2 font-semibold"
                >
                  <Key size={18} />
                  Send Password Reset OTP
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && userToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <AlertCircle className="text-red-600" size={28} />
              <h3 className="text-lg font-semibold">Delete User?</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">
              Permanently delete <strong>{userToDelete.name}</strong>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowDeleteConfirm(false)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition">Cancel</button>
              <button onClick={confirmDelete} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUserManagement;
