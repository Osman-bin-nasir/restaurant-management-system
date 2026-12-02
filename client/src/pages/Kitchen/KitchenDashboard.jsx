import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Clock, ChefHat, CheckCircle, AlertCircle, Flame, RefreshCw, Package, Utensils } from 'lucide-react';
import axios from '../../api/axios.js';
import toast from 'react-hot-toast';
import { useSocket } from '../../contexts/SocketContext.jsx';

const groupByOrder = (items = []) => {
  const groups = items.reduce((acc, item) => {
    const orderId = item.orderId;
    if (!acc[orderId]) {
      acc[orderId] = {
        orderId,
        orderNumber: item.orderNumber,
        tableNumber: item.tableNumber,
        orderType: item.orderType,
        waitTime: item.waitTime ?? 0,
        items: [],
        maxPriority: 0,
        hasAlmostReady: false,
      };
    }
    acc[orderId].items.push(item);
    acc[orderId].maxPriority = Math.max(acc[orderId].maxPriority, item.priority || 0);
    if (item.isAlmostReady) acc[orderId].hasAlmostReady = true;
    return acc;
  }, {});
  return Object.values(groups);
};

const getWaitTimeBadgeStyle = (mins = 0) => {
  if (mins >= 20) return 'bg-rose-100 text-rose-700 border-rose-200';
  if (mins >= 10) return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-emerald-50 text-emerald-700 border-emerald-200';
};

