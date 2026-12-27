import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Download, ExternalLink, Check, FileText } from 'lucide-react';
import { formatBytes, formatDateShort } from '../../utils/formatBytes';

export const PreviewModal = ({ file, onClose, onDownload }) => {
  if (!file) return null;
  const cat = file.category || 'image';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-800 truncate">
              {file.displayName || file.originalName || file.title}
            </h3>
            <p className="text-xs text-slate-400">
              {formatBytes(file.filesize)} · {formatDateShort(file.createdAt)}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#3545D5] text-white hover:bg-[#2A38B8]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <Link
              to={`/photo/${file.id}`}
              onClick={onClose}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#EBF9FC] text-[#16B9DC] hover:bg-cyan-100"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Details & Comments</span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 bg-slate-50 flex items-center justify-center max-h-[70vh] overflow-auto">
          {cat === 'image' ? (
            <img
              src={file.filepath}
              alt={file.displayName}
              className="max-h-[60vh] rounded-xl object-contain shadow-sm"
            />
          ) : cat === 'video' ? (
            <video src={file.filepath} controls className="max-h-[60vh] w-full rounded-xl" />
          ) : cat === 'audio' ? (
            <div className="w-full max-w-md bg-white p-6 rounded-2xl shadow-sm text-center">
              <audio src={file.filepath} controls className="w-full" />
            </div>
          ) : file.mimetype === 'application/pdf' ? (
            <iframe
              src={file.filepath}
              title={file.displayName}
              className="w-full h-[60vh] rounded-xl bg-white"
            />
          ) : (
            <div className="text-center py-10">
              <FileText className="w-16 h-16 text-[#3545D5] mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 mb-3">
                Preview not available for {file.mimetype || 'this file type'}.
              </p>
              <button
                type="button"
                onClick={() => onDownload(file)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#16B9DC] text-white"
              >
                Download to View
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const NameModal = ({ isOpen, title, initialValue, placeholder, onClose, onSubmit }) => {
  const [value, setValue] = useState(initialValue || '');

  useEffect(() => {
    setValue(initialValue || '');
  }, [initialValue, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl">
        <h3 className="text-base font-bold text-slate-800 mb-4">{title}</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) onSubmit(value.trim());
          }}
          className="space-y-4"
        >
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            autoFocus
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#16B9DC]"
          />
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#16B9DC] hover:bg-[#12A3C2]"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const MoveFolderModal = ({ file, folders, onClose, onMove }) => {
  const [targetFolderId, setTargetFolderId] = useState(file?.folderId || '');

  useEffect(() => {
    setTargetFolderId(file?.folderId || '');
  }, [file]);

  if (!file) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl">
        <h3 className="text-base font-bold text-slate-800 mb-1">Move File</h3>
        <p className="text-xs text-slate-400 mb-4 truncate">{file.displayName}</p>
        <div className="space-y-2 max-h-56 overflow-y-auto mb-5">
          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => setTargetFolderId(folder.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm border transition-all ${
                Number(targetFolderId) === folder.id
                  ? 'border-[#16B9DC] bg-[#EBF9FC] text-[#16B9DC] font-semibold'
                  : 'border-slate-100 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <span>{folder.name}</span>
              {Number(targetFolderId) === folder.id && <Check className="w-4 h-4" />}
            </button>
          ))}
        </div>
        <div className="flex justify-end space-x-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onMove(file, targetFolderId ? Number(targetFolderId) : null)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#3545D5]"
          >
            Move Here
          </button>
        </div>
      </div>
    </div>
  );
};

const STORAGE_PLANS = [
  { label: 'Free Starter', quotaBytes: 1073741824, desc: '1 GB Cloud Storage' },
  { label: 'Student Pro', quotaBytes: 10737418240, desc: '10 GB Cloud Storage' },
  { label: 'Cloudy Plus', quotaBytes: 48318382080, desc: '45 GB Cloud Storage' }
];

export const UpgradePlanModal = ({ isOpen, currentQuota, onClose, onSelectPlan }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800">Upgrade Storage Plan</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3">
          {STORAGE_PLANS.map((plan) => {
            const isCurrent = Number(currentQuota) === plan.quotaBytes;
            return (
              <button
                key={plan.label}
                type="button"
                onClick={() => onSelectPlan(plan.quotaBytes)}
                className={`w-full flex items-center justify-between p-4 rounded-2xl border text-left transition-all ${
                  isCurrent
                    ? 'border-[#16B9DC] bg-[#EBF9FC]'
                    : 'border-slate-200 hover:border-[#3545D5]'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-slate-800">{plan.label}</p>
                  <p className="text-xs text-slate-500">{plan.desc}</p>
                </div>
                <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                  isCurrent ? 'bg-[#16B9DC] text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {isCurrent ? 'Current' : 'Select'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
