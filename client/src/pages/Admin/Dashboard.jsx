import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  ShoppingBag,
  Users,
  IndianRupee,
  Table2,
  AlertCircle,
  RefreshCw,
  UtensilsCrossed,
  AreaChart,
  Grid3X3,
  ArrowUpRight,
} from 'lucide-react';
import axios from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext';

const AdminDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    paidOrdersCount: 0,
    todayOrders: 0,
    availableTables: 0,
    occupiedTables: 0,
    reservedTables: 0,
    totalTables: 0,
    occupancyRate: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await axios.get('/dashboard/summary');
      if (!response.data?.success || !response.data?.stats) {
        throw new Error('Dashboard summary response was invalid');
      }
      setStats(response.data.stats);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      fetchDashboardStats();
    });
    return () => cancelAnimationFrame(id);
  }, [fetchDashboardStats]);

  const statCards = [
    {
      title: "Today's Orders",
      value: stats.todayOrders,
      icon: ShoppingBag,
      iconBg: 'bg-sky-50 text-sky-600 ring-sky-100',
      badge: `${stats.totalOrders} total`,
      badgeStyle: 'bg-sky-50 text-sky-700',
    },
    {
      title: 'Total Revenue',
      value: `₹${(stats.totalRevenue || 0).toLocaleString('en-IN')}`,
      icon: IndianRupee,
      iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
      badge: `${stats.paidOrdersCount || 0} paid`,
      badgeStyle: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Active Tables',
      value: `${stats.occupiedTables || 0} / ${stats.totalTables || 0}`,
      icon: Table2,
      iconBg: 'bg-orange-50 text-orange-600 ring-orange-100',
      badge: `${stats.availableTables || 0} free`,
      badgeStyle: 'bg-orange-50 text-orange-700',
    },
    {
      title: 'Occupancy Rate',
      value: `${stats.occupancyRate || 0}%`,
      icon: TrendingUp,
      iconBg: 'bg-violet-50 text-violet-600 ring-violet-100',
      badge: `${stats.reservedTables || 0} reserved`,
      badgeStyle: 'bg-violet-50 text-violet-700',
    },
  ];

  const quickActions = [
    {
      title: 'Revenue & Analytics',
      description: 'Inspect profit trends, top items, and payment breakdowns',
      to: '/admin/revenue-dashboard',
      icon: AreaChart,
      accent: 'text-emerald-600 bg-emerald-50',
    },
    {
      title: 'Orders Console',
      description: 'Track live dine-in and parcel orders across all stages',
      to: '/admin/orders',
      icon: ShoppingBag,
      accent: 'text-sky-600 bg-sky-50',
    },
    {
      title: 'Dine-in Floor',
      description: 'View live table status, seating, and active bills',
      to: '/admin/tables',
      icon: Grid3X3,
      accent: 'text-orange-600 bg-orange-50',
    },
    {
      title: 'Menu Catalog',
      description: 'Update dishes, pricing, categories, and availability',
      to: '/admin/menu',
      icon: UtensilsCrossed,
      accent: 'text-amber-600 bg-amber-50',
    },
    {
      title: 'Expense Ledger',
      description: 'Record inventory, utilities, and operating expenses',
      to: '/admin/expenses',
      icon: IndianRupee,
      accent: 'text-rose-600 bg-rose-50',
    },
    {
      title: 'Staff & Roles',
      description: 'Manage team shifts, roles, and branch access',
      to: '/admin/users',
      icon: Users,
      accent: 'text-indigo-600 bg-indigo-50',
    },
  ];

  const totalTables = Math.max(stats.totalTables || 0, 1);
  const occupiedPct = Math.min(100, Math.round(((stats.occupiedTables || 0) / totalTables) * 100));
  const reservedPct = Math.min(100 - occupiedPct, Math.round(((stats.reservedTables || 0) / totalTables) * 100));
  const availablePct = Math.max(0, 100 - occupiedPct - reservedPct);

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  if (error) {
    return (
      <div className="min-h-full bg-slate-50 p-6 sm:p-8">
        <div className="max-w-lg mx-auto mt-12 bg-white border border-rose-200 rounded-2xl p-8 text-center shadow-sm">
          <AlertCircle size={44} className="text-rose-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">{error}</h2>
          <p className="text-sm text-slate-500 mt-1">Check your connection and retry loading live stats.</p>
          <button
            type="button"
            onClick={fetchDashboardStats}
            className="mt-5 px-5 py-2.5 bg-orange-600 text-white rounded-xl font-semibold hover:bg-orange-700 transition cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50 p-5 sm:p-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">{todayLabel}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live overview of orders, revenue, and dining floor capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchDashboardStats}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-xs transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin text-orange-500' : 'text-slate-500'} />
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {loading && stats.totalOrders === 0 && stats.totalTables === 0
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200/80 p-6 animate-pulse space-y-4">
                <div className="flex justify-between">
                  <div className="h-11 w-11 rounded-xl bg-slate-200" />
                  <div className="h-6 w-20 rounded-full bg-slate-100" />
                </div>
                <div className="space-y-2">
                  <div className="h-3.5 w-24 rounded bg-slate-100" />
                  <div className="h-8 w-32 rounded bg-slate-200" />
                </div>
              </div>
            ))
          : statCards.map((stat) => (
              <div
                key={stat.title}
                className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:shadow-md hover:border-slate-300/80 transition-all"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className={`p-3 rounded-xl ring-1 ${stat.iconBg}`}>
                    <stat.icon size={22} />
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${stat.badgeStyle}`}>
                    {stat.badge}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                <p className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1 tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
      </div>

      {/* Floor Occupancy Overview Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Dining Floor Capacity</h2>
            <p className="text-xs text-slate-500">Live distribution across all {stats.totalTables} tables</p>
          </div>
          <Link
            to="/admin/tables"
            className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
          >
            Open floor view <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
          {stats.totalTables > 0 ? (
            <>
              <div
                style={{ width: `${occupiedPct}%` }}
                className="bg-orange-500 transition-all duration-500"
                title={`Occupied: ${stats.occupiedTables}`}
              />
              <div
                style={{ width: `${reservedPct}%` }}
                className="bg-sky-500 transition-all duration-500"
                title={`Reserved: ${stats.reservedTables}`}
              />
              <div
                style={{ width: `${availablePct}%` }}
                className="bg-emerald-500 transition-all duration-500"
                title={`Available: ${stats.availableTables}`}
              />
            </>
          ) : (
            <div className="w-full bg-slate-200" />
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-6 text-xs font-medium text-slate-600">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
            Occupied: <span className="font-bold text-slate-900 tabular-nums">{stats.occupiedTables}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
            Reserved: <span className="font-bold text-slate-900 tabular-nums">{stats.reservedTables}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Available: <span className="font-bold text-slate-900 tabular-nums">{stats.availableTables}</span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-base font-bold text-slate-900 mb-4">Quick Navigation</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="group bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:border-orange-200 transition-all flex items-start gap-4"
            >
              <div className={`p-3 rounded-xl shrink-0 ${action.accent}`}>
                <action.icon size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-orange-600 transition-colors">
                    {action.title}
                  </h3>
                  <ArrowUpRight
                    size={16}
                    className="text-slate-300 group-hover:text-orange-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{action.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
