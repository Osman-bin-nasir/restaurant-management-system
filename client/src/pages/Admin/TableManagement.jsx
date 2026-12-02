import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Grid3X3,
  Users,
  Clock,
  RefreshCw,
  CheckCircle,
  Search
} from 'lucide-react';
import axios from '../../api/axios';
import { useSocket } from '../../contexts/SocketContext';
import { withOccupancyRate } from '../../utils/tableStats.js';

const TrendingUp = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

const DineIn = () => {
  const [tables, setTables] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [errorMessage, setErrorMessage] = useState('');
  const navigate = useNavigate();
  const socket = useSocket();

  const recomputeTableStats = (tableList) => {
    let available = 0;
    let occupied = 0;
    let reserved = 0;
    for (const table of tableList) {
      if (table.status === 'available') available += 1;
      else if (table.status === 'occupied') occupied += 1;
      else if (table.status === 'reserved') reserved += 1;
    }
    return withOccupancyRate({
      total: tableList.length,
      available,
      occupied,
      reserved,
    });
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      setErrorMessage('');
      const tablesRes = await axios.get('/tables');
      const nextTables = tablesRes.data?.tables;
      if (!Array.isArray(nextTables)) {
        throw new Error('The server returned an invalid Dine-in response');
      }

      setTables(nextTables);
      setStats(withOccupancyRate(tablesRes.data.stats));
    } catch (error) {
      console.error('Error fetching data:', error);
      setErrorMessage('Unable to load Dine-in data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fetchData();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const handleTableUpdated = (updatedTable) => {
      setTables((prevTables) => {
        const nextTables = prevTables.map((table) =>
          table._id === updatedTable._id ? updatedTable : table
        );
        setStats(recomputeTableStats(nextTables));
        return nextTables;
      });
    };

    socket.on('tableUpdated', handleTableUpdated);
    return () => {
      socket.off('tableUpdated', handleTableUpdated);
    };
  }, [socket]);

  const getTableStatusColor = (status) => {
    const colors = {
      available: 'bg-gradient-to-br from-green-50 to-emerald-50 border-green-300 hover:shadow-green-200',
      occupied: 'bg-gradient-to-br from-orange-50 to-red-50 border-orange-300 hover:shadow-orange-200',
      reserved: 'bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-300 hover:shadow-blue-200'
    };
    return colors[status] || colors.available;
  };

  const getStatusBadge = (status) => {
    const badges = {
      available: { bg: 'bg-green-100', text: 'text-green-700', label: 'Available', icon: CheckCircle },
      occupied: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Occupied', icon: Users },
      reserved: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Reserved', icon: Clock }
    };
    const badge = badges[status] || badges.available;
    const Icon = badge.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${badge.bg} ${badge.text}`}>
        <Icon size={12} />
        {badge.label}
      </span>
    );
  };

  const handleTableClick = (table) => {
    navigate(`/admin/tables/${table._id}`);
  };

  const filteredTables = tables.filter((table) => {
    const matchesSearch = table.tableNumber.toString().includes(searchTerm);
    const matchesFilter = filterStatus === 'all' || table.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2 flex items-center gap-3">
              <div className="bg-gradient-to-br from-orange-400 to-orange-600 p-3 rounded-2xl shadow-lg">
                <Grid3X3 size={32} className="text-white" />
              </div>
              Dine-in Management
            </h1>
            <p className="text-gray-600 text-lg">Manage restaurant Dine-in orders</p>
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl hover:from-orange-600 hover:to-orange-700 transition shadow-lg hover:shadow-xl"
          >
            <RefreshCw size={18} />
            Refresh
          </button>
        </div>

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700" role="alert">
            {errorMessage}
          </div>
        )}

        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
            <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-blue-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Tables</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
                </div>
                <Grid3X3 className="text-blue-500" size={32} />
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-green-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Available</p>
                  <p className="text-3xl font-bold text-green-600">{stats.available}</p>
                </div>
                <CheckCircle className="text-green-500" size={32} />
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-orange-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Occupied</p>
                  <p className="text-3xl font-bold text-orange-600">{stats.occupied}</p>
                </div>
                <Users className="text-orange-500" size={32} />
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-blue-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Reserved</p>
                  <p className="text-3xl font-bold text-blue-600">{stats.reserved}</p>
                </div>
                <Clock className="text-blue-500" size={32} />
              </div>
            </div>
            <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white/90 mb-1">Occupancy</p>
                  <p className="text-3xl font-bold text-white">{stats.occupancyRate}%</p>
                </div>
                <TrendingUp className="text-white" size={32} />
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-md p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search by table number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="available">Available</option>
              <option value="occupied">Occupied</option>
              <option value="reserved">Reserved</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {!errorMessage && filteredTables.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
            No tables found for the selected filters.
          </div>
        ) : filteredTables.map((table) => (
          <div
            key={table._id}
            onClick={() => handleTableClick(table)}
            className={`${getTableStatusColor(table.status)} border-2 rounded-2xl p-4 cursor-pointer transform transition-all duration-300 hover:scale-105 hover:shadow-2xl relative overflow-hidden group`}
          >
            <div className="absolute inset-0 opacity-5">
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
                  backgroundSize: '20px 20px'
                }}
              />
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <div className="bg-white rounded-full p-2 shadow-lg">
                  <Grid3X3 size={20} className="text-gray-700" />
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
                    <span className="font-mono font-semibold text-gray-900">{table.currentOrderId.orderNumber}</span>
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
    </div>
  );
};

export default DineIn;

// Kept for the table-detail pages that share the same visual status badge.
// eslint-disable-next-line react-refresh/only-export-components
export const getStatusBadge = (status) => {
  const badges = {
    available: { bg: 'bg-green-100', text: 'text-green-700', label: 'Available', icon: CheckCircle },
    occupied: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Occupied', icon: Users },
    reserved: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Reserved', icon: Clock }
  };
  const badge = badges[status] || badges.available;
  const Icon = badge.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${badge.bg} ${badge.text}`}>
      <Icon size={12} />
      {badge.label}
    </span>
  );
};
