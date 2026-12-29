import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid,
  Star,
  Users,
  Trash2,
  Settings,
  AlertCircle,
  FolderHeart,
  X
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'favorites', label: 'Favorite', icon: Star },
  { id: 'shared', label: 'Shared', icon: Users },
  { id: 'bin', label: 'Bin', icon: Trash2 },
  { id: 'settings', label: 'Setting', icon: Settings },
  { id: 'help', label: 'Help', icon: AlertCircle }
];

const CloudySidebar = ({
  activeTab,
  onSelectTab,
  onOpenUpgrade,
  mobileOpen,
  onCloseMobile
}) => {
  const content = (
    <div className="flex flex-col h-full justify-between py-6 px-4 bg-white">
      <div>
        {/* Cloudy Brand */}
        <div className="flex items-center justify-between px-2 mb-8">
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              onCloseMobile?.();
            }}
            className="flex items-center space-x-2.5 focus:outline-none"
          >
            <svg className="w-8 h-8" viewBox="0 0 40 32" fill="none">
              <defs>
                <linearGradient id="cloudyLogoGrad" x1="0" y1="0" x2="40" y2="32" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#16B9DC" />
                  <stop offset="55%" stopColor="#62A8FF" />
                  <stop offset="100%" stopColor="#A78BFA" />
                </linearGradient>
              </defs>
              <path
                d="M31.5 13.2C30.8 7.5 25.9 3 20 3C15.1 3 10.9 6.1 9.2 10.5C4.5 11.1 1 15.1 1 19.9C1 25.1 5.3 29.4 10.5 29.4H30.5C35.2 29.4 39 25.6 39 20.9C39 16.7 35.7 13.4 31.5 13.2Z"
                fill="url(#cloudyLogoGrad)"
              />
            </svg>
            <span className="text-lg font-bold tracking-tight text-slate-800 whitespace-nowrap">myCloud Store</span>
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectTab(id);
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'text-[#16B9DC] bg-[#EBF9FC] font-semibold'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-[#16B9DC]' : 'text-slate-400'}`} />
                <span>{label}</span>
              </button>
            );
          })}

          <Link
            to="/albums"
            onClick={() => onCloseMobile?.()}
            className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeTab === 'albums'
                ? 'text-[#16B9DC] bg-[#EBF9FC] font-semibold'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <FolderHeart className={`w-5 h-5 ${activeTab === 'albums' ? 'text-[#16B9DC]' : 'text-slate-400'}`} />
            <span>Albums</span>
          </Link>
        </nav>
      </div>

      {/* Bottom Rocket Upgrade Card */}
      <div className="mt-6 relative pt-10">
        {/* Rocket SVG */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <svg className="w-16 h-16 drop-shadow-md" viewBox="0 0 64 64" fill="none">
            <path d="M32 6C24 14 22 26 22 36H42C42 26 40 14 32 6Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
            <path d="M32 6C28 10 26 15 25 18H39C38 15 36 10 32 6Z" fill="#EF4444" />
            <circle cx="32" cy="26" r="5" fill="#16B9DC" stroke="#3545D5" strokeWidth="2" />
            <path d="M22 30L15 38L22 38V30Z" fill="#3545D5" />
            <path d="M42 30L49 38L42 38V30Z" fill="#3545D5" />
            <path d="M27 38L32 50L37 38H27Z" fill="#F59E0B" />
            <ellipse cx="32" cy="54" rx="12" ry="5" fill="#E2E8F0" opacity="0.85" />
          </svg>
        </div>

        <div className="bg-gradient-to-br from-[#16B9DC] to-[#119EC0] rounded-2xl p-4 pt-9 text-center text-white shadow-lg shadow-cyan-500/25">
          <p className="text-xs leading-relaxed text-cyan-50 mb-3">
            Upgrade plan account to use more features
          </p>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="w-full py-2 px-3 bg-white text-[#16B9DC] text-[11px] font-bold tracking-wider rounded-xl hover:bg-cyan-50 transition-colors shadow-sm"
          >
            UPGRADE PLAN
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-56 xl:w-60 shrink-0 border-r border-slate-100 rounded-l-[28px] overflow-hidden">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative w-64 max-w-[80vw] h-full shadow-2xl z-10">
            {content}
          </div>
        </div>
      )}
    </>
  );
};

export default CloudySidebar;
