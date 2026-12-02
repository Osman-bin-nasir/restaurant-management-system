import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axios.js';
import {
  ArrowLeft,
  CheckCircle,
  Percent,
  Smartphone,
  Banknote,
  CreditCard,
  Receipt,
  Printer,
  Package,
  User,
  ShoppingBag,
  Trash2,
  Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';

const TAX_RATE = 0.05;

const PAYMENT_METHODS = [
  { id: 'cash', name: 'Cash', icon: Banknote },
  { id: 'card', name: 'Card', icon: CreditCard },
  { id: 'upi', name: 'UPI', icon: Smartphone },
  { id: 'cheque', name: 'Cheque', icon: Receipt },
];

const PRINT_STYLES = `
@media print {
  body * { visibility: hidden; }
  #printable-bill, #printable-bill * { visibility: visible; }
  #printable-bill { position: absolute; left: 0; top: 0; width: 100%; }
  .no-print, .no-print * { display: none !important; }
}
`;

const ParcelBilling = () => {
  const navigate = useNavigate();

  const [menuItems, setMenuItems] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState('fixed');
  const [processing, setProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const printedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const fetchMenuItems = async () => {
      try {
        const { data } = await axios.get('/menu');
        const items = data.MenuItems || [];
        if (active) setMenuItems(items.filter((item) => item.availability));
      } catch (err) {
        if (active) {
          toast.error('Failed to fetch menu items');
          setMenuItems([]);
        }
        console.error(err);
      }
    };
    fetchMenuItems();
    return () => {
      active = false;
    };
  }, []);

  const addItemToOrder = (menuItem) => {
    setSelectedItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.menuItem._id === menuItem._id);
      if (existingIndex !== -1) {
        return prev.map((item, idx) =>
          idx === existingIndex ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { menuItem, quantity: 1, notes: '' }];
    });
  };

  const updateQuantity = (index, newQuantity) => {
    if (newQuantity < 1) return;
    setSelectedItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, quantity: newQuantity } : item)),
    );
  };

  const updateNotes = (index, notes) => {
    setSelectedItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, notes } : item)),
    );
  };

  const removeItem = (index) => {
    setSelectedItems((prev) => prev.filter((_, i) => i !== index));
  };

  const totals = useMemo(() => {
    const subtotal = selectedItems.reduce(
      (sum, item) => sum + item.menuItem.price * item.quantity,
      0,
    );
    const numericDiscount = Number(discount) || 0;
    const discountAmount =
      discountType === 'percentage'
        ? (subtotal * numericDiscount) / 100
        : numericDiscount;
    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const taxAmount = afterDiscount * TAX_RATE;
    const beforeRoundOff = afterDiscount + taxAmount;
    const finalAmount = Math.round(beforeRoundOff);
    const roundOffAmount = finalAmount - beforeRoundOff;

    return {
      subtotal,
      discountAmount,
      afterDiscount,
      taxAmount,
      roundOffAmount,
      finalAmount,
    };
  }, [selectedItems, discount, discountType]);

  const handleProcessPayment = async () => {
    if (processing) return;

    if (!customerName.trim()) {
      toast.error('Customer name is required');
      return;
    }

    if (selectedItems.length === 0) {
      toast.error('Please add at least one item to the order');
      return;
    }

    if (!paymentMethod) {
      toast.error('Please select a payment method');
      return;
    }

    if (discount < 0 || (discountType === 'percentage' && discount > 100)) {
      toast.error('Invalid discount value');
      return;
    }

    if (discountType === 'fixed' && discount > totals.subtotal) {
      toast.error('Discount cannot exceed total amount');
      return;
    }

    setProcessing(true);
    try {
      // Send raw discount value matching ParcelOrder schema (percentage or fixed)
      const orderData = {
        items: selectedItems.map((item) => ({
          menuItem: item.menuItem._id,
          quantity: item.quantity,
          notes: item.notes,
        })),
        customerName: customerName.trim(),
        customerPhone: '',
        paymentMethod,
        discount: Number(discount) || 0,
        discountType,
      };

      const response = await axios.post('/parcel', orderData);

      if (response.data.success) {
        toast.success('Parcel order created and paid successfully!');
        setCreatedOrder(response.data.order);
        setPaymentSuccess(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment processing failed');
      console.error(err);
    } finally {
      setProcessing(false);
    }
  };

  const resetForNewOrder = () => {
    printedRef.current = false;
    setPaymentSuccess(false);
    setCreatedOrder(null);
    setSelectedItems([]);
    setCustomerName('');
    setDiscount(0);
    setDiscountType('fixed');
    setPaymentMethod('cash');
  };

  const printBill = () => {
    window.print();
  };

  useEffect(() => {
    if (paymentSuccess && !printedRef.current) {
      printedRef.current = true;
      const timer = setTimeout(printBill, 600);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [paymentSuccess]);

  const filteredMenuItems = useMemo(
    () =>
      menuItems.filter((item) =>
        (item.name || '').toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [menuItems, searchTerm],
  );

  if (paymentSuccess && createdOrder) {
    return (
      <div className="min-h-screen bg-gray-50">
        <style>{PRINT_STYLES}</style>

        <div className="flex flex-col items-center justify-center p-6">
          <div className="bg-white rounded-xl shadow-lg max-w-2xl w-full overflow-hidden">
            <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-6 text-center">
              <CheckCircle className="mx-auto mb-2" size={56} />
              <h2 className="text-2xl font-bold">Payment Successful!</h2>
              <p className="mt-1 text-lg">
                Amount Paid: <span className="font-bold">₹{totals.finalAmount.toFixed(2)}</span>
              </p>
            </div>

            <div id="printable-bill" className="p-6 bg-white font-mono text-sm">
              <div className="text-center mb-4">
                <h1 className="text-xl font-bold">RestroManager</h1>
                <p className="text-xs leading-tight mt-1">Parcel Counter</p>
                <div className="border-t border-dashed border-gray-400 my-2"></div>
              </div>

              <div className="text-xs space-y-1 mb-3">
                <div>PARCEL ORDER</div>
                <div className="flex justify-between">
                  <span>Bill No. {createdOrder.orderNumber}</span>
                  <span>
                    Time{' '}
                    {new Date().toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </span>
                </div>
                <div>Date {new Date().toLocaleDateString('en-GB')}</div>
                <div>Customer: {createdOrder.customerName}</div>
                <div className="border-t border-dashed border-gray-400 my-2"></div>
              </div>

              <table className="w-full text-xs mb-3">
                <thead>
                  <tr>
                    <th className="text-left pb-1">DESC</th>
                    <th className="text-center pb-1 px-2">QTY</th>
                    <th className="text-right pb-1 px-2">RATE</th>
                    <th className="text-right pb-1">AMT</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={4} className="border-t border-dashed border-gray-400"></td>
                  </tr>
                  {selectedItems.map((item, idx) => (
                    <React.Fragment key={idx}>
                      <tr>
                        <td className="py-1">{item.menuItem.name}</td>
                        <td className="text-center py-1 px-2">{item.quantity}pc</td>
                        <td className="text-right py-1 px-2">{item.menuItem.price.toFixed(2)}</td>
                        <td className="text-right py-1">
                          {(item.menuItem.price * item.quantity).toFixed(2)}
                        </td>
                      </tr>
                      {item.notes && (
                        <tr>
                          <td colSpan={4} className="text-xs text-gray-600 pb-1">
                            Note: {item.notes}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-dashed border-gray-400 my-2"></div>

              <div className="text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Round Off</span>
                  <span>
                    {totals.roundOffAmount >= 0 ? '+' : ''}
                    {totals.roundOffAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-base">
                  <span>GRAND TOTAL</span>
                  <span>{totals.finalAmount.toFixed(2)}</span>
                </div>
                <div className="text-center">Paid By {paymentMethod.toUpperCase()}</div>
              </div>

              <div className="border-t border-dashed border-gray-400 my-3"></div>

              <div className="text-xs">
                <div className="text-center font-semibold mb-2">Tax Details</div>
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="text-left">Tax Desc</th>
                      <th className="text-right px-2">Sales</th>
                      <th className="text-right">Tax Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>CGST 2.5%</td>
                      <td className="text-right px-2">{totals.afterDiscount.toFixed(2)}</td>
                      <td className="text-right">{(totals.taxAmount / 2).toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>SGST 2.5%</td>
                      <td className="text-right px-2">{totals.afterDiscount.toFixed(2)}</td>
                      <td className="text-right">{(totals.taxAmount / 2).toFixed(2)}</td>
                    </tr>
                    <tr className="border-t border-gray-400">
                      <td className="font-semibold">Total Tax</td>
                      <td className="text-right px-2"></td>
                      <td className="text-right font-semibold">{totals.taxAmount.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {totals.discountAmount > 0 && (
                <div className="text-xs mt-2">
                  <div className="flex justify-between">
                    <span>Discount {discountType === 'percentage' ? `(${discount}%)` : ''}:</span>
                    <span>-₹{totals.discountAmount.toFixed(2)}</span>
                  </div>
                </div>
              )}

              <div className="border-t border-dashed border-gray-400 my-3"></div>

              <div className="text-center text-xs">
                <p className="font-semibold">Thank You.</p>
                <p>Please Visit Again</p>
                {createdOrder.estimatedReadyTime && (
                  <p className="mt-2">
                    Est. Ready:{' '}
                    {new Date(createdOrder.estimatedReadyTime).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </p>
                )}
              </div>
            </div>

            <div className="no-print p-6 bg-gray-50 flex flex-wrap gap-3">
              <button
                onClick={printBill}
                className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white py-3 rounded-lg font-semibold flex items-center justify-center gap-2 hover:from-blue-600 hover:to-blue-700 transition shadow"
              >
                <Printer size={20} />
                Print Bill
              </button>
              <button
                onClick={resetForNewOrder}
                className="flex-1 bg-orange-500 text-white py-3 rounded-lg font-semibold hover:bg-orange-600 transition shadow"
              >
                New Parcel Order
              </button>
              <button
                onClick={() => navigate('/cashier/dashboard')}
                className="flex-1 bg-gray-200 text-gray-800 py-3 rounded-lg font-medium hover:bg-gray-300 transition"
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen bg-gray-50 flex flex-col lg:flex-row lg:overflow-hidden">
      <div className="flex-1 flex flex-col lg:overflow-hidden">
        <div className="flex-shrink-0 px-6 py-3 bg-gray-50 border-b border-gray-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Package className="text-orange-600" size={28} />
              <div>
                <h1 className="text-xl font-bold text-gray-900">Create Parcel Order</h1>
                <p className="text-xs text-gray-600 mt-0.5">Add items and process payment</p>
              </div>
            </div>
            <button
              onClick={() => navigate('/cashier/dashboard')}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100"
            >
              <ArrowLeft size={18} />
              Back to Dashboard
            </button>
          </div>
        </div>

        <div className="flex-1 px-6 pb-6 pt-4 lg:overflow-hidden">
          <div className="bg-white p-4 rounded-xl shadow-md border border-gray-100 h-full flex flex-col lg:overflow-hidden">
            <div className="mb-3">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Select Items</h2>
              <input
                type="text"
                placeholder="Search menu items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>

            <div className="flex-1 overflow-auto mb-3">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {filteredMenuItems.map((item) => (
                  <button
                    key={item._id}
                    onClick={() => addItemToOrder(item)}
                    className="p-3 bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg hover:from-orange-100 hover:to-orange-200 transition border border-orange-200 text-left"
                  >
                    <p className="font-semibold text-sm text-gray-900">{item.name}</p>
                    <p className="text-xs text-gray-600">{item.category}</p>
                    <p className="text-sm font-bold text-orange-600 mt-1">₹{item.price.toFixed(2)}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 mb-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Payment Method
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const selected = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      aria-pressed={selected}
                      className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        selected
                          ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon size={16} />
                      <span>{method.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t pt-3">
              <label className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1">
                <Percent size={16} />
                Discount (Optional)
              </label>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="px-2 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                >
                  <option value="fixed">Fixed (₹)</option>
                  <option value="percentage">Percentage (%)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  max={discountType === 'percentage' ? 100 : totals.subtotal}
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="col-span-2 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full lg:w-96 bg-white shadow-2xl border-t lg:border-t-0 lg:border-l border-gray-200 flex flex-col lg:overflow-hidden">
        <div className="flex-shrink-0 bg-gradient-to-r from-orange-500 to-orange-600 text-white p-4">
          <h2 className="text-xl font-bold">Payment Details</h2>
        </div>

        <div className="flex-1 flex flex-col lg:overflow-hidden">
          <div className="flex-1 overflow-auto p-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                <User className="inline mr-1" size={14} />
                Customer Name *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter customer name"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
              />
            </div>

            <div>
              <h3 className="font-bold mb-2 text-gray-900 text-sm flex items-center gap-2">
                <ShoppingBag size={16} />
                Selected Items ({selectedItems.length})
              </h3>
              {selectedItems.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <ShoppingBag size={48} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No items selected</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedItems.map((item, index) => (
                    <div key={item.menuItem._id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <p className="font-semibold text-sm text-gray-900">{item.menuItem.name}</p>
                          <p className="text-xs text-gray-500">{item.menuItem.category}</p>
                        </div>
                        <button
                          onClick={() => removeItem(index)}
                          className="text-red-500 hover:text-red-700 ml-2"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <input
                        type="text"
                        placeholder="Add notes..."
                        value={item.notes}
                        onChange={(e) => updateNotes(index, e.target.value)}
                        className="w-full mb-2 px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-orange-500"
                      />

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateQuantity(index, item.quantity - 1)}
                            className="w-7 h-7 bg-gray-200 rounded hover:bg-gray-300 flex items-center justify-center font-bold"
                          >
                            -
                          </button>
                          <span className="w-10 text-center font-semibold text-sm">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(index, item.quantity + 1)}
                            className="w-7 h-7 bg-gray-200 rounded hover:bg-gray-300 flex items-center justify-center"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <p className="font-bold text-sm text-orange-600">
                          ₹{(item.menuItem.price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex-shrink-0 p-4 space-y-4 bg-white border-t border-gray-200">
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 space-y-2 border border-orange-200">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">Subtotal:</span>
                <span className="font-semibold text-gray-900">₹{totals.subtotal.toFixed(2)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-700">Discount:</span>
                  <span className="font-semibold text-green-600">
                    -₹{totals.discountAmount.toFixed(2)}
                    {discountType === 'percentage' && ` (${discount}%)`}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">Tax (5%):</span>
                <span className="font-semibold text-gray-900">₹{totals.taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">Round Off:</span>
                <span className="font-semibold text-gray-900">
                  {`${totals.roundOffAmount >= 0 ? '+' : ''}₹${totals.roundOffAmount.toFixed(2)}`}
                </span>
              </div>
              <div className="border-t-2 border-orange-300 pt-2 flex justify-between">
                <span className="font-bold text-gray-900">Total Amount:</span>
                <span className="font-bold text-2xl text-orange-600">
                  ₹{totals.finalAmount.toFixed(2)}
                </span>
              </div>
            </div>

            <button
              onClick={handleProcessPayment}
              disabled={processing || selectedItems.length === 0 || !customerName.trim()}
              className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white py-4 rounded-xl font-bold hover:from-green-600 hover:to-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg text-lg"
            >
              {processing ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-white"></div>
                  Processing...
                </>
              ) : (
                <>
                  <ShoppingBag size={22} />
                  Create &amp; Pay ₹{totals.finalAmount.toFixed(2)}
                </>
              )}
            </button>
            <p className="text-xs text-gray-500 text-center">
              Order will be sent to kitchen immediately
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ParcelBilling;
