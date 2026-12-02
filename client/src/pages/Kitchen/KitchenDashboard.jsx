import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Clock, ChefHat, CheckCircle, AlertCircle, Flame } from 'lucide-react';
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
        waitTime: item.waitTime,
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

const KitchenDashboard = () => {
  const [queue, setQueue] = useState({ newItems: [], inProgress: [], almostReady: [] });
  const [stats, setStats] = useState({ newItems: 0, inProgress: 0, almostReady: 0, total: 0 });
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

  const groupedNewItems = useMemo(() => groupByOrder(queue.newItems), [queue.newItems]);

  // Combine inProgress and almostReady so cooking items never disappear from the kitchen board
  const groupedInProgressItems = useMemo(() => {
    const combined = [
      ...(queue.almostReady || []).map((item) => ({ ...item, isAlmostReady: true })),
      ...(queue.inProgress || []).map((item) => ({ ...item, isAlmostReady: false })),
    ];
    return groupByOrder(combined);
  }, [queue.inProgress, queue.almostReady]);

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
    return 'Takeaway';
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
      <ul className="list-disc list-inside space-y-1 text-lg text-gray-700 mb-4 ml-2">
        {Object.values(grouped).map(({ name, totalQty, notes }) => (
          <li key={name} className="text-gray-900">
            {name} {totalQty > 1 && `×${totalQty}`}
            {notes.size > 0 && (
              <span className="block text-sm text-gray-600 mt-1">
                Notes: {Array.from(notes).join('; ')}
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
    const cardBg = isNew
      ? 'bg-orange-100 border-orange-200'
      : order.hasAlmostReady
        ? 'bg-amber-50 border-amber-400'
        : 'bg-green-500/10 border-green-300';

    return (
      <div
        key={order.orderId}
        className={`rounded-xl border-2 ${cardBg} p-4 shadow-md w-full min-h-72 flex flex-col`}
      >
        <div className="flex flex-col mb-3">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="font-bold text-xl text-gray-900">{locationLabel}</h3>
            {!isNew && order.hasAlmostReady && (
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-500 text-white">
                Almost Ready
              </span>
            )}
          </div>
          <div className="text-sm font-mono text-gray-700">#{order.orderNumber}</div>
        </div>

        {renderItemsList(order.items)}

        <div className="flex items-center gap-1 text-sm text-gray-600 mb-4">
          <Clock size={14} />
          {order.waitTime ?? 0} mins ago
        </div>

        <div className="mt-auto">
          <button
            onClick={() => (isNew ? startAllCooking(order) : markAllReady(order))}
            className={`w-full py-3 rounded-lg font-semibold text-white shadow-md transition cursor-pointer ${
              isNew
                ? 'bg-orange-500 hover:bg-orange-600'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {isNew ? 'Start Preparing' : 'Mark Ready'}
          </button>
        </div>
      </div>
    );
  };

  if (loading && queue.newItems.length === 0 && queue.inProgress.length === 0 && queue.almostReady.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-orange-50 to-red-50">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50 p-6">
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-br from-orange-500 to-red-500 p-4 rounded-2xl shadow-xl">
              <ChefHat size={40} className="text-white" />
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-1">Kitchen Dashboard</h1>
              <p className="text-gray-600 text-base sm:text-lg">Manage orders in real-time</p>
            </div>
          </div>

          <button
            onClick={() => fetchQueue()}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl hover:from-orange-600 hover:to-orange-700 transition shadow-lg"
          >
            <Clock size={20} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">New Orders</p>
                <p className="text-4xl font-bold text-blue-700">{newOrderCount}</p>
              </div>
              <AlertCircle className="text-blue-500" size={40} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">In Progress</p>
                <p className="text-4xl font-bold text-orange-700">{inProgressOrderCount}</p>
              </div>
              <Flame className="text-orange-500" size={40} />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Items</p>
                <p className="text-4xl font-bold text-purple-700">{stats.total}</p>
              </div>
              <ChefHat className="text-purple-500" size={40} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-yellow-500 p-3 rounded-lg shadow-md">
              <AlertCircle size={28} className="text-white" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              New Orders ({newOrderCount})
            </h2>
          </div>

          {newOrderCount === 0 ? (
            <div className="bg-white rounded-xl shadow-md p-12 text-center">
              <CheckCircle size={56} className="text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-xl font-medium">No new orders</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {groupedNewItems.map((group) => renderOrderCard(group, 'newItems'))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-blue-500 p-3 rounded-lg shadow-md">
              <Flame size={28} className="text-white" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">
              In Progress ({inProgressOrderCount})
            </h2>
          </div>

          {inProgressOrderCount === 0 ? (
            <div className="bg-white rounded-xl shadow-md p-12 text-center">
              <Clock size={56} className="text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-xl font-medium">No items cooking</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {groupedInProgressItems.map((group) => renderOrderCard(group, 'inProgress'))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default KitchenDashboard;
