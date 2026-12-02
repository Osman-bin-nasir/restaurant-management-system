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
    up: 'text-emerald-700 bg-emerald-50',
    down: 'text-rose-700 bg-rose-50',
    neutral: 'text-slate-600 bg-slate-100',
  };

  const ChangeIcon = {
    up: ArrowUp,
    down: ArrowDown,
    neutral: Minus,
  }[direction];

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-orange-200/80 transition-all">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-500 leading-snug">{title}</h3>
        {MetricIcon && (
          <div className="p-2.5 rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-100 shrink-0">
            <MetricIcon size={18} />
          </div>
        )}
      </div>

      <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-3 tabular-nums">
        {formatValue(value)}
      </p>

      {percentage !== null && (
        <div className="flex items-center gap-2 mt-3">
          <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${changeStyle[direction]}`}>
            <ChangeIcon size={12} />
            {percentage}%
          </span>
          <span className="text-xs text-slate-400">vs prev. period</span>
        </div>
      )}
    </div>
  );
};

export default KPIWidget;
