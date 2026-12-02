import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Table2, Users, CheckCircle, Clock, RefreshCw, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axios';
import { useSocket } from '../../contexts/SocketContext';
import { summarizeTableStats } from '../../utils/tableStats';

const WaiterTableManagement = () => {
  const [tables, setTables] = useState([]);
  const [stats, setStats] = useState(null);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const navigate = useNavigate();
  const socket = useSocket();

  const getTableStatusColor = (status) => {
    const colors = {
      available: 'bg-gradient-to-br from-green-50 to-emerald-50 border-green-300 hover:shadow-green-200',
      occupied: 'bg-gradient-to-br from-orange-50 to-red-50 border-orange-300 hover:shadow-orange-200',
      reserved: 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-300 hover:shadow-blue-200',
    };
    return colors[status] || colors.available;
  };

  const getStatusBadge = (status) => {
    const badges = {
      available: { bg: 'bg-green-100', text: 'text-green-700', label: 'Available', Icon: CheckCircle },
      occupied: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Occupied', Icon: Users },
      reserved: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Reserved', Icon: Clock },
    };
    const { bg, text, label, Icon } = badges[status] || badges.available;
    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${bg} ${text}`}>
        <Icon size={12} />
        {label}
      </span>
    );
  };

  const handleTableClick = (table) => {
    navigate(`/waiter/tables/${table._id}`);
  };

  const fetchTables = useCallback(async ({ signal, bypassCache = false } = {}) => {
    try {
      setIsFetching(true);
      setError(null);
      const { data } = await axios.get('/tables', {
        signal,
        ...(bypassCache ? { cacheTtl: 0 } : {}),
      });
      const fetchedTables = data.tables || [];
      setTables(fetchedTables);
      setStats(data.stats || summarizeTableStats(fetchedTables));
    } catch (err) {
      if (err.name !== 'CanceledError' && err.message !== 'canceled') {
        console.error('Error fetching tables:', err);
        setError(err.response?.data?.message || 'Unable to load tables. Please try again.');
      }
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const id = requestAnimationFrame(() => {
      fetchTables({ signal: controller.signal });
    });
    return () => {
      cancelAnimationFrame(id);
      controller.abort();
    };
  }, [fetchTables]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleTableUpdated = (updatedTable) => {
      setTables((prev) => {
        const exists = prev.some((t) => t._id === updatedTable._id);
        const next = exists
          ? prev.map((t) => (t._id === updatedTable._id ? updatedTable : t))
          : [...prev, updatedTable];
        setStats(summarizeTableStats(next));
        return next;
      });
    };
    socket.on('tableUpdated', handleTableUpdated);
    return () => {
      socket.off('tableUpdated', handleTableUpdated);
    };
  }, [socket]);

  const filteredTables = useMemo(
    () =>
      tables.filter((table) => {
        const matchesSearch = String(table.tableNumber ?? '').includes(searchTerm.trim());
        const matchesFilter = filterStatus === 'all' || table.status === filterStatus;
        return matchesSearch && matchesFilter;
      }),
    [tables, searchTerm, filterStatus],
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2 flex items-center gap-3">
              <div className="bg-gradient-to-br from-orange-400 to-orange-600 p-3 rounded-2xl shadow-lg">
                <Table2 size={32} className="text-white" />
              </div>
              Table Management
            </h1>
            <p className="text-gray-600 text-base sm:text-lg">View and manage tables and orders</p>
          </div>

          <button
            type="button"
            onClick={() => fetchTables({ bypassCache: true })}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl hover:from-orange-600 hover:to-orange-700 transition shadow-lg hover:shadow-xl cursor-pointer"
          >
            <RefreshCw size={18} className={isFetching ? 'animate-spin' : ''} />
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700" role="alert">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Tables</p>
                {stats ? (
                  <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
                ) : (
                  <div className="h-8 w-24 bg-gray-200 rounded animate-pulse" />
                )}
              </div>
              <Table2 className="text-blue-500" size={32} />
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Available</p>
                {stats ? (
                  <p className="text-3xl font-bold text-green-600">{stats.available}</p>
                ) : (
                  <div className="h-8 w-24 bg-gray-200 rounded animate-pulse" />
                )}
              </div>
              <CheckCircle className="text-green-500" size={32} />
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Occupied</p>
                {stats ? (
                  <p className="text-3xl font-bold text-orange-600">{stats.occupied}</p>
                ) : (
                  <div className="h-8 w-24 bg-gray-200 rounded animate-pulse" />
                )}
              </div>
              <Users className="text-orange-500" size={32} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-md p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search by table number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition"
                aria-label="Search by table number"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterStatus('available')}
                className={`flex-1 px-4 py-3 rounded-xl border transition font-medium flex items-center justify-center gap-2 hover:cursor-pointer ${
                  filterStatus === 'available'
                    ? 'bg-green-600 text-white border-green-600 shadow'
                    : 'bg-gradient-to-br from-green-50 to-emerald-50 border-green-300 hover:shadow-green-200'
                }`}
                aria-pressed={filterStatus === 'available'}
              >
                <CheckCircle size={18} />
                Available
                {typeof stats?.available === 'number' && (
                  <span className={`ml-1 text-xs rounded-full px-2 py-0.5 ${filterStatus === 'available' ? 'bg-white/20' : 'bg-green-100 text-green-700'}`}>
                    {stats.available}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('occupied')}
                className={`flex-1 px-4 py-3 rounded-xl border transition font-medium flex items-center justify-center gap-2 hover:cursor-pointer ${
                  filterStatus === 'occupied'
                    ? 'bg-orange-600 text-white border-orange-600 shadow'
                    : 'bg-gradient-to-br from-orange-50 to-red-50 border-orange-300 hover:shadow-orange-200'
                }`}
                aria-pressed={filterStatus === 'occupied'}
              >
                <Users size={18} />
                Occupied
                {typeof stats?.occupied === 'number' && (
                  <span className={`ml-1 text-xs rounded-full px-2 py-0.5 ${filterStatus === 'occupied' ? 'bg-white/20' : 'bg-orange-100 text-orange-700'}`}>
                    {stats.occupied}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setFilterStatus('all')}
                className={`flex-1 px-4 py-3 rounded-xl border transition font-medium flex items-center justify-center gap-2 hover:cursor-pointer ${
                  filterStatus === 'all'
                    ? 'bg-blue-600 text-white border-blue-600 shadow'
                    : 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-300 hover:shadow-blue-200'
                }`}
                aria-pressed={filterStatus === 'all'}
              >
                All
              </button>
            </div>
          </div>
        </div>
      </div>

      {isFetching && tables.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-40 bg-white rounded-2xl border-2 border-gray-100 shadow-sm animate-pulse" />
          ))}
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
          <Table2 className="mx-auto text-gray-300 mb-3" size={48} />
          <h3 className="text-lg font-semibold text-gray-700">No tables found</h3>
          <p className="text-sm text-gray-500 mt-1">Try clearing your search or switching the status filter.</p>
        </div>
      ) : (
        <div className="[content-visibility:auto] [contain-intrinsic-size:1px_5000px] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filteredTables.map((table) => (
            <div
              key={table._id}
              onClick={() => handleTableClick(table)}
              className={`${getTableStatusColor(table.status)} border-2 rounded-2xl p-4 cursor-pointer transform transition-all duration-300 hover:scale-[1.02] hover:shadow-xl relative overflow-hidden group`}
            >
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="bg-white rounded-full p-2 shadow-sm">
                    <Table2 size={20} className="text-gray-700" />
                  </div>
                  {getStatusBadge(table.status)}
                </div>

                <div className="text-center mb-3">
                  <p className="text-xs text-gray-600 mb-0">Table</p>
                  <p className="text-4xl font-bold text-gray-900">{table.tableNumber}</p>
                </div>

                <div className="flex items-center justify-center gap-1 text-gray-600 mb-3">
                  <Users size={14} />
                  <span className="text-xs font-medium">{table.capacity} Seats</span>
                </div>

                {table.currentOrderId && (
                  <div className="bg-white/80 backdrop-blur-sm rounded-lg p-2 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-600">Order:</span>
                      <span className="font-mono font-semibold text-gray-900">
                        {table.currentOrderId.orderNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">Amount:</span>
                      <span className="text-sm font-bold text-orange-600">₹{table.currentOrderId.totalAmount}</span>
                    </div>
                  </div>
                )}

                {table.status === 'available' && (
                  <div className="mt-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white py-1 px-3 rounded-xl text-center text-xs font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                    Click to View Details
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WaiterTableManagement;
