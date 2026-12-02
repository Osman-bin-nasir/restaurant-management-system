import { useState } from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { subDays, format } from 'date-fns';

const PRESETS = [
  { id: '7', label: '7D', days: 7 },
  { id: '30', label: '30D', days: 30 },
  { id: '90', label: '90D', days: 90 },
  { id: 'all', label: 'All Time', days: null },
];

const DateRangeFilter = ({ onDateChange, initialRange }) => {
  const [startDate, setStartDate] = useState(initialRange.startDate || '');
  const [endDate, setEndDate] = useState(initialRange.endDate || '');
  const [activePreset, setActivePreset] = useState('30');

  const handleApply = () => {
    setActivePreset('custom');
    onDateChange({ startDate: startDate || null, endDate: endDate || null });
  };

  const handlePresetClick = (preset) => {
    setActivePreset(preset.id);
    if (preset.days === null) {
      setStartDate('');
      setEndDate('');
      onDateChange({ startDate: null, endDate: null });
      return;
    }

    const end = new Date();
    const start = subDays(end, preset.days - 1);
    const newStartDate = format(start, 'yyyy-MM-dd');
    const newEndDate = format(end, 'yyyy-MM-dd');
    setStartDate(newStartDate);
    setEndDate(newEndDate);
    onDateChange({ startDate: newStartDate, endDate: newEndDate });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-slate-700">
          <div className="p-2 rounded-xl bg-orange-50 text-orange-600">
            <CalendarIcon size={18} />
          </div>
          <span className="text-sm font-bold">Period</span>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetClick(preset)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                activePreset === preset.id
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setActivePreset('custom');
          }}
          aria-label="Start date"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
        />
        <span className="text-xs font-medium text-slate-400">to</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setActivePreset('custom');
          }}
          aria-label="End date"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
        />
        <button
          type="button"
          onClick={handleApply}
          className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-600 rounded-xl hover:from-orange-600 hover:to-orange-700 shadow-xs transition cursor-pointer"
        >
          Apply
        </button>
      </div>
    </div>
  );
};

export default DateRangeFilter;
