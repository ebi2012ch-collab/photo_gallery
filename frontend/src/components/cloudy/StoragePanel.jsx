import React from 'react';
import { Image, FileText, Music, Video, Folder, Edit3, Upload } from 'lucide-react';
import { formatBytes } from '../../utils/formatBytes';

const CATEGORY_META = [
  { key: 'image', label: 'Image', icon: Image, bg: 'bg-cyan-50', color: 'text-[#16B9DC]' },
  { key: 'document', label: 'Document', icon: FileText, bg: 'bg-blue-50', color: 'text-[#3545D5]' },
  { key: 'audio', label: 'Audio', icon: Music, bg: 'bg-sky-50', color: 'text-sky-500' },
  { key: 'video', label: 'Video', icon: Video, bg: 'bg-indigo-50', color: 'text-indigo-500' },
  { key: 'other', label: 'Other files', icon: Folder, bg: 'bg-teal-50', color: 'text-teal-500' }
];

const StoragePanel = ({
  storage,
  activeCategory,
  onSelectCategory,
  editMode,
  onToggleEditMode,
  onOpenUpload
}) => {
  const usedBytes = storage?.usedBytes || 0;
  const quotaBytes = storage?.quotaBytes || 1073741824;
  const remainingBytes = storage?.remainingBytes ?? Math.max(0, quotaBytes - usedBytes);
  const ratio = Math.min(1, usedBytes / Math.max(1, quotaBytes));

  // Semicircle arc math (radius 78, center 100,96)
  const radius = 76;
  const circumference = Math.PI * radius;
  const totalFill = ratio * circumference;
  const cyanPortion = Math.min(totalFill, circumference * 0.65);
  const bluePortion = Math.max(0, totalFill - cyanPortion);

  return (
    <aside className="w-full xl:w-80 shrink-0 bg-white border-t xl:border-t-0 xl:border-l border-slate-100 p-6 flex flex-col justify-between xl:rounded-r-[28px]">
      <div>
        <h2 className="text-lg font-bold text-slate-800 text-center mb-4">Storage</h2>

        {/* Semicircular Gauge */}
        <div className="flex flex-col items-center mb-6">
          <div className="relative w-52 h-28 flex items-end justify-center">
            <svg viewBox="0 0 200 110" className="w-full h-full overflow-visible">
              {/* Background Track */}
              <path
                d="M 24 96 A 76 76 0 0 1 176 96"
                fill="none"
                stroke="#EBF5FA"
                strokeWidth="22"
                strokeLinecap="round"
              />
              {/* Cyan Arc */}
              {cyanPortion > 0 && (
                <path
                  d="M 24 96 A 76 76 0 0 1 176 96"
                  fill="none"
                  stroke="#16B9DC"
                  strokeWidth="22"
                  strokeLinecap="round"
                  strokeDasharray={`${cyanPortion} ${circumference}`}
                />
              )}
              {/* Deep Blue Accent Arc */}
              {bluePortion > 0 && (
                <path
                  d="M 24 96 A 76 76 0 0 1 176 96"
                  fill="none"
                  stroke="#3545D5"
                  strokeWidth="22"
                  strokeLinecap="round"
                  strokeDasharray={`${bluePortion} ${circumference}`}
                  strokeDashoffset={-cyanPortion}
                />
              )}
            </svg>
          </div>

          <div className="text-center -mt-1">
            <p className="text-2xl font-extrabold text-slate-800">
              {formatBytes(usedBytes)}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Of {formatBytes(quotaBytes)} Capacity
            </p>
            <p className="text-[11px] font-medium text-[#16B9DC] mt-1">
              {formatBytes(remainingBytes)} Remaining
            </p>
          </div>
        </div>

        {/* Storage Categories */}
        <div className="space-y-3">
          {CATEGORY_META.map(({ key, label, icon: Icon, bg, color }) => {
            const catStats = storage?.categories?.[key] || { count: 0, bytes: 0 };
            const isSelected = activeCategory === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectCategory(isSelected ? null : key)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all text-left ${
                  isSelected
                    ? 'bg-[#EBF9FC] ring-1 ring-[#16B9DC]/40'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-700 leading-tight">{label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {catStats.count} {catStats.count === 1 ? 'file' : 'files'}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold text-slate-700">
                  {formatBytes(catStats.bytes)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Action Buttons */}
      <div className="grid grid-cols-2 gap-3 mt-8">
        <button
          type="button"
          onClick={onToggleEditMode}
          className={`flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all shadow-md ${
            editMode
              ? 'bg-slate-800 text-white shadow-slate-500/20'
              : 'bg-[#16B9DC] hover:bg-[#12A3C2] text-white shadow-cyan-500/25'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>{editMode ? 'Done' : 'Edit'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenUpload}
          className="flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#3545D5] hover:bg-[#2A38B8] text-white shadow-md shadow-indigo-500/25 transition-all"
        >
          <Upload className="w-4 h-4" />
          <span>Upload</span>
        </button>
      </div>
    </aside>
  );
};

export default StoragePanel;
