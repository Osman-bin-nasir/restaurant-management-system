import React, { useState, useEffect } from 'react';
import {
  Table2,
  ShoppingBag,
  Clock,
  CheckCircle,
  AlertCircle,
  Plus,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axios';
import { toWaiterDashboardStats } from '../../utils/waiterDashboard.js';

const WaiterDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({ myOrders: 0, activeOrders: 0, completedToday: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState(null);

  const getStatusColor = (status) => {
    const colors = {
      placed: 'bg-gray-100 text-gray-700 border-gray-200',
      'in-kitchen': 'bg-orange-50 text-orange-700 border-orange-200',
      ready: 'bg-green-50 text-green-700 border-green-200',
      served: 'bg-gray-100 text-gray-800 border-gray-200',
      paid: 'bg-green-50 text-green-700 border-green-200',
      cancelled: 'bg-red-50 text-red-700 border-red-200',
    };
    return colors[status] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  useEffect(() => {
    if (!user?.id) return;

    const controller = new AbortController();

    const fetchWaiterData = async () => {
      try {
        setIsFetching(true);
        setError(null);
        const { data } = await axios.get('/orders', {
          params: { waiterId: user.id, limit: 5 },
          signal: controller.signal,
        });

        if (!Array.isArray(data?.orders) || !data?.stats) {
          throw new Error('Waiter dashboard response was invalid');
        }
        setStats(toWaiterDashboardStats(data.stats));
        setRecentOrders(data.orders);
      } catch (err) {
        if (err.name !== 'CanceledError' && err.message !== 'canceled') {
          console.error('Failed to fetch waiter data:', err);
          setError('Unable to load your orders. Please try again.');
        }
      } finally {
        setIsFetching(false);
      }
    };

    const id = requestAnimationFrame(fetchWaiterData);
    return () => {
      cancelAnimationFrame(id);
      controller.abort();
    };
  }, [user?.id]);

  const refresh = async () => {
    if (!user?.id) return;
    setIsFetching(true);
    setError(null);
    try {
      const { data } = await axios.get('/orders', { params: { waiterId: user.id, limit: 5 }, cacheTtl: 0 });
      if (!Array.isArray(data?.orders) || !data?.stats) {
        throw new Error('Waiter dashboard response was invalid');
      }
      setStats(toWaiterDashboardStats(data.stats));
      setRecentOrders(data.orders);
    } catch (e) {
      console.error(e);
      setError('Unable to load your orders. Please try again.');
    } finally {
      setIsFetching(false);
    }
  };

  return (
    <div className="min-h-full bg-gray-50 p-5 sm:p-8 max-w-7xl mx-auto space-y-7 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">Floor Service</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mt-1">
            Welcome{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-gray-500 mt-1">Manage your tables and live guest orders</p>
        </div>

        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 shadow-xs transition cursor-pointer"
        >
          <RefreshCw size={16} className={isFetching ? 'animate-spin text-orange-500' : 'text-gray-500'} />
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 flex items-center gap-4">
          <div className="bg-orange-50 text-orange-600 p-3.5 rounded-xl">
            <ShoppingBag size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">My Orders</p>
            {isFetching ? (
              <div className="h-8 w-16 bg-gray-200 rounded mt-1 animate-pulse" />
            ) : (
              <p className="text-3xl font-bold text-gray-900 tabular-nums mt-0.5">{stats.myOrders}</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 flex items-center gap-4">
          <div className="bg-orange-50 text-orange-600 p-3.5 rounded-xl">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Active Orders</p>
            {isFetching ? (
              <div className="h-8 w-16 bg-gray-200 rounded mt-1 animate-pulse" />
            ) : (
              <p className="text-3xl font-bold text-gray-900 tabular-nums mt-0.5">{stats.activeOrders}</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 flex items-center gap-4">
          <div className="bg-green-50 text-green-600 p-3.5 rounded-xl">
            <CheckCircle size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Completed Today</p>
            {isFetching ? (
              <div className="h-8 w-16 bg-gray-200 rounded mt-1 animate-pulse" />
            ) : (
              <p className="text-3xl font-bold text-gray-900 tabular-nums mt-0.5">{stats.completedToday}</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <button
          type="button"
          onClick={() => navigate('/waiter/tables')}
          className="bg-orange-500 hover:bg-orange-600 text-white p-6 rounded-2xl shadow-xs transition-colors flex items-center justify-between group cursor-pointer text-left"
        >
          <div className="flex items-center gap-4">
            <div className="bg-white/20 p-3.5 rounded-xl">
              <Table2 size={26} />
            </div>
            <div>
              <p className="text-lg font-bold">View Dine-in Tables</p>
              <p className="text-orange-100 text-xs mt-0.5">Check seating availability &amp; active bills</p>
            </div>
          </div>
          <ChevronRight size={22} className="group-hover:translate-x-1 transition-transform" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/waiter/orders/create')}
          className="bg-white border border-gray-200 hover:border-orange-300 text-gray-900 p-6 rounded-2xl shadow-xs transition-colors flex items-center justify-between group cursor-pointer text-left"
        >
          <div className="flex items-center gap-4">
            <div className="bg-orange-50 text-orange-600 p-3.5 rounded-xl">
              <Plus size={26} />
            </div>
            <div>
              <p className="text-lg font-bold group-hover:text-orange-600 transition-colors">Create New Order</p>
              <p className="text-gray-500 text-xs mt-0.5">Send a dine-in or takeaway ticket to kitchen</p>
            </div>
          </div>
          <ChevronRight size={22} className="text-gray-400 group-hover:text-orange-500 group-hover:translate-x-1 transition-all" />
        </button>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-gray-900">Recent Orders</h2>
          <button
            type="button"
            onClick={() => navigate('/waiter/orders')}
            className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            View all →
          </button>
        </div>

        <div className="[content-visibility:auto] [contain-intrinsic-size:1px_800px] space-y-2.5">
          {isFetching && recentOrders.length === 0 ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 bg-gray-50 rounded-xl animate-pulse">
                <div className="h-4 w-32 bg-gray-200 rounded mb-2" />
                <div className="h-3.5 w-52 bg-gray-100 rounded" />
              </div>
            ))
          ) : !error && recentOrders.length === 0 ? (
            <div className="text-center py-10">
              <AlertCircle size={40} className="text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-gray-600">No orders yet</p>
              <p className="text-xs text-gray-400 mt-0.5">Start taking orders to see them live here.</p>
            </div>
          ) : (
            recentOrders.map((order) => (
              <div
                key={order._id}
                className="flex items-center justify-between gap-4 p-4 bg-gray-50 border border-gray-100 rounded-xl hover:bg-orange-50/50 hover:border-orange-200 transition-colors cursor-pointer"
                onClick={() =>
                  navigate(
                    order.tableId?._id
                      ? `/waiter/tables/${order.tableId._id}`
                      : '/waiter/orders',
                  )
                }
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="bg-white p-2.5 rounded-xl border border-gray-200 shrink-0">
                    <ShoppingBag size={18} className="text-orange-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-bold text-gray-900 truncate">{order.orderNumber}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {order.tableId?.tableNumber ? `Table ${order.tableId.tableNumber}` : 'Parcel'} • {order.items?.length || 0} items
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <p className="font-bold text-gray-900 tabular-nums">₹{order.totalAmount}</p>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border capitalize ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default WaiterDashboard;
