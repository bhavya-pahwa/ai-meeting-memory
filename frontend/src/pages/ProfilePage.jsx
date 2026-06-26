import { useState } from 'react';
import { User, Lock, Bell, Save, Check, Trash2, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';
import useAuthStore from '../store/authStore';
import { getInitials, formatDuration } from '../utils/helpers';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuthStore();

  const [profileForm, setProfileForm] = useState({ name: user?.name || '' });
  const [passForm,    setPassForm]    = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving,      setSaving]      = useState(false);
  const [savingPass,  setSavingPass]  = useState(false);

  /* ── Profile update ──────────────────────────────────────── */
  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authAPI.updateProfile(profileForm);
      updateUser(res.data.user);
      toast.success('Profile updated');
    } catch (err) { toast.error(err.message || 'Update failed'); }
    finally { setSaving(false); }
  };

  /* ── Password change ─────────────────────────────────────── */
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passForm.newPassword !== passForm.confirmPassword)
      return toast.error('New passwords do not match');
    if (passForm.newPassword.length < 8)
      return toast.error('New password must be at least 8 characters');
    setSavingPass(true);
    try {
      await authAPI.changePassword({
        currentPassword: passForm.currentPassword,
        newPassword:     passForm.newPassword,
      });
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully');
    } catch (err) { toast.error(err.message || 'Password change failed'); }
    finally { setSavingPass(false); }
  };

  const totalHours = ((user?.stats?.totalDuration || 0) / 3600).toFixed(1);

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-5">
      <h1 className="page-title">Profile Settings</h1>

      {/* ── Avatar + stats ─────────────────────────────────── */}
      <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
        className="card p-5 flex items-center gap-5 flex-wrap">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shrink-0 shadow-lg">
          <span className="text-2xl font-bold text-white">{getInitials(user?.name)}</span>
        </div>
        <div className="min-w-0">
          <p className="text-lg font-bold text-slate-900 truncate">{user?.name}</p>
          <p className="text-sm text-slate-500 truncate">{user?.email}</p>
          {user?.lastLogin && (
            <p className="text-xs text-slate-400 mt-0.5">
              Last active {formatDistanceToNow(new Date(user.lastLogin), { addSuffix: true })}
            </p>
          )}
        </div>

        {/* Stats */}
        <div className="ml-auto flex gap-6">
          {[
            { label: 'Meetings',   value: user?.stats?.totalMeetings    || 0 },
            { label: 'Hours',      value: totalHours },
            { label: 'Tasks',      value: user?.stats?.totalActionItems || 0 },
          ].map(({ label, value }) => (
            <div key={label} className="text-center">
              <p className="text-2xl font-bold text-brand-600">{value}</p>
              <p className="text-xs text-slate-400">{label}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* ── Personal info ──────────────────────────────────── */}
      <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.05 }}
        className="card p-5">
        <h2 className="section-title text-base flex items-center gap-2 mb-4">
          <User size={16} className="text-slate-400" /> Personal Info
        </h2>
        <form onSubmit={handleProfileSave} className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input type="text" className="input"
              value={profileForm.name}
              onChange={e => setProfileForm({ name: e.target.value })} required />
          </div>
          <div>
            <label className="label">Email Address</label>
            <input type="email" className="input bg-surface-50 text-slate-400 cursor-not-allowed"
              value={user?.email} disabled />
            <p className="text-xs text-slate-400 mt-1">Email cannot be changed</p>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving
              ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving…</span>
              : <span className="flex items-center gap-2"><Save size={15} />Save Changes</span>}
          </button>
        </form>
      </motion.div>

      {/* ── Password ───────────────────────────────────────── */}
      <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.1 }}
        className="card p-5">
        <h2 className="section-title text-base flex items-center gap-2 mb-4">
          <Lock size={16} className="text-slate-400" /> Change Password
        </h2>
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="label">Current Password</label>
            <input type="password" className="input" placeholder="••••••••"
              value={passForm.currentPassword}
              onChange={e => setPassForm({ ...passForm, currentPassword: e.target.value })} required />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">New Password</label>
              <input type="password" className="input" placeholder="Min 8 characters"
                value={passForm.newPassword}
                onChange={e => setPassForm({ ...passForm, newPassword: e.target.value })} required />
            </div>
            <div>
              <label className="label">Confirm New Password</label>
              <input type="password" className="input" placeholder="Repeat new password"
                value={passForm.confirmPassword}
                onChange={e => setPassForm({ ...passForm, confirmPassword: e.target.value })} required />
            </div>
          </div>
          <button type="submit" disabled={savingPass} className="btn-primary">
            {savingPass
              ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Updating…</span>
              : <span className="flex items-center gap-2"><Lock size={15} />Update Password</span>}
          </button>
        </form>
      </motion.div>

      {/* ── Account info ───────────────────────────────────── */}
      <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay:0.15 }}
        className="card p-5 border-red-100">
        <h2 className="section-title text-base flex items-center gap-2 mb-3 text-red-700">
          <AlertTriangle size={16} className="text-red-400" /> Danger Zone
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Once you delete your account, all your meetings, transcripts, and data will be permanently removed. This action cannot be undone.
        </p>
        <button
          onClick={() => {
            if (confirm('Are you absolutely sure? This will permanently delete your account and all data.')) {
              toast.error('Account deletion is disabled in demo mode.');
            }
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-red-200 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 transition-colors">
          <Trash2 size={15} /> Delete Account
        </button>
      </motion.div>
    </div>
  );
}
