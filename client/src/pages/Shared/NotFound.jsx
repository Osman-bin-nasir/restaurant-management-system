import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh bg-white px-4 text-center">
      <h1 className="text-8xl sm:text-9xl font-extrabold text-orange-500">
        404
      </h1>

      <h2 className="text-2xl sm:text-3xl font-semibold text-gray-800 mt-2">
        Oops! Page Not Found
      </h2>

      <p className="text-gray-500 mt-3 max-w-md">
        The page you’re looking for doesn’t exist or has been moved.
      </p>

      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mt-6 flex items-center gap-2 bg-orange-500 text-white px-5 py-2.5 rounded-full shadow-md hover:bg-orange-600 transition-transform hover:scale-105 active:scale-95"
      >
        <ArrowLeft size={18} />
        Go Back
      </button>
    </div>
  );
};

export default NotFound;
