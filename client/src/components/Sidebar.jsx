import React, { useState, useSyncExternalStore } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useSocket } from '../contexts/SocketContext.jsx';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Users,
  ShoppingBag,
  ChefHat,
  Settings,
  LogOut,
  ClipboardList,
  Utensils,
  CreditCard,
  Table2,
  Grid3X3,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  AreaChart,
  IndianRupee,
  PlusCircle,
} from 'lucide-react';
import ProfileSettingsModal from './ProfileSettingsModal.jsx';
import { useDialogFocus } from '../utils/useDialogFocus.js';

const NAVIGATION_ITEMS = {
  admin: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/admin/dashboard' },
    { id: 'revenue-dashboard', label: 'Revenue & Analytics', icon: AreaChart, path: '/admin/revenue-dashboard' },
    { id: 'orders', label: 'All Orders', icon: ShoppingBag, path: '/admin/orders' },
    { id: 'tables', label: 'Dine-in Floor', icon: Grid3X3, path: '/admin/tables' },
    { id: 'table-dashboard', label: 'Table Setup', icon: Table2, path: '/admin/table-dashboard' },
    { id: 'menu', label: 'Menu Catalog', icon: UtensilsCrossed, path: '/admin/menu' },
    { id: 'expenses', label: 'Expenses', icon: IndianRupee, path: '/admin/expenses' },
    { id: 'users', label: 'Staff & Roles', icon: Users, path: '/admin/users' },
  ],
  manager: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/manager/dashboard' },
    { id: 'orders', label: 'All Orders', icon: ShoppingBag, path: '/manager/orders' },
    { id: 'tables', label: 'Dine-in Floor', icon: Grid3X3, path: '/manager/tables' },
    { id: 'table-dashboard', label: 'Table Setup', icon: Table2, path: '/manager/table-dashboard' },
    { id: 'menu', label: 'Menu Catalog', icon: UtensilsCrossed, path: '/manager/menu' },
    { id: 'expenses', label: 'Expenses', icon: IndianRupee, path: '/manager/expenses' },
  ],
  waiter: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/waiter/dashboard' },
    { id: 'tables', label: 'Dine-in Tables', icon: Table2, path: '/waiter/tables' },
    { id: 'create-order', label: 'New Order', icon: PlusCircle, path: '/waiter/orders/create' },
    { id: 'my-orders', label: 'My Orders', icon: ClipboardList, path: '/waiter/orders' },
  ],
  cashier: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/cashier/dashboard' },
    { id: 'pending-bills', label: 'Pending Bills', icon: CreditCard, path: '/cashier/pending-bills' },
    { id: 'parcel', label: 'Parcel Counter', icon: Utensils, path: '/cashier/parcel-billing' },
  ],
  kitchen: [
    { id: 'dashboard', label: 'Kitchen Display', icon: ChefHat, path: '/kitchen/dashboard' },
  ],
  chef: [
    { id: 'dashboard', label: 'Kitchen Display', icon: ChefHat, path: '/kitchen/dashboard' },
  ],
};

