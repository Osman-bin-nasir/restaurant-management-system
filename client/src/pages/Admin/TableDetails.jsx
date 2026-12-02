import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Table2, Users, CheckCircle, ShoppingBag, ArrowLeft, Plus, Minus, X, Trash2, Search } from 'lucide-react';
import axios from '../../api/axios';
import { getStatusBadge } from '../Admin/TableManagement.jsx';
import toast from 'react-hot-toast';
import { useSocket } from '../../contexts/SocketContext';

const PAGE_SIZE = 5;
const FIRST_PAGE = 1;

const mapOrderItemsToCart = (order) => {
  const itemMap = new Map();
  (order?.items || []).forEach((item) => {
    const key = item.menuItem?._id || item._id;
    const price = item.priceAtOrder ?? item.menuItem?.price ?? 0;
    const name = item.menuItem?.name || 'Removed Item';
    if (itemMap.has(key)) {
      const existing = itemMap.get(key);
      existing.quantity += item.quantity;
      if (item.status === 'placed') existing.original = false;
    } else {
      itemMap.set(key, {
        _id: key,
        name,
        price,
        quantity: item.quantity,
        notes: item.notes || '',
        original: item.status !== 'placed',
      });
    }
  });
  return Array.from(itemMap.values());
};

const TableDetails = ({
  backPath = '/admin/tables',
  showOrderHistory = true,
  showTotalAmount = true,
}) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const socket = useSocket();

  const [table, setTable] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [currentOrder, setCurrentOrder] = useState(null);

  const [orderHistory, setOrderHistory] = useState([]);
  const [currentPage, setCurrentPage] = useState(FIRST_PAGE);
  const [hasMoreOrders, setHasMoreOrders] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [showOrderModal, setShowOrderModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const loadMoreRef = useRef(null);
  const reqIdRef = useRef(0);
  const currentOrderIdRef = useRef(null);

  useEffect(() => {
    currentOrderIdRef.current = currentOrder?._id || null;
  }, [currentOrder]);

  const fetchOrdersPage = useCallback(
    async (pageToLoad, { reset = false } = {}) => {
      if (!showOrderHistory) return;
      if (!reset && (loadingOrders || !hasMoreOrders)) return;

      setLoadingOrders(true);
      const myReqId = ++reqIdRef.current;

      try {
        const apiPage = Math.max(FIRST_PAGE, pageToLoad || FIRST_PAGE);
        const res = await axios.get('/orders', {
          params: {
            tableId: id,
            limit: PAGE_SIZE,
            page: apiPage,
          },
          cacheTtl: 0,
        });
        if (reqIdRef.current !== myReqId) return;

        const incoming = res.data?.orders || [];

        setOrderHistory((prev) => {
          const base = reset ? [] : prev;
          const seen = new Set(base.map((o) => o._id || o.orderNumber));
          let newCount = 0;
          const merged = [...base];

          for (const o of incoming) {
            const key = o._id || o.orderNumber;
            if (!seen.has(key)) {
              seen.add(key);
              merged.push(o);
              newCount += 1;
            }
          }

          if (newCount === 0 || incoming.length < PAGE_SIZE) {
            setHasMoreOrders(false);
          } else {
            setHasMoreOrders(true);
            setCurrentPage(apiPage);
          }

          return merged;
        });
      } catch (err) {
        toast.error(err.response?.data?.message || err.message || 'Failed to load orders');
        setHasMoreOrders(false);
      } finally {
        if (reqIdRef.current === myReqId) setLoadingOrders(false);
      }
    },
    [id, showOrderHistory, loadingOrders, hasMoreOrders],
  );

  const clearTableById = useCallback(async (tableIdToClear) => {
    if (!tableIdToClear) return;
    try {
      await axios.post(`/tables/${tableIdToClear}/clear`, {
        status: 'available',
        currentOrderId: null,
      });
      setTable((prev) =>
        prev ? { ...prev, status: 'available', currentOrderId: null } : prev,
      );
      setCurrentOrder(null);
      setCart([]);
      setCustomerName('');
      toast.success('Table is now available.');
    } catch (err) {
      console.error('Failed to clear order:', err);
      toast.error(err.response?.data?.message || 'Failed to update table status.');
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [tableRes, menuRes] = await Promise.all([
        axios.get(`/tables/${id}`, { cacheTtl: 0 }),
        axios.get('/menu'),
      ]);

      if (!tableRes.data?.success) throw new Error('Failed to fetch table details');

      const fetchedTable = tableRes.data.table;
      setTable(fetchedTable);
      setMenuItems((menuRes.data?.MenuItems || []).filter((item) => item.availability));

      const activeOrderId = fetchedTable.currentOrderId?._id || fetchedTable.currentOrderId;
      if (activeOrderId) {
        try {
          const orderRes = await axios.get(`/orders/${activeOrderId}`, { cacheTtl: 0 });
          if (orderRes.data?.success && orderRes.data.order?.items?.length > 0) {
            setCurrentOrder(orderRes.data.order);
            setCustomerName(orderRes.data.order.customerName || '');
            setCart(mapOrderItemsToCart(orderRes.data.order));
          } else {
            await clearTableById(fetchedTable._id);
          }
        } catch {
          await clearTableById(fetchedTable._id);
        }
      } else {
        setCurrentOrder(null);
        setCart([]);
        setCustomerName('');
      }
    } catch (err) {
      const errorMessage =
        err.response?.status === 404
          ? 'Table or order not found'
          : err.message || 'Error fetching table details';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [id, clearTableById]);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      fetchData();
      if (showOrderHistory) {
        setCurrentPage(FIRST_PAGE);
        setHasMoreOrders(true);
        fetchOrdersPage(FIRST_PAGE, { reset: true });
      }
    });
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, showOrderHistory]);

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === 'Escape' && showOrderModal) setShowOrderModal(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showOrderModal]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleOrderUpdate = (updatedOrder) => {
      if (currentOrderIdRef.current && updatedOrder._id === currentOrderIdRef.current) {
        setCurrentOrder(updatedOrder);
        toast.success('Order has been updated!');
      }
      const updatedTableId = updatedOrder.tableId?._id || updatedOrder.tableId;
      if (showOrderHistory && updatedTableId === id) {
        fetchOrdersPage(FIRST_PAGE, { reset: true });
      }
    };

    const handleTableUpdate = (updatedTable) => {
      if (updatedTable._id === id) {
        setTable(updatedTable);
        if (updatedTable.status === 'available') {
          setCurrentOrder(null);
          setCart([]);
          setCustomerName('');
          toast.success(`Table ${updatedTable.tableNumber} is now available!`);
        }
      }
    };

    socket.on('orderUpdated', handleOrderUpdate);
    socket.on('tableUpdated', handleTableUpdate);

    return () => {
      socket.off('orderUpdated', handleOrderUpdate);
      socket.off('tableUpdated', handleTableUpdate);
    };
  }, [socket, id, showOrderHistory, fetchOrdersPage]);

  useEffect(() => {
    if (!showOrderHistory) return undefined;
    const el = loadMoreRef.current;
    if (!el || !hasMoreOrders) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && !loadingOrders) {
          fetchOrdersPage(currentPage + 1);
        }
      },
      { root: null, rootMargin: '200px', threshold: 0 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [showOrderHistory, currentPage, hasMoreOrders, loadingOrders, fetchOrdersPage]);

  const filteredMenuItems = useMemo(
    () =>
      menuItems.filter((item) =>
        (item.name || '').toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [menuItems, searchTerm],
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart],
  );

  const handleOpenModal = () => {
    if (currentOrder) setCart([]);
    setShowOrderModal(true);
  };

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((c) => c._id === item._id);
      if (existing) {
        return prev.map((c) => (c._id === item._id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { ...item, quantity: 1, notes: '', original: false }];
    });
  };

  const updateQuantity = (itemId, newQuantity) => {
    if (newQuantity <= 0) {
      setCart((prev) => prev.filter((c) => c._id !== itemId));
    } else {
      setCart((prev) =>
        prev.map((c) => (c._id === itemId ? { ...c, quantity: newQuantity } : c)),
      );
    }
  };

  const handleOrderSuccess = (order, successMessage, isNewOrder) => {
    setCurrentOrder(order);
    if (isNewOrder) {
      setTable((prev) => (prev ? { ...prev, status: 'occupied', currentOrderId: order } : prev));
    }
    setCart(mapOrderItemsToCart(order));
    setShowOrderModal(false);
    toast.success(successMessage);

    if (showOrderHistory) {
      fetchOrdersPage(FIRST_PAGE, { reset: true });
    }
  };

  const proceedWithUpdate = async () => {
    try {
      const items = cart.map(({ _id, quantity, notes }) => ({ menuItem: _id, quantity, notes }));
      const res = await axios.post(`/orders/${currentOrder._id}/items`, { items });
      if (!res.data?.success) throw new Error(res.data?.message || 'Failed to update order');

      const updatedOrder = res.data.order;
      if (!updatedOrder?.items?.length) {
        await clearTableById(table._id);
        toast.success('Order updated, but no items left. Table is now available.');
      } else {
        handleOrderSuccess(updatedOrder, 'Order updated successfully!', false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update order');
    }
  };

  const handleUpdateConfirmation = () => {
    toast(
      (t) => (
        <div className="bg-white p-6 rounded-xl shadow-2xl text-center max-w-md w-full mx-auto">
          <p className="font-semibold text-xl mb-3 text-gray-800">Confirm Order Update</p>
          <p className="text-sm text-gray-600 mb-5">
            Are you sure you want to add these items to the current order?
          </p>
          <div className="flex justify-center gap-4">
            <button
              className="px-6 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg font-semibold text-gray-800 transition"
              onClick={() => toast.dismiss(t.id)}
            >
              Cancel
            </button>
            <button
              className="px-6 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg font-semibold transition"
              onClick={() => {
                toast.dismiss(t.id);
                proceedWithUpdate();
              }}
            >
              Confirm
            </button>
          </div>
        </div>
      ),
      {
        position: 'top-center',
        duration: Infinity,
        style: { background: 'transparent', boxShadow: 'none', padding: 0 },
      },
    );
  };

  const handleSubmitOrder = async () => {
    if (currentOrder) {
      handleUpdateConfirmation();
      return;
    }

    try {
      const orderData = {
        type: 'dine-in',
        tableId: table._id,
        customerName: customerName.trim() || 'Guest',
        items: cart.map(({ _id, quantity, notes }) => ({ menuItem: _id, quantity, notes })),
      };

      const res = await axios.post('/orders', orderData);
      if (!res.data?.success) throw new Error(res.data?.message || 'Failed to create order');

      handleOrderSuccess(res.data.order, 'Order created successfully!', true);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to create order');
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!currentOrder) return;

    try {
      const targetStatus = newStatus === 'in-kitchen' ? 'placed' : 'ready';
      const itemIdsToUpdate = currentOrder.items
        .filter((item) => item.status === targetStatus)
        .map((item) => item._id);

      if (itemIdsToUpdate.length === 0) {
        toast.error(`No items eligible to be marked as ${newStatus}!`);
        return;
      }

      const res = await axios.patch(`/orders/${currentOrder._id}/items/status`, {
        itemIds: itemIdsToUpdate,
        newStatus,
      });

      setCurrentOrder(res.data.order);
      toast.success(`Items marked as ${newStatus}!`);

      if (showOrderHistory) {
        fetchOrdersPage(FIRST_PAGE, { reset: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to update status to ${newStatus}`);
    }
  };

  const handleRemoveItem = (itemId) => {
    toast(
      (t) => (
        <div className="bg-white p-6 rounded-xl shadow-2xl text-center max-w-md w-full mx-auto">
          <p className="font-semibold text-xl mb-3 text-gray-800">Confirm Removal</p>
          <p className="text-sm text-gray-600 mb-5">
            Are you sure you want to remove this item from the order?
          </p>
          <div className="flex justify-center gap-4">
            <button
              className="px-6 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg font-semibold text-gray-800 transition"
              onClick={() => toast.dismiss(t.id)}
            >
              Cancel
            </button>
            <button
              className="px-6 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold transition"
              onClick={async () => {
                toast.dismiss(t.id);
                try {
                  const res = await axios.delete(`/orders/${currentOrder._id}/items/${itemId}`);
                  if (res.data?.success) {
                    if (!res.data.order?.items?.length) {
                      await clearTableById(table._id);
                    } else {
                      setCurrentOrder(res.data.order);
                      toast.success('Item removed successfully!');
                    }
                  } else {
                    throw new Error(res.data?.message || 'Failed to remove item');
                  }
                } catch (err) {
                  toast.error(err.response?.data?.message || err.message || 'Failed to remove item');
                }
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ),
      {
        position: 'top-center',
        duration: Infinity,
        style: { background: 'transparent', boxShadow: 'none', padding: 0 },
      },
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-orange-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-md p-6 text-center">
          <p className="text-red-600 text-lg font-semibold">{error}</p>
          <button
            onClick={() => navigate(backPath)}
            className="mt-4 inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl hover:from-orange-600 hover:to-orange-700 transition shadow-lg"
          >
            <ArrowLeft size={18} />
            Back to Tables
          </button>
        </div>
      </div>
    );
  }

  if (!table) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2 flex items-center gap-3">
              <div className="bg-gradient-to-br from-orange-400 to-orange-600 p-3 rounded-2xl shadow-lg">
                <Table2 size={32} className="text-white" />
              </div>
              Table {table.tableNumber} Details
            </h1>
            <p className="text-gray-600 text-base sm:text-lg">View and update current order</p>
          </div>
          <button
            onClick={() => navigate(backPath)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl hover:from-orange-600 hover:to-orange-700 transition shadow-lg"
          >
            <ArrowLeft size={18} />
            Back to Tables
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-blue-500">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Table Information</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Table Number:</span>
              <span className="font-semibold text-gray-900">{table.tableNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Capacity:</span>
              <span className="font-semibold text-gray-900 flex items-center gap-2">
                <Users size={18} /> {table.capacity} Seats
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Status:</span>
              {getStatusBadge(table.status)}
            </div>
            {table.currentOrderId && (
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Current Order:</span>
                <span className="font-mono font-semibold text-gray-900">
                  {table.currentOrderId.orderNumber || currentOrder?.orderNumber}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={handleOpenModal}
            className="mt-5 w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl font-bold hover:from-orange-600 hover:to-orange-700 transition flex items-center justify-center gap-2 shadow-lg"
          >
            <Plus size={20} />
            {currentOrder ? 'Add Items to Order' : 'Create Order'}
          </button>
        </div>

        {currentOrder && (
          <div className="bg-white rounded-2xl shadow-md p-6 border-l-4 border-orange-500">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Current Order</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Order Number:</span>
                <span className="font-mono font-semibold text-gray-900">{currentOrder.orderNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Customer:</span>
                <span className="font-semibold text-gray-900">{currentOrder.customerName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Status:</span>
                <span
                  className={`font-semibold capitalize ${
                    currentOrder.status === 'ready' || currentOrder.status === 'served'
                      ? 'text-green-600'
                      : 'text-orange-600'
                  }`}
                >
                  {currentOrder.status}
                </span>
              </div>
              {showTotalAmount && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Total Amount:</span>
                  <span className="font-bold text-orange-600">
                    ₹{Number(currentOrder.totalAmount || 0).toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Created At:</span>
                <span className="font-semibold text-gray-900">
                  {new Date(currentOrder.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Waiter:</span>
                <span className="font-semibold text-gray-900">
                  {currentOrder.waiterId?.name || 'N/A'}
                </span>
              </div>

              <div className="border-t pt-4">
                <h3 className="text-md font-semibold text-gray-900 mb-2">Items</h3>
                {currentOrder.items?.length === 0 ? (
                  <p className="text-gray-500">No items in this order.</p>
                ) : (
                  currentOrder.items.map((item) => {
                    const unitPrice = item.priceAtOrder ?? item.menuItem?.price ?? 0;
                    return (
                      <div key={item._id} className="flex items-center justify-between mb-2">
                        <div className="flex-1">
                          <span className="text-gray-700">
                            {item.menuItem?.name || 'Removed Item'} × {item.quantity}
                            {item.notes && <span className="text-xs text-gray-500"> ({item.notes})</span>}
                          </span>
                          <span
                            className={`ml-2 text-xs font-semibold ${
                              item.status === 'ready'
                                ? 'text-green-600'
                                : item.status === 'served'
                                  ? 'text-blue-600'
                                  : item.status === 'in-kitchen'
                                    ? 'text-orange-600'
                                    : item.status === 'cancelled'
                                      ? 'text-red-600'
                                      : 'text-gray-600'
                            }`}
                          >
                            ({item.status})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {showTotalAmount && (
                            <span className="font-semibold text-gray-900">
                              ₹{(unitPrice * item.quantity).toFixed(2)}
                            </span>
                          )}
                          {(item.status === 'placed' || item.status === 'in-kitchen') && (
                            <button
                              onClick={() => handleRemoveItem(item._id)}
                              className="text-red-500 hover:text-red-700 p-1 rounded-full transition"
                              title="Remove Item"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex gap-2 pt-2">
                {currentOrder.items?.some((item) => item.status === 'placed') && (
                  <button
                    onClick={() => handleUpdateStatus('in-kitchen')}
                    className="flex-1 bg-gradient-to-r from-yellow-500 to-yellow-600 text-white py-2.5 rounded-xl font-bold hover:from-yellow-600 hover:to-yellow-700 transition shadow-lg"
                  >
                    Send to Kitchen
                  </button>
                )}
                {currentOrder.items?.some((item) => item.status === 'ready') && (
                  <button
                    onClick={() => handleUpdateStatus('served')}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white py-2.5 rounded-xl font-bold hover:from-blue-600 hover:to-blue-700 transition shadow-lg"
                  >
                    Mark as Served
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {showOrderHistory && (
        <div className="bg-white rounded-2xl shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Order History</h2>
          {orderHistory.length === 0 && !loadingOrders ? (
            <p className="text-gray-500 text-center py-6">No previous orders for this table.</p>
          ) : (
            <div className="space-y-3">
              {orderHistory.map((order) => (
                <div
                  key={order._id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 rounded-xl border border-gray-100"
                >
                  <div>
                    <p className="font-mono font-semibold text-gray-900">{order.orderNumber}</p>
                    <p className="text-sm text-gray-600">
                      {order.customerName} • {new Date(order.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {showTotalAmount && (
                      <span className="font-bold text-gray-900">
                        ₹{Number(order.totalAmount || 0).toFixed(2)}
                      </span>
                    )}
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-200 text-gray-800 capitalize">
                      {order.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div ref={loadMoreRef} className="h-4" />
          {loadingOrders && (
            <p className="text-center text-sm text-gray-500 py-3">Loading more orders...</p>
          )}
        </div>
      )}

      {showOrderModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[95vw] h-[90vh] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold mb-1">
                  {currentOrder
                    ? `Add Items to Order ${currentOrder.orderNumber}`
                    : 'Create Order'}{' '}
                  - Table {table.tableNumber}
                </h2>
                <p className="text-white/90 text-xs">Capacity: {table.capacity} persons</p>
              </div>
              <button
                onClick={() => setShowOrderModal(false)}
                className="bg-white/20 hover:bg-white/30 p-2 rounded-xl transition"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              <div className="flex-1 p-6 bg-gray-50 overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <h3 className="text-lg font-bold text-gray-900">Select Items</h3>
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                      type="text"
                      placeholder="Search menu items..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredMenuItems.length === 0 ? (
                    <div className="col-span-full text-center py-12">
                      <p className="text-gray-500 text-lg">No items found</p>
                    </div>
                  ) : (
                    filteredMenuItems.map((item) => {
                      const inCart = cart.find((c) => c._id === item._id);
                      return (
                        <button
                          type="button"
                          key={item._id}
                          className="bg-white rounded-2xl shadow-md p-5 hover:shadow-xl transition cursor-pointer relative border-2 border-gray-200 hover:border-orange-500 text-center"
                          onClick={() => addToCart(item)}
                        >
                          {inCart && (
                            <div className="absolute -top-2 -right-2 bg-orange-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold shadow-lg">
                              {inCart.quantity}
                            </div>
                          )}
                          <h4 className="font-bold text-gray-900 text-base mb-1">{item.name}</h4>
                          <span className="text-orange-600 font-bold text-base">₹{item.price}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="w-full lg:w-96 bg-white border-t lg:border-t-0 lg:border-l border-gray-200 flex flex-col">
                <div className="p-5 border-b border-gray-200">
                  <h3 className="text-lg font-bold text-gray-900 mb-3">
                    {currentOrder ? 'New Items to Add' : 'Order Summary'}
                  </h3>
                  <input
                    type="text"
                    placeholder="Customer Name *"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    disabled={Boolean(currentOrder)}
                  />
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {cart.length === 0 ? (
                    <div className="text-center py-10">
                      <ShoppingBag size={44} className="text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">No items added</p>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={item._id} className="bg-gray-50 rounded-xl p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <h4 className="font-bold text-gray-900 text-sm">{item.name}</h4>
                            <p className="text-xs text-gray-600">
                              ₹{item.price} × {item.quantity}
                            </p>
                          </div>
                          <span className="font-bold text-orange-600">
                            ₹{(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQuantity(item._id, item.quantity - 1)}
                              className="w-6 h-6 bg-gray-200 text-gray-700 rounded flex items-center justify-center hover:bg-gray-300"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="font-semibold text-gray-900 mx-2">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item._id, item.quantity + 1)}
                              className="w-6 h-6 bg-orange-500 text-white rounded flex items-center justify-center hover:bg-orange-600"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <button
                            onClick={() => updateQuantity(item._id, 0)}
                            className="text-red-500 hover:text-red-600 text-xs font-semibold flex items-center gap-1"
                          >
                            <Trash2 size={12} />
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-5 border-t border-gray-200 bg-gray-50">
                  {showTotalAmount && (
                    <div className="flex items-center justify-between text-lg font-bold mb-4">
                      <span className="text-gray-900">
                        {currentOrder ? 'New Items Total:' : 'Total:'}
                      </span>
                      <span className="text-orange-600">₹{cartTotal.toFixed(2)}</span>
                    </div>
                  )}
                  <button
                    onClick={handleSubmitOrder}
                    disabled={!customerName.trim() || cart.length === 0}
                    className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white py-3 rounded-xl font-bold hover:from-green-600 hover:to-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg"
                  >
                    <CheckCircle size={20} />
                    {currentOrder ? 'Confirm Update Order' : 'Create Order'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableDetails;
