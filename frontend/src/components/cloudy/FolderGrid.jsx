import React, { useState } from 'react';
import { MoreVertical, Plus, FolderOpen, Edit2, Trash2 } from 'lucide-react';
import { formatBytes } from '../../utils/formatBytes';

const FolderGrid = ({
  folders,
  selectedFolderId,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  editMode
}) => {
  const [openMenuId, setOpenMenuId] = useState(null);

  return (
    <section className="mb-7">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <h2 className="text-base font-bold text-slate-800">My Folders</h2>
          {selectedFolderId && (
            <button
              type="button"
              onClick={() => onSelectFolder(null)}
              className="text-xs font-medium text-[#16B9DC] bg-[#EBF9FC] px-2.5 py-0.5 rounded-full hover:bg-cyan-100"
            >
              Show all
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onCreateFolder}
          className="inline-flex items-center space-x-1 text-xs font-semibold text-[#16B9DC] bg-[#EBF9FC] hover:bg-cyan-100 px-3 py-1.5 rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Folder</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {folders.map((folder) => {
          const isHighlighted = folder.isHighlighted;
          const isSelected = selectedFolderId === folder.id;
          const capacity = folder.capacityBytes || 209715200;
          const used = folder.usedBytes || 0;
          const pct = Math.min(100, Math.round((used / capacity) * 100));

          return (
            <div
              key={folder.id}
              onClick={() => onSelectFolder(isSelected ? null : folder.id)}
              className={`relative rounded-2xl p-4 cursor-pointer transition-all duration-200 ${
                isHighlighted
                  ? 'bg-gradient-to-br from-[#3B4CE2] to-[#2734B5] text-white shadow-lg shadow-indigo-500/25'
                  : 'bg-white text-slate-800 shadow-sm hover:shadow-md border border-slate-100'
              } ${isSelected ? 'ring-2 ring-[#16B9DC]' : ''}`}
            >
              <div className="flex items-start justify-between mb-3">
                {/* Yellow Folder Icon */}
                <div className="w-10 h-8 relative">
                  <svg viewBox="0 0 44 36" className="w-full h-full drop-shadow-xs">
                    <path
                      d="M2 5C2 3.34315 3.34315 2 5 2H15.5L19 6H39C40.6569 6 42 7.34315 42 9V31C42 32.6569 40.6569 34 39 34H5C3.34315 34 2 32.6569 2 31V5Z"
                      fill="#F59E0B"
                    />
                    <path
                      d="M2 10C2 8.89543 2.89543 8 4 8H40C41.1046 8 42 8.89543 42 10V31C42 32.6569 40.6569 34 39 34H5C3.34315 34 2 32.6569 2 31V10Z"
                      fill="#FBBF24"
                    />
                  </svg>
                </div>

                {/* Three-dot Menu */}
                <div
                  className="relative"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setOpenMenuId(openMenuId === folder.id ? null : folder.id)}
                    className={`p-1 rounded-lg transition-colors ${
                      isHighlighted
                        ? 'text-indigo-100 hover:bg-white/15'
                        : 'text-slate-400 hover:bg-slate-100'
                    }`}
                    aria-label="Folder options"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {openMenuId === folder.id && (
                    <div className="absolute right-0 mt-1 w-36 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-20 text-slate-700">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onSelectFolder(folder.id);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[#16B9DC]" />
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          onRenameFolder(folder);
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
                          onDeleteFolder(folder);
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2.5">
                <h3 className={`text-sm font-bold truncate ${isHighlighted ? 'text-white' : 'text-slate-800'}`}>
                  {folder.name}
                </h3>
                {editMode && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${isHighlighted ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {folder.fileCount || 0} files
                  </span>
                )}
              </div>

              {/* Progress Bar */}
              <div className={`w-full h-1.5 rounded-full overflow-hidden mb-2 ${isHighlighted ? 'bg-white/25' : 'bg-slate-100'}`}>
                <div
                  className="h-full rounded-full bg-[#16B9DC] transition-all duration-300"
                  style={{ width: `${Math.max(pct, used > 0 ? 4 : 0)}%` }}
                />
              </div>

              <div className={`flex items-center justify-between text-[11px] font-medium ${isHighlighted ? 'text-indigo-100' : 'text-slate-400'}`}>
                <span>{formatBytes(used)}</span>
                <span>{formatBytes(capacity)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default FolderGrid;