const Sidebar = ({ mobileOpen = false, onCloseMobile = () => {} }) => {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar:collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [showSettings, setShowSettings] = useState(false);
  const mobileDrawerRef = useDialogFocus({ open: mobileOpen, onClose: onCloseMobile });

  const { user, logout } = useAuth();
  const socket = useSocket();
  const location = useLocation();

  const socketConnected = useSyncExternalStore(
    (onStoreChange) => {
      if (!socket) return () => {};
      socket.on('connect', onStoreChange);
      socket.on('disconnect', onStoreChange);
      return () => {
        socket.off('connect', onStoreChange);
        socket.off('disconnect', onStoreChange);
      };
    },
    () => Boolean(socket?.connected),
    () => false,
  );

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar:collapsed', String(next));
      } catch {
        // Ignore storage write errors in restricted browsing modes
      }
      return next;
    });
  };

  if (!user) {
    return (
      <aside className="hidden lg:flex bg-white border-r border-gray-200 w-64 flex-col animate-pulse">
        <div className="p-5 border-b border-gray-100 space-y-2">
          <div className="h-7 w-36 bg-gray-200 rounded-lg" />
          <div className="h-3 w-20 bg-gray-200 rounded" />
        </div>
        <div className="flex-1 p-3 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 bg-gray-100 rounded-xl" />
          ))}
        </div>
      </aside>
    );
  }

  const userRole = user?.role || 'guest';
  const userName = user?.name || 'Guest User';
  const userEmail = user?.email || '';
  const initials = userName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const currentNavItems = NAVIGATION_ITEMS[userRole] || [];

  const renderSidebarContent = (compact) => (
    <div className="flex h-full flex-col bg-white">
      {/* Brand header */}
      <div className={`flex items-center border-b border-gray-100 ${compact ? 'justify-center px-3 py-5' : 'justify-between gap-2 px-4 py-4'}`}>
        {!compact && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white shadow-xs">
              <ChefHat size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-gray-900 leading-tight whitespace-nowrap">
                <span className="text-orange-500">Restro</span>Manager
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    socketConnected ? 'bg-green-500' : 'bg-gray-300 animate-pulse'
                  }`}
                  title={socketConnected ? 'Real-time updates connected' : 'Connecting to real-time updates'}
                />
                <span className="text-[11px] font-medium text-gray-500">
                  {socketConnected ? 'Live sync' : 'Connecting…'}
                </span>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={toggleCollapsed}
          className="hidden lg:inline-flex p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {compact ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X size={20} />
        </button>
      </div>

      {/* User card */}
      {!compact ? (
        <div className="px-4 py-3.5 border-b border-gray-100">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-orange-500 flex items-center justify-center text-white font-bold text-sm">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{userName}</p>
              <p className="text-xs text-gray-500 truncate">{userEmail}</p>
              <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-md bg-orange-50 text-orange-700 border border-orange-200">
                {userRole}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex justify-center py-3 border-b border-gray-100">
          <div
            title={`${userName} (${userRole})`}
            className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center text-white font-bold text-sm"
          >
            {initials}
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
        {currentNavItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path !== '/admin/orders' &&
              item.path !== '/waiter/orders' &&
              location.pathname.startsWith(`${item.path}/`));
          const Icon = item.icon;

          return (
            <Link
              key={item.id}
              to={item.path}
              onClick={onCloseMobile}
              title={compact ? item.label : undefined}
              className={`group flex items-center rounded-xl transition-colors duration-150 ${
                compact ? 'justify-center p-3' : 'gap-3 px-3.5 py-2.5'
              } ${
                isActive
                  ? 'bg-orange-500 text-white shadow-xs font-semibold'
                  : 'text-gray-700 hover:bg-orange-50 hover:text-orange-600 font-medium'
              }`}
            >
              <Icon
                size={20}
                className={`shrink-0 transition-colors ${
                  isActive ? 'text-white' : 'text-gray-400 group-hover:text-orange-600'
                }`}
              />
              {!compact && <span className="text-sm truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer actions */}
      <div className="border-t border-gray-100 p-3 space-y-1">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            setShowSettings(true);
          }}
          title={compact ? 'Account Settings' : undefined}
          className={`w-full flex items-center rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer ${
            compact ? 'justify-center p-3' : 'gap-3 px-3.5 py-2.5'
          }`}
        >
          <Settings size={20} className="shrink-0 text-gray-400" />
          {!compact && <span className="text-sm font-medium">Settings</span>}
        </button>

        <button
          type="button"
          onClick={logout}
          title={compact ? 'Logout' : undefined}
          className={`w-full flex items-center rounded-xl text-red-600 hover:bg-red-50 transition cursor-pointer ${
            compact ? 'justify-center p-3' : 'gap-3 px-3.5 py-2.5'
          }`}
        >
          <LogOut size={20} className="shrink-0" />
          {!compact && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`no-print hidden lg:flex shrink-0 border-r border-gray-200 transition-all duration-200 ease-out ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="w-full">{renderSidebarContent(isCollapsed)}</div>
      </aside>

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex lg:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            ref={mobileDrawerRef}
            tabIndex={-1}
            className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-xl outline-none"
          >
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {showSettings && <ProfileSettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
};

export default Sidebar;
