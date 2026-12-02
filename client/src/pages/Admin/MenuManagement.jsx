import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plus, Search, Edit2, Trash2, Clock, Package, Image as ImageIcon, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from '../../api/axios.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';

const CATEGORIES = ['All Categories', 'Snack', 'Meal', 'Vegan', 'Dessert', 'Drink'];

const CATEGORY_IMAGES = {
  Snack: 'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=500',
  Meal: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500',
  Vegan: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500',
  Dessert: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=500',
  Drink: 'https://images.unsplash.com/photo-1551538827-9c037cb4f32a?w=500',
};

const EMPTY_FORM = {
  name: '',
  category: '',
  price: '',
  description: '',
  cookingTime: '',
  availability: true,
  ingredients: '',
  image: null,
};

const MenuManagement = () => {
  const { user } = useAuth();
  const [menuItems, setMenuItems] = useState([]);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const objectUrlRef = useRef(null);

  const revokePreviewUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => revokePreviewUrl, []);

  useEffect(() => {
    let active = true;
    const fetchMenuItems = async () => {
      try {
        const res = await axios.get('/menu');
        if (active && res.data.success) {
          setMenuItems(res.data.MenuItems || []);
        }
      } catch (err) {
        console.error('Failed to fetch menu items:', err);
        if (active) toast.error('Failed to load menu items');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchMenuItems();
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All Categories' || item.category === selectedCategory;
      const matchesQuery =
        !query ||
        (item.name || '').toLowerCase().includes(query) ||
        (item.description || '').toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const handleInputChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    if (type === 'file') {
      const file = files?.[0];
      if (!file) return;
      revokePreviewUrl();
      const nextUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextUrl;
      setFormData((prev) => ({ ...prev, image: file }));
      setPreviewImage(nextUrl);
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      }));
    }
  };

  const resetForm = () => {
    revokePreviewUrl();
    setFormData(EMPTY_FORM);
    setPreviewImage(null);
    setShowAddModal(false);
    setEditingItem(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.category || formData.price === '') {
      toast.error('Please fill in name, category, and price');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', formData.name.trim());
      fd.append('category', formData.category);
      fd.append('price', formData.price);
      fd.append('description', formData.description.trim());
      if (formData.cookingTime) fd.append('cookingTime', formData.cookingTime);
      fd.append('availability', String(formData.availability));
      fd.append('ingredients', formData.ingredients);
      if (user?.branchId) fd.append('branchId', user.branchId);
      if (formData.image) fd.append('image', formData.image);

      if (editingItem) {
        const res = await axios.patch(`/menu/${editingItem._id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const updatedItem = res.data.data;
        setMenuItems((prev) =>
          prev.map((item) => (item._id === editingItem._id ? updatedItem : item)),
        );
        toast.success('Menu item updated');
      } else {
        const res = await axios.post('/menu', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const newItem = res.data.data;
        setMenuItems((prev) => [...prev, newItem]);
        toast.success('Menu item added');
      }

      resetForm();
    } catch (err) {
      console.error('Submit failed:', err);
      toast.error(err.response?.data?.message || 'Failed to save menu item');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    revokePreviewUrl();
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      category: item.category || '',
      price: item.price !== undefined ? String(item.price) : '',
      description: item.description || '',
      cookingTime: item.cookingTime ? String(item.cookingTime) : '',
      availability: item.availability ?? true,
      ingredients: Array.isArray(item.ingredients) ? item.ingredients.join(', ') : '',
      image: null,
    });
    setPreviewImage(item.image || null);
    setShowAddModal(true);
  };

  const handleDelete = (id) => {
    if (deleting) return;
    setPendingDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    try {
      setDeleting(true);
      await axios.delete(`/menu/${pendingDeleteId}`);
      setMenuItems((prev) => prev.filter((item) => item._id !== pendingDeleteId));
      setPendingDeleteId(null);
      toast.success('Menu item deleted');
    } catch (err) {
      console.error('Delete failed:', err);
      toast.error(err.response?.data?.message || 'Failed to delete menu item');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 sm:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Menu Management</h1>
            <p className="text-gray-500 mt-1">Manage your restaurant dishes, pricing, and availability</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-full font-medium transition-colors shadow-lg shadow-orange-500/30"
          >
            <Plus size={20} />
            Add Menu Item
          </button>
        </div>
      </div>

      <div className="px-6 sm:px-8 py-6">
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search menu items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Categories</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {CATEGORIES.filter((cat) => cat !== 'All Categories').map((category) => (
              <button
                type="button"
                key={category}
                onClick={() =>
                  setSelectedCategory(selectedCategory === category ? 'All Categories' : category)
                }
                className={`text-left cursor-pointer rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all transform hover:scale-[1.02] ${
                  selectedCategory === category ? 'ring-4 ring-orange-500' : ''
                }`}
              >
                <div className="relative h-36">
                  <img
                    src={CATEGORY_IMAGES[category]}
                    alt={category}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                  <h3 className="absolute bottom-3 left-4 text-white font-bold text-lg">{category}</h3>
                </div>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-orange-500" size={32} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center text-gray-500">
            No menu items match the current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredItems.map((item) => (
              <div
                key={item._id}
                className="bg-white rounded-2xl shadow-md hover:shadow-xl transition-all overflow-hidden group"
              >
                <div className="relative h-48 overflow-hidden bg-gray-100">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300">
                      <ImageIcon size={40} />
                    </div>
                  )}
                  <div className="absolute top-3 right-3 flex gap-2">
                    <button
                      onClick={() => handleEdit(item)}
                      aria-label={`Edit ${item.name}`}
                      className="p-2 bg-white rounded-full shadow-lg hover:bg-orange-500 hover:text-white transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDelete(item._id)}
                      aria-label={`Delete ${item.name}`}
                      className="p-2 bg-white rounded-full shadow-lg hover:bg-red-500 hover:text-white transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {!item.availability && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <span className="bg-red-500 text-white px-4 py-1.5 rounded-full font-bold text-sm">
                        Unavailable
                      </span>
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-bold text-lg text-gray-900">{item.name}</h3>
                    <span className="text-orange-600 font-bold text-lg whitespace-nowrap">
                      ₹{item.price}
                    </span>
                  </div>
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {item.description || 'No description'}
                  </p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Clock size={16} />
                      <span>{item.cookingTime || 10} min</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Package size={16} />
                      <span className="px-2 py-0.5 bg-gray-100 rounded-full text-xs font-medium">
                        {item.category}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={(e) => e.target === e.currentTarget && resetForm()}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
              </h2>
              <button
                type="button"
                onClick={resetForm}
                aria-label="Close modal"
                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Item Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="e.g., Margherita Pizza"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                  >
                    <option value="">Select category</option>
                    {CATEGORIES.filter((c) => c !== 'All Categories').map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Price (₹) *</label>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    required
                    min="0"
                    step="0.01"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                    placeholder="299"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="Describe your dish..."
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Cooking Time (minutes)
                </label>
                <input
                  type="number"
                  name="cookingTime"
                  value={formData.cookingTime}
                  onChange={handleInputChange}
                  min="1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="15"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Ingredients (comma-separated)
                </label>
                <input
                  type="text"
                  name="ingredients"
                  value={formData.ingredients}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="Flour, Cheese, Tomato Sauce, Basil"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                  <ImageIcon size={16} /> Menu Image
                </label>
                <input
                  type="file"
                  name="image"
                  accept="image/*"
                  onChange={handleInputChange}
                  className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-orange-50 file:text-orange-600 hover:file:bg-orange-100"
                />
                {previewImage && (
                  <img
                    src={previewImage}
                    alt="Preview"
                    className="mt-3 w-32 h-32 object-cover rounded-lg border"
                  />
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name="availability"
                  id="availability"
                  checked={formData.availability}
                  onChange={handleInputChange}
                  className="w-5 h-5 text-orange-500 rounded focus:ring-orange-500"
                />
                <label htmlFor="availability" className="text-sm font-semibold text-gray-700">
                  Available for orders
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-lg font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingItem ? 'Update Item' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDeleteId)}
        title="Delete Menu Item"
        message="Are you sure you want to remove this dish from the menu? This action cannot be undone."
        confirmLabel="Delete Item"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleting) setPendingDeleteId(null);
        }}
      />
    </div>
  );
};

export default MenuManagement;
