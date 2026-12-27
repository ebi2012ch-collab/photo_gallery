import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { useAuth } from '../context/AuthContext';
import CloudySidebar from '../components/cloudy/CloudySidebar';
import StoragePanel from '../components/cloudy/StoragePanel';
import FolderGrid from '../components/cloudy/FolderGrid';
import RecentFilesList from '../components/cloudy/RecentFilesList';
import UploadModal from '../components/cloudy/UploadModal';
import {
  PreviewModal,
  NameModal,
  MoveFolderModal,
  UpgradePlanModal
} from '../components/cloudy/FileModals';
import { SettingsView, HelpView } from '../components/cloudy/SettingsAndHelp';

const Home = () => {
  const { user, logout, checkAuth } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [folders, setFolders] = useState([]);
  const [storage, setStorage] = useState(null);
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('DESC');
  const [editMode, setEditMode] = useState(false);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [moveFile, setMoveFile] = useState(null);
  const [nameModal, setNameModal] = useState({
    isOpen: false,
    mode: null, // 'create-folder' | 'rename-folder' | 'rename-file'
    target: null,
    title: '',
    initialValue: ''
  });

  const fetchFoldersAndStorage = useCallback(async () => {
    try {
      const [foldersRes, storageRes] = await Promise.all([
        axios.get('/api/folders'),
        axios.get('/api/storage/summary')
      ]);
      setFolders(foldersRes.data.folders || []);
      setStorage(storageRes.data);
    } catch (error) {
      console.error('Failed to load folders/storage:', error);
    }
  }, []);

  const fetchFiles = useCallback(async (pageToLoad = 1, append = false) => {
    if (activeTab === 'settings' || activeTab === 'help') return;
    try {
      setFilesLoading(true);
      const params = {
        page: pageToLoad,
        limit: 10,
        sortBy,
        sortOrder
      };
      if (search.trim()) params.search = search.trim();
      if (activeTab === 'favorites') params.favorite = 'true';
      if (activeTab === 'shared') params.shared = 'true';
      if (activeTab === 'bin') params.bin = 'true';
      if (activeTab === 'dashboard') {
        if (selectedFolderId) params.folderId = selectedFolderId;
        if (selectedCategory) params.category = selectedCategory;
      }

      const res = await axios.get('/api/files', { params });
      const fetched = res.data.files || [];
      setFiles((prev) => (append ? [...prev, ...fetched] : fetched));
      setPage(pageToLoad);
      setHasMore(pageToLoad < (res.data.pagination?.pages || 1));
    } catch (error) {
      toast.error('Failed to load files');
    } finally {
      setFilesLoading(false);
    }
  }, [activeTab, search, selectedFolderId, selectedCategory, sortBy, sortOrder]);

  useEffect(() => {
    fetchFoldersAndStorage();
  }, [fetchFoldersAndStorage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFiles(1, false);
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchFiles]);

  const refreshAll = () => {
    fetchFoldersAndStorage();
    fetchFiles(1, false);
  };

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    setSelectedFolderId(null);
    setSelectedCategory(null);
  };

  // File Actions
  const handleDownload = async (file) => {
    try {
      const res = await axios.get(`/api/files/${file.id}/download`);
      if (res.data?.url) {
        const a = document.createElement('a');
        a.href = res.data.url;
        a.download = res.data.filename || file.displayName;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open(file.filepath, '_blank');
      }
    } catch (error) {
      toast.error('Download failed');
    }
  };

  const handleToggleFavorite = async (file) => {
    try {
      await axios.patch(`/api/files/${file.id}`, { isFavorite: !file.isFavorite });
      toast.success(file.isFavorite ? 'Removed from favorites' : 'Added to favorites');
      fetchFiles(1, false);
    } catch (error) {
      toast.error('Failed to update favorite');
    }
  };

  const handleToggleShare = async (file) => {
    try {
      await axios.patch(`/api/files/${file.id}`, { isPublic: !file.isPublic });
      toast.success(file.isPublic ? 'File is now private' : 'File shared publicly');
      fetchFiles(1, false);
    } catch (error) {
      toast.error('Failed to update sharing');
    }
  };

  const handleDeleteFile = async (file, permanent = false) => {
    const msg = permanent
      ? `Permanently delete "${file.displayName}"? This cannot be undone.`
      : `Move "${file.displayName}" to Bin?`;
    if (!window.confirm(msg)) return;

    try {
      await axios.delete(`/api/files/${file.id}${permanent ? '?permanent=true' : ''}`);
      toast.success(permanent ? 'File permanently deleted' : 'Moved to Bin');
      refreshAll();
    } catch (error) {
      toast.error('Delete failed');
    }
  };

  const handleRestoreFile = async (file) => {
    try {
      await axios.post(`/api/files/${file.id}/restore`);
      toast.success('File restored');
      refreshAll();
    } catch (error) {
      toast.error('Failed to restore file');
    }
  };

  const handleEmptyBin = async () => {
    if (!window.confirm('Permanently delete all files in Bin?')) return;
    try {
      const res = await axios.delete('/api/files/bin/empty');
      toast.success(res.data.message);
      refreshAll();
    } catch (error) {
      toast.error('Failed to empty bin');
    }
  };

  const handleMoveFile = async (file, targetFolderId) => {
    try {
      await axios.patch(`/api/files/${file.id}`, { folderId: targetFolderId });
      toast.success('File moved');
      setMoveFile(null);
      refreshAll();
    } catch (error) {
      toast.error('Failed to move file');
    }
  };

  // Folder & Name Modal Handler
  const handleNameSubmit = async (value) => {
    try {
      if (nameModal.mode === 'create-folder') {
        await axios.post('/api/folders', { name: value });
        toast.success('Folder created');
      } else if (nameModal.mode === 'rename-folder') {
        await axios.put(`/api/folders/${nameModal.target.id}`, { name: value });
        toast.success('Folder renamed');
      } else if (nameModal.mode === 'rename-file') {
        await axios.patch(`/api/files/${nameModal.target.id}`, { originalName: value });
        toast.success('File renamed');
      }
      setNameModal({ isOpen: false, mode: null, target: null, title: '', initialValue: '' });
      refreshAll();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Action failed');
    }
  };

  const handleDeleteFolder = async (folder) => {
    if (!window.confirm(`Delete folder "${folder.name}"? Files inside will remain in your storage.`)) {
      return;
    }
    try {
      await axios.delete(`/api/folders/${folder.id}`);
      toast.success('Folder deleted');
      if (selectedFolderId === folder.id) setSelectedFolderId(null);
      refreshAll();
    } catch (error) {
      toast.error('Failed to delete folder');
    }
  };

  const handleUpgradePlan = async (quotaBytes) => {
    try {
      await axios.put('/api/storage/quota', { quotaBytes });
      toast.success('Storage plan updated');
      setUpgradeOpen(false);
      fetchFoldersAndStorage();
    } catch (error) {
      toast.error('Failed to update plan');
    }
  };

  const sectionTitle =
    activeTab === 'favorites'
      ? 'Favorite Files'
      : activeTab === 'shared'
      ? 'Shared Files'
      : activeTab === 'bin'
      ? 'Recycle Bin'
      : selectedCategory
      ? `Recent ${selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1)} Files`
      : selectedFolderId
      ? `${folders.find((f) => f.id === selectedFolderId)?.name || 'Folder'} Files`
      : 'Recent Files';

  const initials = (user?.fullName || user?.username || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#19A7F6] via-[#278BF5] to-[#1B64E6] p-2 sm:p-5 lg:p-8 flex items-center justify-center">
      {/* Main White/Light-Blue Dashboard Container */}
      <div className="w-full max-w-[1380px] min-h-[86vh] bg-[#F4F8FD] rounded-[28px] shadow-2xl flex flex-col xl:flex-row overflow-hidden">
        {/* Left Sidebar */}
        <CloudySidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenUpgrade={() => setUpgradeOpen(true)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        {/* Center Main Content */}
        <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col">
          {/* Top Navigation Bar */}
          <header className="flex items-center justify-between gap-4 mb-7">
            <div className="flex items-center gap-3 flex-1 max-w-md">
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
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search files..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-100 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#16B9DC] text-slate-700 placeholder-slate-400"
                />
              </div>
            </div>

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
                  {files.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500 absolute top-2 right-2" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-40">
                    <p className="text-xs font-bold text-slate-700 mb-2">Recent Activity</p>
                    {files.slice(0, 3).length === 0 ? (
                      <p className="text-xs text-slate-400">No recent uploads yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {files.slice(0, 3).map((f) => (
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
                onClick={() => handleSelectTab('settings')}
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
                        handleSelectTab('settings');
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

          {/* Main View Switcher */}
          {activeTab === 'settings' ? (
            <SettingsView
              user={user}
              storage={storage}
              onProfileUpdated={checkAuth}
              onOpenUpgrade={() => setUpgradeOpen(true)}
            />
          ) : activeTab === 'help' ? (
            <HelpView />
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <FolderGrid
                  folders={folders}
                  selectedFolderId={selectedFolderId}
                  onSelectFolder={(id) => {
                    setSelectedFolderId(id);
                    setSelectedCategory(null);
                  }}
                  onCreateFolder={() =>
                    setNameModal({
                      isOpen: true,
                      mode: 'create-folder',
                      target: null,
                      title: 'Create New Folder',
                      initialValue: ''
                    })
                  }
                  onRenameFolder={(folder) =>
                    setNameModal({
                      isOpen: true,
                      mode: 'rename-folder',
                      target: folder,
                      title: 'Rename Folder',
                      initialValue: folder.name
                    })
                  }
                  onDeleteFolder={handleDeleteFolder}
                  editMode={editMode}
                />
              )}

              <RecentFilesList
                title={sectionTitle}
                files={files}
                loading={filesLoading}
                isBin={activeTab === 'bin'}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onChangeSort={(field, order) => {
                  setSortBy(field);
                  setSortOrder(order);
                }}
                hasMore={hasMore}
                onLoadMore={() => fetchFiles(page + 1, true)}
                onPreview={(file) => setPreviewFile(file)}
                onDownload={handleDownload}
                onRename={(file) =>
                  setNameModal({
                    isOpen: true,
                    mode: 'rename-file',
                    target: file,
                    title: 'Rename File',
                    initialValue: file.displayName
                  })
                }
                onMove={(file) => setMoveFile(file)}
                onToggleFavorite={handleToggleFavorite}
                onToggleShare={handleToggleShare}
                onDelete={handleDeleteFile}
                onRestore={handleRestoreFile}
                onEmptyBin={handleEmptyBin}
                currentUserId={user?.id}
              />
            </>
          )}
        </main>

        {/* Right Storage Panel */}
        <StoragePanel
          storage={storage}
          activeCategory={selectedCategory}
          onSelectCategory={(cat) => {
            setActiveTab('dashboard');
            setSelectedFolderId(null);
            setSelectedCategory(cat);
          }}
          editMode={editMode}
          onToggleEditMode={() => setEditMode(!editMode)}
          onOpenUpload={() => setUploadOpen(true)}
        />
      </div>

      {/* Modals */}
      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        folders={folders}
        defaultFolderId={selectedFolderId}
        onUploadSuccess={refreshAll}
      />

      <PreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownload}
      />

      <NameModal
        isOpen={nameModal.isOpen}
        title={nameModal.title}
        initialValue={nameModal.initialValue}
        placeholder="Enter name..."
        onClose={() => setNameModal({ isOpen: false, mode: null, target: null, title: '', initialValue: '' })}
        onSubmit={handleNameSubmit}
      />

      <MoveFolderModal
        file={moveFile}
        folders={folders}
        onClose={() => setMoveFile(null)}
        onMove={handleMoveFile}
      />

      <UpgradePlanModal
        isOpen={upgradeOpen}
        currentQuota={storage?.quotaBytes}
        onClose={() => setUpgradeOpen(false)}
        onSelectPlan={handleUpgradePlan}
      />
    </div>
  );
};

export default Home;
