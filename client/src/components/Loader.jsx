import React from 'react';

const Loader = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3" role="status" aria-label="Loading">
      <div className="w-11 h-11 border-4 border-orange-200 border-t-orange-600 rounded-full animate-spin" />
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Loading…</p>
    </div>
  );
};

export default Loader;
