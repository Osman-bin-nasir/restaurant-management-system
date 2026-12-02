import {
  ResponsiveContainer,
  AreaChart,
  XAxis,
  YAxis,
  Tooltip,
  Area,
  CartesianGrid,
} from 'recharts';
import { format } from 'date-fns';

const safeFormatDate = (value, pattern) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value ?? '');
  return format(date, pattern);
};

const formatInr = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const revenue = Number(payload.find((p) => p.dataKey === 'revenue')?.value ?? 0);
    const expenses = Number(payload.find((p) => p.dataKey === 'expenses')?.value ?? 0);
    const profit = revenue - expenses;

    return (
      <div className="p-4 bg-white border border-gray-200 rounded-lg shadow-lg text-sm space-y-1">
        <p className="font-bold text-gray-800">{safeFormatDate(label, 'PPP')}</p>
        <p className="text-emerald-600">{`Revenue: ${formatInr(revenue)}`}</p>
        <p className="text-red-500">{`Expenses: ${formatInr(expenses)}`}</p>
        <p className="text-blue-600 font-semibold">{`Profit: ${formatInr(profit)}`}</p>
      </div>
    );
  }
  return null;
};

const ProfitTrendChart = ({ data = [] }) => {
  const chartData = Array.isArray(data) ? data : [];

  return (
    <div className="h-96 bg-white p-6 rounded-xl shadow-md flex flex-col">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Revenue & Profit Trend</h3>
      {chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-gray-500">
          No revenue or expense trend data for the selected date range.
        </div>
      ) : (
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="date"
                tickFormatter={(str) => safeFormatDate(str, 'MMM d')}
                stroke="#4b5563"
              />
              <YAxis
                tickFormatter={(val) => (val >= 1000 ? `₹${(val / 1000).toFixed(0)}k` : `₹${val}`)}
                stroke="#4b5563"
              />
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="revenue" stroke="#10b981" fillOpacity={1} fill="url(#colorRevenue)" />
              <Area type="monotone" dataKey="expenses" stroke="#ef4444" fillOpacity={1} fill="url(#colorExpenses)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default ProfitTrendChart;
