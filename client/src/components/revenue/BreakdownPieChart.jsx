import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend
} from 'recharts';

const COLORS = {
  card: '#3b82f6',
  cash: '#10b981',
  upi: '#f97316',
  cheque: '#8b5cf6',
  other: '#6b7280',
};

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    return (
      <div className="p-3 bg-white border border-gray-200 rounded-lg shadow-lg text-sm">
        <p className="font-semibold text-gray-800">
          {`${item.name}: ${Number(item.value || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })} (${item.payload?.percent ?? 0}%)`}
        </p>
      </div>
    );
  }
  return null;
};

const BreakdownPieChart = ({ data = [] }) => {
  const validEntries = Array.isArray(data) ? data.filter((entry) => Number(entry?.total) > 0) : [];
  const total = validEntries.reduce((sum, entry) => sum + Number(entry.total || 0), 0);

  const chartData = validEntries.map((entry) => {
    const rawId = typeof entry._id === 'string' && entry._id.trim() ? entry._id.trim() : 'other';
    const label = rawId === 'upi' ? 'UPI' : rawId.charAt(0).toUpperCase() + rawId.slice(1);
    const value = Number(entry.total || 0);
    return {
      key: rawId.toLowerCase(),
      name: label,
      value,
      percent: total > 0 ? Math.round((value / total) * 100) : 0,
    };
  });

  return (
    <div className="h-96 bg-white p-6 rounded-xl shadow-md flex flex-col">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Payment Methods</h3>
      {chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-gray-500">
          No payment data for the selected period.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="90%">
          <PieChart margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
            <Tooltip content={<CustomTooltip />} />
            <Legend
              iconType="circle"
              layout="vertical"
              verticalAlign="middle"
              align="right"
              wrapperStyle={{
                paddingLeft: '20px',
                fontSize: '14px',
              }}
            />
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="40%"
              cy="50%"
              innerRadius={45}
              outerRadius={75}
              labelLine={false}
              label={({ name, percent }) => `${name} ${percent}%`}
            >
              {chartData.map((entry) => (
                <Cell key={entry.key} fill={COLORS[entry.key] || COLORS.other} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

export default BreakdownPieChart;
