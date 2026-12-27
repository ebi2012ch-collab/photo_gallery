import React, { useState, useRef } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { UploadCloud, X, File as FileIcon, CheckCircle2, AlertCircle } from 'lucide-react';
import { formatBytes } from '../../utils/formatBytes';

const UploadModal = ({ isOpen, onClose, folders, defaultFolderId, onUploadSuccess }) => {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [folderId, setFolderId] = useState(defaultFolderId || '');
  const [isPublic, setIsPublic] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef(null);

  if (!isOpen) return null;

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, 10));
    setStatusMessage(null);
  };

  const removeFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    addFiles(e.dataTransfer.files);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      toast.error('Please select at least one file');
      return;
    }

    const formData = new FormData();
    selectedFiles.forEach((file) => formData.append('files', file));
    if (folderId) formData.append('folderId', folderId);
    formData.append('isPublic', String(isPublic));

    try {
      setUploading(true);
      setProgress(0);
      setStatusMessage(null);

      const response = await axios.post('/api/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        }
      });

      setStatusMessage({ type: 'success', text: response.data.message });
      toast.success(response.data.message);
      setSelectedFiles([]);
      onUploadSuccess?.();
      setTimeout(() => {
        setStatusMessage(null);
        onClose();
      }, 600);
    } catch (error) {
      const msg = error.response?.data?.error || 'Upload failed';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800">Upload Files to Cloudy</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-[#16B9DC] bg-[#EBF9FC]'
                : 'border-slate-200 hover:border-[#16B9DC] hover:bg-slate-50'
            }`}
          >
            <UploadCloud className="w-10 h-10 text-[#16B9DC] mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Drag & drop files here, or click to browse
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Images, PDF, DOCX, XLSX, TXT, MP3, MP4 (up to 10 files)
            </p>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.gif,.webp,.svg,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.ppt,.pptx,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.mov"
              onChange={(e) => addFiles(e.target.files)}
              className="hidden"
            />
          </div>

          {/* Selected Files List */}
          {selectedFiles.length > 0 && (
            <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
              {selectedFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2 text-xs"
                >
                  <div className="flex items-center space-x-2 min-w-0">
                    <FileIcon className="w-4 h-4 text-[#3545D5] shrink-0" />
                    <span className="font-medium text-slate-700 truncate">{file.name}</span>
                    <span className="text-slate-400 shrink-0">({formatBytes(file.size)})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    className="text-slate-400 hover:text-red-500 ml-2"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Folder & Visibility */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Target Folder
              </label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#16B9DC]"
              >
                <option value="">Auto-detect by file type</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center space-x-2 text-sm text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded text-[#16B9DC] focus:ring-[#16B9DC]"
                />
                <span>Share publicly</span>
              </label>
            </div>
          </div>

          {/* Progress Bar */}
          {uploading && (
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                <span>Uploading to AWS S3...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#16B9DC] to-[#3545D5] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Status Banner */}
          {statusMessage && (
            <div
              className={`flex items-center space-x-2 text-xs font-medium p-3 rounded-xl ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-600'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-[#3545D5] hover:bg-[#2A38B8] disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : `Upload (${selectedFiles.length})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UploadModal;
