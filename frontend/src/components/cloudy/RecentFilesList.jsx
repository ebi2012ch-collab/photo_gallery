import React, { useState } from 'react';
import {
  Image as ImageIcon,
  FileText,
  Music,
  Video,
  File as FileIcon,
  MoreHorizontal,
  Star,
  Eye,
  Download,
  Edit2,
  FolderInput,
  Share2,
  Trash2,
  RotateCcw,
  ArrowUpDown,
  ChevronDown
} from 'lucide-react';
import { formatBytes, formatDateShort } from '../../utils/formatBytes';

const ImageThumb = ({ file }) => {
  const [src, setSrc] = useState(file.thumbnailUrl || file.filepath);
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-8 h-8 rounded-lg bg-cyan-50 text-[#16B9DC] flex items-center justify-center shrink-0">
        <ImageIcon className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      onError={() => {
        if (src !== file.filepath && file.filepath) {
          setSrc(file.filepath);
        } else {
          setFailed(true);
        }
      }}
      alt={file.displayName}
      className="w-8 h-8 rounded-lg object-cover bg-slate-100 shrink-0"
    />
  );
};

const getFileBadge = (file) => {
  const cat = file.category || 'image';
  if (cat === 'image' && (file.thumbnailUrl || file.filepath)) {
    return <ImageThumb file={file} />;
  }
  if (cat === 'document') {
    return (
      <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#3545D5] flex items-center justify-center shrink-0">
        <FileText className="w-4 h-4" />
      </div>
    );
  }
  if (cat === 'audio') {
    return (
      <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-500 flex items-center justify-center shrink-0">
        <Music className="w-4 h-4" />
      </div>
    );
  }
  if (cat === 'video') {
    return (
      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-500 flex items-center justify-center shrink-0">
        <Video className="w-4 h-4" />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-500 flex items-center justify-center shrink-0">
      <FileIcon className="w-4 h-4" />
    </div>
  );
};

const RecentFilesList = ({
  title = 'Recent Files',
  files,
  loading,
  isBin,
  sortBy,
  sortOrder,
  onChangeSort,
  hasMore,
  onLoadMore,
  onPreview,
  onDownload,
  onRename,
  onMove,
  onToggleFavorite,
  onToggleShare,
  onDelete,
  onRestore,
  onEmptyBin,
  currentUserId
}) => {
  const [openMenuId, setOpenMenuId] = useState(null);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-base font-bold text-slate-800">{title}</h2>

        <div className="flex items-center space-x-2">
          {/* Sort Controls */}
          <div className="flex items-center bg-white border border-slate-100 rounded-lg px-2 py-1 text-xs text-slate-500 shadow-2xs">
            <ArrowUpDown className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => onChangeSort(e.target.value, sortOrder)}
              className="bg-transparent focus:outline-none text-slate-600 font-medium pr-1"
              aria-label="Sort field"
            >
              <option value="createdAt">Date</option>
              <option value="originalName">Name</option>
              <option value="filesize">Size</option>
            </select>
            <button
              type="button"
              onClick={() => onChangeSort(sortBy, sortOrder === 'DESC' ? 'ASC' : 'DESC')}
              className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
            >
              {sortOrder === 'DESC' ? 'Newest/Max' : 'Oldest/Min'}
            </button>
          </div>

          {isBin && files.length > 0 && (
            <button
              type="button"
              onClick={onEmptyBin}
              className="text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              Empty Bin
            </button>
          )}
        </div>
      </div>

      {loading && files.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-400 shadow-xs">
          Loading files...
        </div>
      ) : files.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-400 shadow-xs">
          {isBin ? 'Your Recycle Bin is empty.' : 'No files found. Click Upload to add files to your cloud storage.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {files.map((file) => {
            const isOwner = file.userId === currentUserId;
            return (
              <div
                key={file.id}
                className="bg-white hover:bg-slate-50/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-2xs border border-slate-100/80 transition-all"
              >
                {/* File Icon / Thumb + Name */}
                <button
                  type="button"
                  onClick={() => onPreview(file)}
                  className="flex items-center space-x-3 min-w-0 flex-1 text-left focus:outline-none"
                >
                  {getFileBadge(file)}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">
                      {file.displayName || file.originalName || file.title}
                    </p>
                    <p className="text-[11px] text-slate-400 sm:hidden">
                      {formatDateShort(file.createdAt)} · {formatBytes(file.filesize)}
                    </p>
                  </div>
                </button>

                {/* Date */}
                <span className="hidden sm:block text-xs text-slate-400 whitespace-nowrap w-28 text-center">
                  {formatDateShort(file.createdAt)}
                </span>

                {/* Size */}
                <span className="hidden sm:block text-xs font-medium text-slate-500 whitespace-nowrap w-20 text-right">
                  {formatBytes(file.filesize)}
                </span>

                {/* Favorite Star */}
                {!isBin && isOwner && (
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(file)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      file.isFavorite
                        ? 'text-amber-400 hover:bg-amber-50'
                        : 'text-slate-300 hover:text-amber-400 hover:bg-slate-100'
                    }`}
                    title={file.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <Star className={`w-4 h-4 ${file.isFavorite ? 'fill-amber-400' : ''}`} />
                  </button>
                )}

                {/* Three-dot Action Menu */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenuId(openMenuId === file.id ? null : file.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                    aria-label="File actions"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {openMenuId === file.id && (
                    <div className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-30 text-slate-700">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onPreview(file);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#16B9DC]" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDownload(file);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5 text-[#3545D5]" />
                        <span>Download</span>
                      </button>

                      {!isBin && isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onRename(file);
                            }}
                            className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                            <span>Rename</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onMove(file);
                            }}
                            className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                          >
                            <FolderInput className="w-3.5 h-3.5 text-slate-500" />
                            <span>Move to Folder</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onToggleFavorite(file);
                            }}
                            className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-400" />
                            <span>{file.isFavorite ? 'Remove Favorite' : 'Add Favorite'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onToggleShare(file);
                            }}
                            className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                          >
                            <Share2 className="w-3.5 h-3.5 text-cyan-500" />
                            <span>{file.isPublic ? 'Make Private' : 'Share Publicly'}</span>
                          </button>
                        </>
                      )}

                      {isBin && isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onRestore(file);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs text-emerald-600 hover:bg-emerald-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                      )}

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onDelete(file, isBin);
                          }}
                          className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isBin ? 'Delete Forever' : 'Move to Bin'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center mt-5">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 px-5 py-2 rounded-full bg-white text-xs font-semibold text-[#16B9DC] shadow-sm border border-slate-100 hover:bg-cyan-50 transition-colors disabled:opacity-50"
          >
            <span>{loading ? 'Loading...' : 'Load More'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};

export default RecentFilesList;
