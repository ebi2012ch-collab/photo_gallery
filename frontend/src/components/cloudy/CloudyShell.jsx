import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  Search,
  Bell,
  Settings as SettingsIcon,
  Menu,
  LogOut,
  FolderHeart,
  Image as ImageIcon,
  User as UserIcon
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import CloudySidebar from './CloudySidebar';
import StoragePanel from './StoragePanel';
import UploadModal from './UploadModal';
import { UpgradePlanModal } from './FileModals';

const CloudyShell = ({
  activeTab,
  onSelectTab,
  search: controlledSearch,
  onSearchChange,
  storage: controlledStorage,
  folders: controlledFolders,
  onDataChanged,
  selectedCategory = null,
  onSelectCategory,
  editMode = false,
  onToggleEditMode,
  onOpenUpload,
  recentNotifications = [],
  children
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [localStorage, setLocalStorage] = useState(null);
  const [localFolders, setLocalFolders] = useState([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const storage = controlledStorage || localStorage;
  const folders = controlledFolders || localFolders;
  const searchValue = controlledSearch !== undefined ? controlledSearch : localSearch;

  const resolvedActiveTab = activeTab || (
    location.pathname.startsWith('/albums')
      ? 'albums'
      : location.pathname === '/my-photos'
      ? 'my-photos'
      : 'dashboard'
  );

  const fetchShellData = useCallback(async () => {
    if (controlledStorage && controlledFolders) return;
    try {
      const [storageRes, foldersRes] = await Promise.all([
        axios.get('/api/storage/summary'),
        axios.get('/api/folders')
      ]);
      setLocalStorage(storageRes.data);
      setLocalFolders(foldersRes.data.folders || []);
    } catch (err) {
      console.error('Failed to load storage summary:', err);
    }
  }, [controlledStorage, controlledFolders]);

  useEffect(() => {
    fetchShellData();
  }, [fetchShellData]);

  const handleTabSelect = (tab) => {
    if (onSelectTab) {
      onSelectTab(tab);
    } else {
      navigate(tab === 'dashboard' ? '/' : `/?tab=${tab}`);
    }
  };

  const handleCategorySelect = (cat) => {
    if (onSelectCategory) {
      onSelectCategory(cat);
    } else if (cat) {
      navigate(`/?category=${cat}`);
    } else {
      navigate('/');
    }
  };

  const handleSearchInput = (value) => {
    if (onSearchChange) {
      onSearchChange(value);
    } else {
      setLocalSearch(value);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!onSearchChange && localSearch.trim()) {
      navigate(`/?search=${encodeURIComponent(localSearch.trim())}`);
    }
  };

  const handleUpgradePlan = async (quotaBytes) => {
    try {
      await axios.put('/api/storage/quota', { quotaBytes });
      toast.success('Storage plan updated');
      setUpgradeOpen(false);
      fetchShellData();
      onDataChanged?.();
    } catch (error) {
      toast.error('Failed to update plan');
    }
  };

  const initials = (user?.fullName || user?.username || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#19A7F6] via-[#278BF5] to-[#1B64E6] p-2 sm:p-5 lg:p-8 flex items-center justify-center">
      <div className="w-full max-w-[1380px] min-h-[86vh] bg-[#F4F8FD] rounded-[28px] shadow-2xl flex flex-col xl:flex-row overflow-hidden">
        <CloudySidebar
          activeTab={resolvedActiveTab}
          onSelectTab={handleTabSelect}
          onOpenUpgrade={() => setUpgradeOpen(true)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col">
          {/* Top Navigation Bar */}
          <header className="flex items-center justify-between gap-4 mb-7">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 flex-1 max-w-md">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white text-slate-600 shadow-xs"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  placeholder="Search files..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-100 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#16B9DC] text-slate-700 placeholder-slate-400"
                />
              </div>
            </form>

            <div className="flex items-center space-x-2 sm:space-x-3">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(!notifOpen);
                    setUserMenuOpen(false);
                  }}
                  className="p-2.5 rounded-xl bg-white text-slate-500 hover:text-slate-800 shadow-2xs relative"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {recentNotifications.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500 absolute top-2 right-2" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-40">
                    <p className="text-xs font-bold text-slate-700 mb-2">Recent Activity</p>
                    {recentNotifications.length === 0 ? (
                      <p className="text-xs text-slate-400">All systems synced with AWS S3.</p>
                    ) : (
                      <div className="space-y-2">
                        {recentNotifications.slice(0, 3).map((f) => (
                          <div key={f.id} className="text-xs text-slate-600 truncate">
                            Uploaded <span className="font-semibold">{f.displayName}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Settings shortcut */}
              <button
                type="button"
                onClick={() => handleTabSelect('settings')}
                className="p-2.5 rounded-xl bg-white text-slate-500 hover:text-slate-800 shadow-2xs"
                aria-label="Settings"
              >
                <SettingsIcon className="w-4 h-4" />
              </button>

              {/* User Avatar & Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(!userMenuOpen);
                    setNotifOpen(false);
                  }}
                  className="w-9 h-9 rounded-full bg-gradient-to-br from-[#16B9DC] to-[#3545D5] text-white text-xs font-bold flex items-center justify-center shadow-md ring-2 ring-white"
                  title={user?.fullName || user?.username}
                >
                  {initials}
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-40">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {user?.fullName || user?.username}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        handleTabSelect('settings');
                      }}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-xs text-slate-600 hover:bg-slate-50"
                    >
                      <UserIcon className="w-3.5 h-3.5" />
                      <span>Profile Settings</span>
                    </button>
                    <Link
                      to="/albums"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-xs text-slate-600 hover:bg-slate-50"
                    >
                      <FolderHeart className="w-3.5 h-3.5" />
                      <span>Photo Albums</span>
                    </Link>
                    <Link
                      to="/my-photos"
                      onClick={() => setUserMenuOpen(false)}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-xs text-slate-600 hover:bg-slate-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>My Photos Grid</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                        navigate('/login');
                      }}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className="flex-1">{children}</div>
        </main>

        <StoragePanel
          storage={storage}
          activeCategory={selectedCategory}
          onSelectCategory={handleCategorySelect}
          editMode={editMode}
          onToggleEditMode={onToggleEditMode || (() => navigate('/my-photos'))}
          onOpenUpload={onOpenUpload || (() => setUploadOpen(true))}
        />
      </div>

      {!onOpenUpload && (
        <UploadModal
          isOpen={uploadOpen}
          onClose={() => setUploadOpen(false)}
          folders={folders}
          onUploadSuccess={() => {
            fetchShellData();
            onDataChanged?.();
          }}
        />
      )}

      <UpgradePlanModal
        isOpen={upgradeOpen}
        currentQuota={storage?.quotaBytes}
        onClose={() => setUpgradeOpen(false)}
        onSelectPlan={handleUpgradePlan}
      />
    </div>
  );
};

export default CloudyShell;
