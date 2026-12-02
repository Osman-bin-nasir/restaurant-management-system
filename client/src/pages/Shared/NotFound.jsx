import React from 'react';
import { ArrowLeft, Home, UtensilsCrossed } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh bg-gray-50 px-4 text-center">
      <div className="max-w-md w-full rounded-3xl bg-white border border-gray-200 p-8 sm:p-10 shadow-sm animate-slide-up">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
          <UtensilsCrossed size={28} />
        </div>

        <p className="text-7xl sm:text-8xl font-extrabold tracking-tight text-orange-500">
          404
        </p>

        <h1 className="text-2xl font-bold text-gray-900 mt-2">
          Page not found
        </h1>

        <p className="text-sm text-gray-500 mt-2 leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or may have been moved.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
          >
            <ArrowLeft size={16} />
            Go Back
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 transition cursor-pointer"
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
