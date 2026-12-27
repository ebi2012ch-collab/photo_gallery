import React, { useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { User, ShieldCheck, HardDrive, HelpCircle, Cloud, Cpu, Lock } from 'lucide-react';
import { formatBytes } from '../../utils/formatBytes';

export const SettingsView = ({ user, storage, onProfileUpdated, onOpenUpgrade }) => {
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await axios.put('/api/auth/profile', { fullName, username });
      toast.success('Profile updated successfully');
      onProfileUpdated?.();
    } catch (error) {
      toast.error(error.response?.data?.error || error.response?.data?.errors?.[0]?.msg || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-slate-800">Account Settings</h2>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100">
        <div className="flex items-center space-x-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#EBF9FC] text-[#16B9DC] flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Profile Information</h3>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#16B9DC]"
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
            <input
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#16B9DC]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#3545D5] hover:bg-[#2A38B8] disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#3545D5] flex items-center justify-center">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Storage Quota</h3>
            <p className="text-xs text-slate-500">
              {formatBytes(storage?.usedBytes)} used of {formatBytes(storage?.quotaBytes)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenUpgrade}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#16B9DC] hover:bg-[#12A3C2]"
        >
          Manage Plan
        </button>
      </div>
    </div>
  );
};

export const HelpView = () => (
  <div className="space-y-6">
    <div className="flex items-center space-x-2">
      <HelpCircle className="w-6 h-6 text-[#16B9DC]" />
      <h2 className="text-xl font-bold text-slate-800">Cloudy Help & Architecture</h2>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
        <Cloud className="w-6 h-6 text-[#16B9DC] mb-2" />
        <h3 className="text-sm font-bold text-slate-800 mb-1">Private AWS S3 Storage</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          All uploaded images, documents, audio, and videos are stored in a private S3 bucket and accessed exclusively through temporary presigned URLs.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
        <Cpu className="w-6 h-6 text-[#3545D5] mb-2" />
        <h3 className="text-sm font-bold text-slate-800 mb-1">AWS Lambda Thumbnails</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Every image uploaded to S3 automatically triggers an AWS Lambda function that generates a resized thumbnail for fast gallery previews.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
        <Lock className="w-6 h-6 text-emerald-500 mb-2" />
        <h3 className="text-sm font-bold text-slate-800 mb-1">Recycle Bin & Restoration</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Deleting a file moves it to the Bin first. You can restore it anytime or permanently delete it to free up storage quota.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
        <ShieldCheck className="w-6 h-6 text-amber-500 mb-2" />
        <h3 className="text-sm font-bold text-slate-800 mb-1">Signature & Quota Validation</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          The backend verifies file extensions, MIME types, magic-byte signatures, and your personal storage quota before storing files.
        </p>
      </div>
    </div>
  </div>
);
