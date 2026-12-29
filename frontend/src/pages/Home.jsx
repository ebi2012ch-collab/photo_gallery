import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import CloudyShell from '../components/cloudy/CloudyShell';
import FolderGrid from '../components/cloudy/FolderGrid';
import RecentFilesList from '../components/cloudy/RecentFilesList';
import UploadModal from '../components/cloudy/UploadModal';
import {
  PreviewModal,
  NameModal,
  MoveFolderModal
} from '../components/cloudy/FileModals';
import { SettingsView, HelpView } from '../components/cloudy/SettingsAndHelp';

const Home = () => {
  const { user, checkAuth } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'dashboard');
  const [folders, setFolders] = useState([]);
  const [storage, setStorage] = useState(null);
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || null);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('DESC');
  const [editMode, setEditMode] = useState(false);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [moveFile, setMoveFile] = useState(null);
  const [nameModal, setNameModal] = useState({
    isOpen: false,
    mode: null,
    target: null,
    title: '',
    initialValue: ''
  });

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const searchParam = searchParams.get('search');
    const catParam = searchParams.get('category');
    if (tabParam) setActiveTab(tabParam);
    if (searchParam !== null) setSearch(searchParam);
    if (catParam) {
      setActiveTab('dashboard');
      setSelectedCategory(catParam);
    }
  }, [searchParams]);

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
    setSearchParams(tab === 'dashboard' ? {} : { tab });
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

  return (
    <CloudyShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      search={search}
      onSearchChange={setSearch}
      storage={storage}
      folders={folders}
      onDataChanged={refreshAll}
      selectedCategory={selectedCategory}
      onSelectCategory={(cat) => {
        setActiveTab('dashboard');
        setSelectedFolderId(null);
        setSelectedCategory(cat);
      }}
      editMode={editMode}
      onToggleEditMode={() => setEditMode(!editMode)}
      onOpenUpload={() => setUploadOpen(true)}
      recentNotifications={files}
    >
      {activeTab === 'settings' ? (
        <SettingsView
          user={user}
          storage={storage}
          onProfileUpdated={checkAuth}
          onOpenUpgrade={() => {}}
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
    </CloudyShell>
  );
};

export default Home;
