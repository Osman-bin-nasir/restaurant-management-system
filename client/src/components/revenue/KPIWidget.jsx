import { ArrowUp, ArrowDown, Minus } from 'lucide-react';

const KPIWidget = ({ title, value, previousValue, formatAsCurrency = true, icon: MetricIcon }) => {
  const formatValue = (val) => {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
    if (formatAsCurrency) {
      return Number(val).toLocaleString('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      });
    }
    return Number(val).toLocaleString('en-IN');
  };

  const getChange = () => {
    if (previousValue === null || previousValue === undefined || value === null || value === undefined) {
      return { percentage: null, direction: 'neutral' };
    }
    if (previousValue === 0) {
      return { percentage: value > 0 ? '100.0' : '0.0', direction: value > 0 ? 'up' : 'neutral' };
    }
    const percentage = ((value - previousValue) / previousValue) * 100;
    const direction = percentage > 0 ? 'up' : percentage < 0 ? 'down' : 'neutral';
    return { percentage: Math.abs(percentage).toFixed(1), direction };
  };

  const { percentage, direction } = getChange();

  const changeStyle = {
    up: 'text-green-700 bg-green-50',
    down: 'text-red-700 bg-red-50',
    neutral: 'text-gray-600 bg-gray-100',
  };

  const ChangeIcon = {
    up: ArrowUp,
    down: ArrowDown,
    neutral: Minus,
  }[direction];

  return (
    <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs hover:shadow-sm hover:border-orange-200 transition-all">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-gray-500 leading-snug">{title}</h3>
        {MetricIcon && (
          <div className="p-2.5 rounded-xl bg-orange-50 text-orange-600 shrink-0">
            <MetricIcon size={18} />
          </div>
        )}
      </div>

      <p className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 mt-3 tabular-nums">
        {formatValue(value)}
      </p>

      {percentage !== null && (
        <div className="flex items-center gap-2 mt-3">
          <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${changeStyle[direction]}`}>
            <ChangeIcon size={12} />
            {percentage}%
          </span>
          <span className="text-xs text-gray-400">vs prev. period</span>
        </div>
      )}
    </div>
  );
};

export default KPIWidget;
