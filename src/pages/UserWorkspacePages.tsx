import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Search, Trash2 } from 'lucide-react';
import { DashboardShell } from '../components/Layout';
import { StatusIndicator } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import {
  apiRequest,
  formatCurrencyINR,
  formatShortDate,
} from '../lib/api';

export function VerificationHistoryPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [offers, setOffers] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const loadHistory = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await apiRequest<{ offers: any[] }>(
        `/api/offers?${params.toString()}`,
        { token }
      );
      setOffers(res.offers);
    } catch {
      // Quiet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [token, statusFilter]);

  const handleDelete = async (id: number) => {
    if (!token) return;
    setMsg('');
    try {
      await apiRequest(`/api/offers/${id}`, { method: 'DELETE', token });
      setMsg(`Offer record #${id} permanently removed per your deletion request.`);
      await loadHistory();
    } catch {
      // Quiet
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-navy-900">Sign In Required</h1>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title="Verification History"
      subtitle="Search, filter, inspect, or permanently delete your verification records."
    >
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filename, company, candidate, or role..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={loadHistory}
            className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold cursor-pointer"
          >
            Search
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {[
            'ALL',
            'VERIFIED',
            'SUSPICIOUS',
            'DUPLICATE',
            'PENDING_REVIEW',
            'UNVERIFIED',
          ].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                statusFilter === s
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">
          {msg}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Document & Date</th>
                <th className="py-3 px-4">Company · Role</th>
                <th className="py-3 px-4 text-right">Annual CTC</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading history...
                  </td>
                </tr>
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No matching offer records found.
                  </td>
                </tr>
              ) : (
                offers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-navy-900">
                        {o.fileName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        #{o.id} · {formatShortDate(o.createdAt)} ·{' '}
                        {o.extractionMethod}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {o.companyName || 'Unmatched'} ·{' '}
                      {o.jobDesignation || 'Not detected'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatCurrencyINR(o.annualCtc)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={o.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/offers/${o.id}`)}
                        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        Report
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete record ${o.id}`}
                        onClick={() => handleDelete(o.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}

export function UserProfilePage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, profile, token, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(profile?.candidateProfile?.phone || '');
  const [location, setLocation] = useState(
    profile?.candidateProfile?.location || ''
  );
  const [currentTitle, setCurrentTitle] = useState(
    profile?.candidateProfile?.currentTitle || ''
  );
  const [experienceYears, setExperienceYears] = useState(
    String(profile?.candidateProfile?.experienceYears ?? 0)
  );
  const [skills, setSkills] = useState(profile?.candidateProfile?.skills || '');
  const [bio, setBio] = useState(profile?.candidateProfile?.bio || '');
  const [designation, setDesignation] = useState(
    profile?.hrProfile?.designation || ''
  );
  const [employeeId, setEmployeeId] = useState(
    profile?.hrProfile?.employeeId || ''
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.user.name);
      setPhone(profile.candidateProfile?.phone || '');
      setLocation(profile.candidateProfile?.location || '');
      setCurrentTitle(profile.candidateProfile?.currentTitle || '');
      setExperienceYears(String(profile.candidateProfile?.experienceYears ?? 0));
      setSkills(profile.candidateProfile?.skills || '');
      setBio(profile.candidateProfile?.bio || '');
      setDesignation(profile.hrProfile?.designation || '');
      setEmployeeId(profile.hrProfile?.employeeId || '');
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-navy-900">Sign In Required</h1>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      await apiRequest('/api/profile', {
        method: 'PUT',
        token,
        body: {
          name,
          phone,
          location,
          currentTitle,
          experienceYears: Number(experienceYears) || 0,
          skills,
          bio,
          designation,
          employeeId,
        },
      });
      await refreshProfile();
      setMsg('Profile updated in PostgreSQL database.');
    } catch (error: unknown) {
      setErr(error instanceof Error ? error.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title="User Profile"
      subtitle="Manage your identity details and role-specific credentials."
    >
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-2xl"
      >
        {msg && (
          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {err}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Account Email
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg text-slate-500 font-mono"
            />
          </div>
        </div>

        {user.role === 'CANDIDATE' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City / Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Job Title
                </label>
                <input
                  type="text"
                  value={currentTitle}
                  onChange={(e) => setCurrentTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Years of Experience
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Core Skills
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Profile Summary
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </>
        )}

        {user.role === 'HR' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                HR Designation
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employee ID
              </label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </DashboardShell>
  );
}

export function NotificationsPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ notifications: any[] }>(
        '/api/notifications',
        { token }
      );
      setItems(res.notifications);
    } catch {
      // Quiet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [token]);

  const markRead = async (id: number) => {
    if (!token) return;
    await apiRequest(`/api/notifications/${id}/read`, {
      method: 'PATCH',
      token,
    });
    await loadNotifications();
  };

  const markAllRead = async () => {
    if (!token) return;
    await apiRequest('/api/notifications/read-all', {
      method: 'POST',
      token,
    });
    await loadNotifications();
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-navy-900">Sign In Required</h1>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title="Notifications"
      subtitle="Verification updates, duplicate fingerprint warnings, and compliance decisions."
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
        >
          <CheckCheck className="w-3.5 h-3.5 text-teal-700" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading notifications...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm text-slate-600">
              You have no notifications right now.
            </div>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.isRead ? 'bg-white' : 'bg-teal-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="text-sm font-semibold text-navy-900">
                  {n.title}
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <div className="text-[11px] font-mono text-slate-400">
                  {n.type} · {formatShortDate(n.createdAt)} ·{' '}
                  {n.isRead ? 'Read' : 'Unread'}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {n.linkPath && (
                  <button
                    type="button"
                    onClick={() => navigate(n.linkPath)}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Open
                  </button>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </DashboardShell>
  );
}
