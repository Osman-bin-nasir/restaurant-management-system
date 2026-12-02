import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../api/axios';
import { Plus, Trash2, Edit, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import ConfirmModal from '../../components/ConfirmModal.jsx';

const formatLocalDate = (date) => {
  const local = new Date(date).toLocaleString('en-CA', { timeZone: 'Asia/Kolkata' });
  return local.split(',')[0];
};

const ExpenseModal = ({ onClose, onSave, expense }) => {
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [category, setCategory] = useState(expense ? expense.category : 'Groceries');
  const [date, setDate] = useState(
    expense ? formatLocalDate(expense.date) : formatLocalDate(new Date()),
  );
  const [description, setDescription] = useState(expense ? expense.description || '' : '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('Please enter a valid positive amount');
      return;
    }

    setSaving(true);
    try {
      const ok = await onSave({
        amount: numericAmount,
        category,
        date,
        description: description.trim(),
        _id: expense?._id,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl w-full max-w-md shadow-2xl">
        <h2 className="text-xl font-bold mb-4 text-gray-800">
          {expense ? 'Edit Expense' : 'Add Expense'}
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Amount (₹)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full p-2.5 mt-1 bg-gray-50 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-2.5 mt-1 bg-gray-50 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            >
              <option>Groceries</option>
              <option>Utilities</option>
              <option>Salaries</option>
              <option>Maintenance</option>
              <option>Marketing</option>
              <option>Supplies</option>
              <option>Rent</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full p-2.5 mt-1 bg-gray-50 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 mt-1 bg-gray-50 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-gray-100 text-gray-800 hover:bg-gray-200 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-orange-500 text-white hover:bg-orange-600 transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

const ExpenseManagement = () => {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchExpenses = useCallback(async (currentPage) => {
    if (currentPage === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const { data } = await api.get(`/expenses?page=${currentPage}&limit=10`);
      setExpenses((prev) => (currentPage === 1 ? data.data : [...prev, ...data.data]));
      setHasMore(data.currentPage < data.totalPages);
    } catch (error) {
      toast.error('Failed to fetch expenses.');
      console.error(error);
    } finally {
      if (currentPage === 1) setLoading(false);
      else setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fetchExpenses(1);
    });
    return () => cancelAnimationFrame(id);
  }, [fetchExpenses]);

  const observer = useRef(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  const lastExpenseRef = useCallback(
    (node) => {
      if (loadingMore) return;
      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          const nextPage = page + 1;
          setPage(nextPage);
          fetchExpenses(nextPage);
        }
      });

      if (node) observer.current.observe(node);
    },
    [loadingMore, hasMore, page, fetchExpenses],
  );

  const handleSave = async (expenseData) => {
    try {
      if (expenseData._id) {
        await api.put(`/expenses/${expenseData._id}`, expenseData);
        toast.success('Expense updated successfully!');
      } else {
        await api.post('/expenses', expenseData);
        toast.success('Expense added successfully!');
      }
      setPage(1);
      fetchExpenses(1);
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save expense.');
      console.error(error);
      return false;
    }
  };

  const handleDelete = (id) => {
    if (deleting) return;
    setPendingDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    try {
      setDeleting(true);
      await api.delete(`/expenses/${pendingDeleteId}`);
      toast.success('Expense deleted successfully!');
      setPendingDeleteId(null);
      setPage(1);
      fetchExpenses(1);
    } catch (error) {
      toast.error('Failed to delete expense.');
      console.error(error);
    } finally {
      setDeleting(false);
    }
  };

  const openModal = (expense = null) => {
    setSelectedExpense(expense);
    setIsModalOpen(true);
  };

  const formatISTDate = (date) =>
    new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Expense Management</h1>
        <button
          onClick={() => openModal()}
          className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 shadow transition"
        >
          <Plus size={20} />
          Add Expense
        </button>
      </div>

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-4 text-left font-semibold text-gray-600">Date</th>
                <th className="p-4 text-left font-semibold text-gray-600">Category</th>
                <th className="p-4 text-left font-semibold text-gray-600">Description</th>
                <th className="p-4 text-right font-semibold text-gray-600">Amount</th>
                <th className="p-4 text-center font-semibold text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center p-8 text-gray-500">
                    <Loader2 className="mx-auto animate-spin text-orange-500" />
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center p-10 text-gray-500">
                    No expenses recorded yet. Click &ldquo;Add Expense&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                expenses.map((exp, index) => (
                  <tr
                    key={exp._id}
                    ref={index === expenses.length - 1 ? lastExpenseRef : null}
                    className="border-b border-gray-200 hover:bg-gray-50"
                  >
                    <td className="p-4 text-gray-700 whitespace-nowrap">{formatISTDate(exp.date)}</td>
                    <td className="p-4 text-gray-700">{exp.category}</td>
                    <td className="p-4 text-gray-600">{exp.description || '—'}</td>
                    <td className="p-4 text-right text-gray-800 font-medium whitespace-nowrap">
                      {Number(exp.amount || 0).toLocaleString('en-IN', {
                        style: 'currency',
                        currency: 'INR',
                      })}
                    </td>
                    <td className="p-4 text-center whitespace-nowrap">
                      <button
                        onClick={() => openModal(exp)}
                        aria-label="Edit expense"
                        className="p-2 text-gray-500 hover:text-orange-600 rounded-full hover:bg-orange-50"
                      >
                        <Edit size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(exp._id)}
                        aria-label="Delete expense"
                        className="p-2 text-gray-500 hover:text-red-600 rounded-full hover:bg-red-50"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {loadingMore && (
          <div className="p-4 text-center border-t border-gray-200">
            <Loader2 className="animate-spin mx-auto text-gray-500" size={24} />
          </div>
        )}
      </div>

      {isModalOpen && (
        <ExpenseModal
          key={selectedExpense?._id ?? 'new'}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSave}
          expense={selectedExpense}
        />
      )}

      <ConfirmModal
        open={Boolean(pendingDeleteId)}
        title="Delete Expense"
        message="Are you sure you want to delete this expense entry? This action cannot be undone."
        confirmLabel="Delete Expense"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleting) setPendingDeleteId(null);
        }}
      />
    </div>
  );
};

export default ExpenseManagement;
