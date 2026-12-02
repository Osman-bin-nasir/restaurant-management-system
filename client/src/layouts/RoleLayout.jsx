import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, ChefHat } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../contexts/AuthContext.jsx';

const RoleLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="flex h-dvh bg-gray-50 overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="no-print lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-1 rounded-xl text-gray-600 hover:bg-gray-100 transition cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
              <ChefHat size={18} />
            </div>
            <span className="font-bold text-gray-900 tracking-tight">
              <span className="text-orange-500">Restro</span>Manager
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 text-xs font-semibold capitalize border border-orange-200">
            {user?.role || 'Staff'}
          </span>
        </header>

        <main className="flex-1 overflow-y-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default RoleLayout;
