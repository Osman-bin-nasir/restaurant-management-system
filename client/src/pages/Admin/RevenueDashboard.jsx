import { useState, useEffect, useCallback } from 'react';
import { subDays, format } from 'date-fns';
import api from '../../api/axios';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { AlertTriangle, TrendingUp, TrendingDown, IndianRupee, ShoppingCart } from 'lucide-react';

import DateRangeFilter from '../../components/revenue/DateRangeFilter';
import KPIWidget from '../../components/revenue/KPIWidget';
import ProfitTrendChart from '../../components/revenue/ProfitTrendChart';
import BreakdownPieChart from '../../components/revenue/BreakdownPieChart';
import TopItemsTable from '../../components/revenue/TopItemsTable';
import Loader from '../../components/Loader';

const mergeRevenueData = (summaryData, parcelRevenueData) => {
  if (!summaryData) return null;

  const parcelSeries = Array.isArray(parcelRevenueData?.revenueOverTime)
    ? parcelRevenueData.revenueOverTime
    : [];
  const parcelTotalRevenue = parcelSeries.reduce((acc, cur) => acc + Number(cur.revenue || 0), 0);
  const parcelTotalOrders = parcelSeries.reduce((acc, cur) => acc + Number(cur.orders || 0), 0);

  const baseKpis = summaryData.kpis || {};
  const totalRevenue = Number(baseKpis.totalRevenue || 0) + parcelTotalRevenue;
  const totalExpenses = Number(baseKpis.totalExpenses || 0);
  const totalOrders = Number(baseKpis.totalOrders || 0) + parcelTotalOrders;

  const trendByDate = new Map();
  for (const trend of summaryData.trends?.profitTrend || []) {
    trendByDate.set(trend.date, {
      date: trend.date,
      revenue: Number(trend.revenue || 0),
      expenses: Number(trend.expenses || 0),
      profit: Number(trend.revenue || 0) - Number(trend.expenses || 0),
    });
  }

  for (const item of parcelSeries) {
    const existing = trendByDate.get(item._id);
    const parcelRev = Number(item.revenue || 0);
    if (existing) {
      existing.revenue += parcelRev;
      existing.profit = existing.revenue - existing.expenses;
    } else {
      trendByDate.set(item._id, {
        date: item._id,
        revenue: parcelRev,
        expenses: 0,
        profit: parcelRev,
      });
    }
  }

  const profitTrend = [...trendByDate.values()].sort((a, b) => a.date.localeCompare(b.date));

  return {
    ...summaryData,
    kpis: {
      ...baseKpis,
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      totalOrders,
    },
    trends: {
      ...(summaryData.trends || {}),
      profitTrend,
    },
    breakdowns: {
      paymentMethods: summaryData.breakdowns?.paymentMethods || [],
      topItems: summaryData.breakdowns?.topItems || [],
    },
  };
};

const RevenueDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { user } = useAuth();

  const [dateRange, setDateRange] = useState(() => {
    const endDate = new Date();
    const startDate = subDays(endDate, 29);
    return {
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd'),
    };
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (dateRange.startDate) params.startDate = dateRange.startDate;
      if (dateRange.endDate) params.endDate = dateRange.endDate;

      const [summaryRes, parcelRevenueRes] = await Promise.all([
        api.get('/revenue/summary', { params }),
        api.get('/parcel-revenue/summary', { params }),
      ]);

      setData(mergeRevenueData(summaryRes.data, parcelRevenueRes.data));
    } catch (err) {
      console.error('Error fetching revenue summary:', err);
      setError(err.response?.data?.message || 'Failed to fetch revenue data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const id = requestAnimationFrame(() => {
      fetchData();
    });
    return () => cancelAnimationFrame(id);
  }, [fetchData, user?.id]);

  const kpiData = [
    { title: 'Total Revenue', value: data?.kpis.totalRevenue, icon: IndianRupee, color: 'text-emerald-600' },
    { title: 'Net Profit', value: data?.kpis.netProfit, icon: TrendingUp, color: 'text-blue-600' },
    { title: 'Total Expenses', value: data?.kpis.totalExpenses, icon: TrendingDown, color: 'text-red-500' },
    { title: 'Total Orders', value: data?.kpis.totalOrders, formatAsCurrency: false, icon: ShoppingCart, color: 'text-orange-500' },
  ];

  return (
    <div className="p-4 sm:p-6 min-h-screen bg-gray-50">
      <header className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Revenue Dashboard</h1>
          <p className="text-gray-500">An overview of your business&apos;s financial performance.</p>
        </div>
      </header>

      <DateRangeFilter onDateChange={setDateRange} initialRange={dateRange} />

      {loading ? (
        <div className="flex justify-center items-center h-96">
          <Loader />
        </div>
      ) : error ? (
        <div className="p-6 my-6 bg-red-100 rounded-lg text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-red-500" />
          <h3 className="mt-2 text-lg font-semibold text-red-800">Loading Failed</h3>
          <p className="mt-1 text-red-600">{error}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      ) : data ? (
        <main className="mt-6 grid grid-cols-1 gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {kpiData.map((kpi) => (
              <KPIWidget key={kpi.title} {...kpi} />
            ))}
          </div>

          <ProfitTrendChart data={data.trends.profitTrend} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
              <BreakdownPieChart data={data.breakdowns.paymentMethods} />
            </div>
            <div className="lg:col-span-2">
              <TopItemsTable data={data.breakdowns.topItems} />
            </div>
          </div>
        </main>
      ) : null}
    </div>
  );
};

export default RevenueDashboard;
