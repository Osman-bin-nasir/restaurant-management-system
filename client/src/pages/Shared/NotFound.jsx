import React from 'react';
import { ArrowLeft, Home, UtensilsCrossed } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh bg-gradient-to-br from-orange-50/70 via-slate-50 to-amber-50/60 px-4 text-center">
      <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200/80 p-8 sm:p-10 shadow-xl shadow-slate-900/5 animate-slide-up">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/25">
          <UtensilsCrossed size={30} />
        </div>

        <p className="text-7xl sm:text-8xl font-black tracking-tight bg-gradient-to-r from-orange-500 to-amber-600 bg-clip-text text-transparent">
          404
        </p>

        <h1 className="text-2xl font-bold text-slate-900 mt-2">
          Page off the menu
        </h1>

        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or may have been moved to another route.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <ArrowLeft size={16} />
            Go Back
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-500/25 hover:from-orange-600 hover:to-orange-700 transition cursor-pointer"
          >
            <Home size={16} />
            Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
