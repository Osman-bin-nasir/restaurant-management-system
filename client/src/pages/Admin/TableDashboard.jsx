import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Trash2, Table2, Users, Search, RefreshCw, AlertCircle, Percent, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from '../../api/axios.js';
import { useSocket } from '../../contexts/SocketContext.jsx';

const TableDashboard = () => {
  const socket = useSocket();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [formData, setFormData] = useState({
    tableNumber: '',
    capacity: '',
    branchId: '',
  });

  const fetchTables = useCallback(async ({ showFeedback = false, bypassCache = false } = {}) => {
    try {
      setLoading(true);
      const response = await axios.get('/tables', bypassCache ? { cacheTtl: 0 } : undefined);
      setTables(response.data.tables || []);
      if (showFeedback) {
        toast.success('Tables refreshed');
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to fetch tables';
      toast.error(errorMsg);
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fetchTables();
    });
    return () => cancelAnimationFrame(id);
  }, [fetchTables]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleTableUpdated = (updatedTable) => {
      setTables((prev) => {
        const exists = prev.some((t) => t._id === updatedTable._id);
        return exists
          ? prev.map((t) => (t._id === updatedTable._id ? updatedTable : t))
          : [...prev, updatedTable];
      });
    };
    socket.on('tableUpdated', handleTableUpdated);
    return () => {
      socket.off('tableUpdated', handleTableUpdated);
    };
  }, [socket]);

  const handleCreateTable = async (e) => {
    e?.preventDefault();
    if (!formData.tableNumber || !formData.capacity) {
      toast.error('Table number and capacity are required');
      return;
    }

    const capacity = Number.parseInt(formData.capacity, 10);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      toast.error('Capacity must be between 1 and 20');
      return;
    }

    try {
      const response = await axios.post('/tables', {
        tableNumber: formData.tableNumber,
        capacity,
        ...(formData.branchId && { branchId: formData.branchId }),
      });

      setTables((prev) => [...prev, response.data.table]);
      setShowCreateModal(false);
      toast.success(`Table ${formData.tableNumber} created successfully`);
      setFormData({ tableNumber: '', capacity: '', branchId: '' });
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to create table';
      if (err.response?.status === 409 || errorMsg.includes('already exists')) {
        toast.error(`Table ${formData.tableNumber} already exists in this branch`);
      } else {
        toast.error(errorMsg);
      }
      console.error('Create error:', err);
    }
  };

  const handleDeleteTable = async (tableId, tableNumber) => {
    try {
      await axios.delete(`/tables/${tableId}`);
      setTables((prev) => prev.filter((t) => t._id !== tableId));
      toast.success(`Table ${tableNumber} deleted successfully`);
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Failed to delete table';
      toast.error(errorMsg);
      console.error('Delete error:', err);
    }
  };

  const confirmDelete = (tableId, tableNumber, status) => {
    if (status === 'occupied') {
      toast.error('Cannot delete occupied table');
      return;
    }
    setDeleteConfirm({ tableId, tableNumber });
  };

  const executeDelete = () => {
    if (deleteConfirm) {
      handleDeleteTable(deleteConfirm.tableId, deleteConfirm.tableNumber);
      setDeleteConfirm(null);
    }
  };

  const filteredTables = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return tables.filter((table) => {
      const matchesSearch = !query || String(table.tableNumber ?? '').toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'all' || table.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tables, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    let available = 0;
    let occupied = 0;
    for (const t of tables) {
      if (t.status === 'available') available += 1;
      else if (t.status === 'occupied') occupied += 1;
    }
    return {
      total: tables.length,
      available,
      occupied,
      occupancy: tables.length > 0 ? Math.round((occupied / tables.length) * 100) : 0,
    };
  }, [tables]);

  if (loading && tables.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-xl text-gray-600">Loading tables...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="bg-orange-500 p-3 rounded-2xl">
              <Table2 size={32} className="text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Table Management</h1>
              <p className="text-gray-600">Manage restaurant tables and orders</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchTables({ showFeedback: true, bypassCache: true })}
            className="flex items-center gap-2 bg-orange-500 text-white px-6 py-3 rounded-xl hover:bg-orange-600 transition-colors shadow-lg cursor-pointer"
          >
            <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-6 rounded-2xl shadow-md border-r-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-gray-600 text-sm">Total Tables</div>
                <div className="text-4xl font-bold text-gray-900 tabular-nums">{stats.total}</div>
              </div>
              <div className="bg-blue-100 p-3 rounded-xl">
                <Table2 size={28} className="text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-md border-r-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-gray-600 text-sm">Available</div>
                <div className="text-4xl font-bold text-green-600 tabular-nums">{stats.available}</div>
              </div>
              <div className="bg-green-100 p-3 rounded-xl">
                <CheckCircle size={28} className="text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-md border-r-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-gray-600 text-sm">Occupied</div>
                <div className="text-4xl font-bold text-orange-600 tabular-nums">{stats.occupied}</div>
              </div>
              <div className="bg-orange-100 p-3 rounded-xl">
                <Users size={28} className="text-orange-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-md border-r-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-gray-600 text-sm">Occupancy</div>
                <div className="text-4xl font-bold text-orange-600 tabular-nums">{stats.occupancy}%</div>
              </div>
              <div className="bg-orange-100 p-3 rounded-xl">
                <Percent size={28} className="text-orange-600" />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-md mb-6 flex flex-wrap gap-4">
          <div className="flex-1 min-w-56 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search by table number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-6 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white"
          >
            <option value="all">All Status</option>
            <option value="available">Available</option>
            <option value="occupied">Occupied</option>
          </select>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 bg-orange-500 text-white px-6 py-3 rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
          >
            <Plus size={20} />
            Add Table
          </button>
        </div>

        {filteredTables.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl shadow-md">
            <p className="text-gray-500 text-lg">No tables found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredTables.map((table) => (
              <div
                key={table._id}
                className={`bg-white rounded-2xl shadow-md border-2 overflow-hidden transition-all hover:shadow-xl ${
                  table.status === 'available' ? 'border-green-200' : 'border-orange-200'
                }`}
              >
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="bg-gray-100 p-3 rounded-xl">
                      <Table2 size={24} className="text-gray-700" />
                    </div>
                    <span
                      className={`px-3 py-1 text-xs font-semibold rounded-full flex items-center gap-1 ${
                        table.status === 'available'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-orange-100 text-orange-700'
                      }`}
                    >
                      <Users size={14} />
                      {table.status === 'available' ? 'Available' : 'Occupied'}
                    </span>
                  </div>

                  <div className="text-center mb-4">
                    <div className="text-sm text-gray-600">Table</div>
                    <div className="text-5xl font-bold text-gray-900">{table.tableNumber}</div>
                  </div>

                  <div className="flex items-center justify-center gap-2 text-gray-600 mb-4 pb-4 border-b">
                    <Users size={18} />
                    <span className="font-medium">{table.capacity} Seats</span>
                  </div>

                  {table.currentOrderId && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                      <div className="text-xs text-gray-600">Order:</div>
                      <div className="text-sm font-mono text-gray-800">{table.currentOrderId.orderNumber}</div>
                      {table.currentOrderId.totalAmount && (
                        <div className="text-lg font-bold text-orange-600 mt-1">
                          ₹{table.currentOrderId.totalAmount}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => confirmDelete(table._id, table.tableNumber, table.status)}
                    disabled={table.status === 'occupied'}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl transition-colors font-medium ${
                      table.status === 'occupied'
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-red-500 text-white hover:bg-red-600 cursor-pointer'
                    }`}
                  >
                    <Trash2 size={18} />
                    {table.status === 'occupied' ? 'Cannot Delete' : 'Delete Table'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {showCreateModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
              <h2 className="text-2xl font-bold mb-6">Create New Table</h2>

              <form onSubmit={handleCreateTable} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Table Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.tableNumber}
                    onChange={(e) => setFormData({ ...formData, tableNumber: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    placeholder="e.g., 1, 2, A1, B2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Capacity *
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    placeholder="Number of seats"
                    min="1"
                    max="20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Branch ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.branchId}
                    onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    placeholder="Leave empty for default branch"
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateModal(false);
                      setFormData({ tableNumber: '', capacity: '', branchId: '' });
                    }}
                    className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-3 bg-orange-500 text-white rounded-xl hover:bg-orange-600 transition-colors font-medium cursor-pointer"
                  >
                    Create Table
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-red-100 p-3 rounded-full">
                  <AlertCircle size={24} className="text-red-600" />
                </div>
                <h2 className="text-xl font-bold">Confirm Delete</h2>
              </div>

              <p className="text-gray-600 mb-6">
                Are you sure you want to delete <span className="font-bold">Table {deleteConfirm.tableNumber}</span>? This action cannot be undone.
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeDelete}
                  className="flex-1 px-4 py-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors font-medium cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TableDashboard;