const KitchenDashboard = () => {
  const [queue, setQueue] = useState({ newItems: [], inProgress: [], almostReady: [] });
  const [stats, setStats] = useState({ newItems: 0, inProgress: 0, almostReady: 0, total: 0 });
  const [orderTypeFilter, setOrderTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const socket = useSocket();

  const fetchQueue = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const { data } = await axios.get('/kitchen/queue', {
        withCredentials: true,
        cacheTtl: 0,
      });

      if (data.success) {
        setQueue({
          newItems: data.queue?.newItems || [],
          inProgress: data.queue?.inProgress || [],
          almostReady: data.queue?.almostReady || [],
        });
        setStats(data.stats || { newItems: 0, inProgress: 0, almostReady: 0, total: 0 });
      }
    } catch (error) {
      console.error('Failed to fetch queue:', error);
      if (!silent) toast.error('Failed to load kitchen queue');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fetchQueue();
    });
    const interval = setInterval(() => {
      if (!document.hidden) fetchQueue({ silent: true });
    }, 30000);
    return () => {
      cancelAnimationFrame(id);
      clearInterval(interval);
    };
  }, [fetchQueue]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleConnect = () => {
      toast.success('Connected to kitchen system');
    };
    const handleNewOrder = (order) => {
      toast.success(`New Order: ${order.orderNumber}`);
      fetchQueue({ silent: true });
    };
    const handleOrderUpdated = () => {
      fetchQueue({ silent: true });
    };
    const handleDisconnect = () => {
      toast.error('Disconnected from kitchen system');
    };

    socket.on('connect', handleConnect);
    socket.on('newOrder', handleNewOrder);
    socket.on('orderUpdated', handleOrderUpdated);
    socket.on('disconnect', handleDisconnect);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('newOrder', handleNewOrder);
      socket.off('orderUpdated', handleOrderUpdated);
      socket.off('disconnect', handleDisconnect);
    };
  }, [socket, fetchQueue]);

  const groupedNewItems = useMemo(() => {
    const groups = groupByOrder(queue.newItems);
    if (orderTypeFilter === 'all') return groups;
    return groups.filter((g) => g.orderType === orderTypeFilter);
  }, [queue.newItems, orderTypeFilter]);

  // Combine inProgress and almostReady so cooking items never disappear from the kitchen board
  const groupedInProgressItems = useMemo(() => {
    const combined = [
      ...(queue.almostReady || []).map((item) => ({ ...item, isAlmostReady: true })),
      ...(queue.inProgress || []).map((item) => ({ ...item, isAlmostReady: false })),
    ];
    const groups = groupByOrder(combined);
    if (orderTypeFilter === 'all') return groups;
    return groups.filter((g) => g.orderType === orderTypeFilter);
  }, [queue.inProgress, queue.almostReady, orderTypeFilter]);

  const newOrderCount = groupedNewItems.length;
  const inProgressOrderCount = groupedInProgressItems.length;

  const startAllCooking = async (order) => {
    const orderId = order.orderId;
    const itemIds = order.items.map((item) => item.itemId);
    if (itemIds.length === 0) return;

    try {
      const { data } = await axios.post(
        '/kitchen/items/start-cooking',
        { items: [{ orderId, itemIds }] },
        { withCredentials: true },
      );

      if (data.success) {
        toast.success(data.message || 'Started cooking all items!');
        fetchQueue({ silent: true });
      }
    } catch (error) {
      console.error('Failed to start cooking:', error);
      toast.error(error.response?.data?.message || 'Failed to start cooking');
    }
  };

  const markAllReady = async (order) => {
    const orderId = order.orderId;
    const itemIds = order.items.map((item) => item.itemId);
    if (itemIds.length === 0) return;

    try {
      const { data } = await axios.post(
        '/kitchen/items/mark-ready',
        { items: [{ orderId, itemIds }] },
        { withCredentials: true },
      );
      if (data.success) {
        toast.success(data.message || 'Marked all items as ready!');
        fetchQueue({ silent: true });
      }
    } catch (error) {
      console.error('Failed to mark ready:', error);
      toast.error(error.response?.data?.message || 'Failed to mark ready');
    }
  };

  const getLocationLabel = (orderType, tableNumber) => {
    if (orderType === 'dine-in') {
      return `Table ${tableNumber || ''}`;
    }
    return 'Takeaway / Parcel';
  };

  const renderItemsList = (items) => {
    const grouped = items.reduce((acc, item) => {
      const name = item.menuItem?.name || 'Unknown';
      if (!acc[name]) {
        acc[name] = { name, totalQty: 0, notes: new Set() };
      }
      acc[name].totalQty += item.quantity || 1;
      if (item.notes) acc[name].notes.add(item.notes);
      return acc;
    }, {});

    return (
      <ul className="space-y-2 mb-4">
        {Object.values(grouped).map(({ name, totalQty, notes }) => (
          <li
            key={name}
            className="flex flex-col rounded-xl bg-slate-50 px-3 py-2 border border-slate-100"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 text-sm sm:text-base">{name}</span>
              <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-bold tabular-nums">
                ×{totalQty}
              </span>
            </div>
            {notes.size > 0 && (
              <span className="mt-1.5 inline-block rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-xs font-medium text-amber-900">
                Note: {Array.from(notes).join('; ')}
              </span>
            )}
          </li>
        ))}
      </ul>
    );
  };

  const renderOrderCard = (order, section) => {
    const locationLabel = getLocationLabel(order.orderType, order.tableNumber);
    const isNew = section === 'newItems';
    const isParcel = order.orderType === 'parcel';
    const topStripe = isNew
      ? 'bg-orange-500'
      : order.hasAlmostReady
        ? 'bg-amber-500'
        : 'bg-emerald-500';
    const waitBadge = getWaitTimeBadgeStyle(order.waitTime);

    return (
      <div
        key={order.orderId}
        className="rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col min-h-72"
      >
        <div className={`h-1.5 w-full ${topStripe}`} />

        <div className="p-4 flex flex-col flex-1">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="min-w-0">
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight truncate">
                {locationLabel}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-xs font-mono font-semibold text-slate-500 whitespace-nowrap">
                  #{order.orderNumber}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                    isParcel
                      ? 'bg-violet-50 text-violet-700'
                      : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {isParcel ? <Package size={11} /> : <Utensils size={11} />}
                  {isParcel ? 'Parcel' : 'Dine-in'}
                </span>
                {!isNew && order.hasAlmostReady && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-amber-500 text-white whitespace-nowrap">
                    Almost Ready
                  </span>
                )}
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border tabular-nums shrink-0 whitespace-nowrap ${waitBadge}`}
            >
              <Clock size={12} />
              {order.waitTime ?? 0}m
            </span>
          </div>

          {renderItemsList(order.items)}

          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={() => (isNew ? startAllCooking(order) : markAllReady(order))}
              className={`w-full py-3 rounded-xl font-bold text-sm text-white shadow-sm transition cursor-pointer active:scale-[0.99] ${
                isNew
                  ? 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 shadow-orange-500/20'
                  : 'bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 shadow-emerald-500/20'
              }`}
            >
              {isNew ? 'Start Preparing' : 'Mark Ready'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (loading && queue.newItems.length === 0 && queue.inProgress.length === 0 && queue.almostReady.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-full bg-slate-50 p-10">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-200 border-t-orange-600" />
          <p className="text-sm font-medium text-slate-500">Loading kitchen tickets…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50 p-5 sm:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="bg-gradient-to-br from-orange-500 to-amber-600 p-3.5 rounded-2xl shadow-md shadow-orange-500/25">
            <ChefHat size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Kitchen Display
            </h1>
            <p className="text-sm text-slate-500">Real-time order tickets &amp; prep queue</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
            {[
              { id: 'all', label: 'All Orders' },
              { id: 'dine-in', label: 'Dine-in' },
              { id: 'parcel', label: 'Parcel' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOrderTypeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  orderTypeFilter === tab.id
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchQueue()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 shadow-xs transition cursor-pointer"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin text-orange-500' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">New Tickets</p>
            <p className="text-3xl font-extrabold text-orange-600 mt-1 tabular-nums">{newOrderCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-orange-50 text-orange-600">
            <AlertCircle size={24} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Cooking Now</p>
            <p className="text-3xl font-extrabold text-emerald-600 mt-1 tabular-nums">{inProgressOrderCount}</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
            <Flame size={24} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Dishes</p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 text-slate-700">
            <ChefHat size={24} />
          </div>
        </div>
      </div>

      {/* Two-column KDS board */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-3 w-3 rounded-full bg-orange-500" />
              <h2 className="text-lg font-extrabold text-slate-900">
                New Orders
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 text-xs font-bold tabular-nums">
                {newOrderCount}
              </span>
            </div>
          </div>

          {newOrderCount === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <CheckCircle size={44} className="text-emerald-400 mx-auto mb-3" />
              <p className="text-slate-700 font-semibold">All caught up</p>
              <p className="text-xs text-slate-400 mt-1">No pending tickets waiting to start</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {groupedNewItems.map((group) => renderOrderCard(group, 'newItems'))}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />
              <h2 className="text-lg font-extrabold text-slate-900">
                In Progress
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold tabular-nums">
                {inProgressOrderCount}
              </span>
            </div>
          </div>

          {inProgressOrderCount === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <Clock size={44} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-700 font-semibold">Kitchen line clear</p>
              <p className="text-xs text-slate-400 mt-1">Items you start preparing will appear here</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {groupedInProgressItems.map((group) => renderOrderCard(group, 'inProgress'))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default KitchenDashboard;
