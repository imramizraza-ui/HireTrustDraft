import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  ShieldAlert,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { DashboardShell } from '../components/Layout';
import { StatusIndicator } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import {
  apiRequest,
  formatCurrencyINR,
  formatShortDate,
} from '../lib/api';

interface OfferItem {
  id: number;
  fileName: string;
  candidateName: string | null;
  companyName: string | null;
  jobDesignation: string | null;
  annualCtc: string | null;
  verificationStatus: string;
  isOfficialRecord: boolean;
  isSimulated: boolean;
  createdAt: string;
}

interface HrProfileItem {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  companyId: number | null;
  companyName: string;
  corporateEmail: string;
  designation: string;
  employeeId: string | null;
  verificationStatus: string;
}

export function CandidateDashboardPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ offers: OfferItem[] }>('/api/offers', { token })
      .then((res) => setOffers(res.offers))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const verifiedCount = offers.filter(
    (o) => o.verificationStatus === 'VERIFIED'
  ).length;
  const flaggedCount = offers.filter(
    (o) =>
      o.verificationStatus === 'SUSPICIOUS' ||
      o.verificationStatus === 'DUPLICATE'
  ).length;
  const pendingCount = offers.filter(
    (o) =>
      o.verificationStatus === 'PENDING_REVIEW' ||
      o.verificationStatus === 'UNVERIFIED'
  ).length;

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title={`Welcome, ${user?.name || 'Candidate'}`}
      subtitle="Candidate Portal · Verify incoming offer letters, protect against impersonation, and manage salary consent."
    >
      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Offers Checked</div>
          <div className="text-2xl font-bold text-navy-900 font-mono tabular-nums mt-1">
            {offers.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Verified Offers</div>
          <div className="text-2xl font-bold text-teal-700 font-mono tabular-nums mt-1">
            {verifiedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Suspicious / Duplicates</div>
          <div className="text-2xl font-bold text-red-700 font-mono tabular-nums mt-1">
            {flaggedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Pending / Unverified</div>
          <div className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
            {pendingCount}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => navigate('/verify-offer')}
          className="bg-navy-900 hover:bg-navy-800 text-white rounded-xl p-5 text-left space-y-2 transition-colors cursor-pointer"
        >
          <FileCheck2 className="w-5 h-5 text-teal-400" />
          <div className="text-sm font-semibold">Upload Offer Letter PDF</div>
          <div className="text-xs text-slate-300">
            Run AI forensics, SHA-256 deduplication & company domain check.
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/salaries')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-5 text-left space-y-2 transition-colors cursor-pointer"
        >
          <Wallet className="w-5 h-5 text-teal-700" />
          <div className="text-sm font-semibold text-navy-900">
            Share Salary With Consent
          </div>
          <div className="text-xs text-slate-600">
            Contribute anonymized compensation benchmarks or withdraw consent.
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/fraud-reporting')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-5 text-left space-y-2 transition-colors cursor-pointer"
        >
          <ShieldAlert className="w-5 h-5 text-red-700" />
          <div className="text-sm font-semibold text-navy-900">
            Report Recruitment Fraud
          </div>
          <div className="text-xs text-slate-600">
            Flag fake HR emails, advance-fee demands, or forged letters.
          </div>
        </button>
      </div>

      {/* Recent Verification History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-navy-900 font-display">
            Recent Offer Verification Activity
          </h2>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            View All History
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Document</th>
                <th className="py-3 px-4">Company · Role</th>
                <th className="py-3 px-4 text-right">Annual CTC</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading offers...
                  </td>
                </tr>
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No offer letters uploaded yet.
                  </td>
                </tr>
              ) : (
                offers.slice(0, 6).map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-navy-900">
                        {o.fileName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatShortDate(o.createdAt)}
                        {o.isSimulated ? ' · Simulated' : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {o.companyName || 'Unknown'} ·{' '}
                      {o.jobDesignation || 'Not extracted'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-navy-900">
                      {formatCurrencyINR(o.annualCtc)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={o.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/offers/${o.id}`)}
                        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        View Report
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

export function HrDashboardPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, profile, token } = useAuth();
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOffers = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ offers: OfferItem[] }>('/api/offers', {
        token,
      });
      setOffers(res.offers);
    } catch {
      // Quiet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, [token]);

  const officialCount = offers.filter((o) => o.isOfficialRecord).length;
  const candidateQueue = offers.filter((o) => !o.isOfficialRecord);

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title={`HR Workspace · ${user?.name || 'HR Professional'}`}
      subtitle="Upload official offer records, validate candidate-submitted offers, and monitor company impersonation alerts."
    >
      {/* HR Identity Status Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="text-base font-bold text-navy-900 font-display">
              {profile?.hrCompany?.name || 'Company Affiliation Pending'}
            </span>
            <StatusIndicator
              status={profile?.hrProfile?.verificationStatus || 'PENDING'}
            />
          </div>
          <div className="text-xs text-slate-600 font-mono">
            {profile?.hrProfile?.designation || 'HR Representative'} ·{' '}
            {profile?.hrProfile?.corporateEmail || user?.email}
            {profile?.hrProfile?.employeeId
              ? ` · ID: ${profile.hrProfile.employeeId}`
              : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/verify-offer')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileCheck2 className="w-4 h-4 text-teal-400" />
          <span>Upload Official Offer Letter</span>
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Official Issued Records</div>
          <div className="text-2xl font-bold text-teal-700 font-mono tabular-nums mt-1">
            {officialCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">
            Candidate Submissions Linked
          </div>
          <div className="text-2xl font-bold text-navy-900 font-mono tabular-nums mt-1">
            {candidateQueue.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">
            Flagged Suspicious / Duplicates
          </div>
          <div className="text-2xl font-bold text-red-700 font-mono tabular-nums mt-1">
            {
              offers.filter(
                (o) =>
                  o.verificationStatus === 'SUSPICIOUS' ||
                  o.verificationStatus === 'DUPLICATE'
              ).length
            }
          </div>
        </div>
      </div>

      {/* Authorized Company Offer Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-base font-bold text-navy-900 font-display">
            Authorized Company Offer Verification Queue
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Only offers associated with your verified company are accessible
            here.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Candidate</th>
                <th className="py-3 px-4">Role · Type</th>
                <th className="py-3 px-4 text-right">Annual CTC</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading company records...
                  </td>
                </tr>
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No offer records associated with your company yet.
                  </td>
                </tr>
              ) : (
                offers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-navy-900">
                        {o.candidateName || 'Unidentified'}
                      </div>
                      <div className="text-xs text-slate-500">{o.fileName}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {o.jobDesignation || 'N/A'} ·{' '}
                      {o.isOfficialRecord
                        ? 'Official HR Record'
                        : 'Candidate Submission'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {formatCurrencyINR(o.annualCtc)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={o.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/offers/${o.id}`)}
                        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        Inspect & Review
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

export function CompanyDashboardPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { profile, token } = useAuth();
  const [hrList, setHrList] = useState<HrProfileItem[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = async () => {
    if (!token) return;
    try {
      const [hrs, offs] = await Promise.all([
        apiRequest<{ hrProfiles: HrProfileItem[] }>('/api/hr-profiles', {
          token,
        }),
        apiRequest<{ offers: OfferItem[] }>('/api/offers', { token }),
      ]);
      setHrList(hrs.hrProfiles);
      setOffers(offs.offers);
    } catch {
      // Quiet
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleHrDecision = async (id: number, status: 'VERIFIED' | 'REJECTED') => {
    if (!token) return;
    setMsg('');
    setErr('');
    try {
      await apiRequest(`/api/hr-profiles/${id}/status`, {
        method: 'PATCH',
        token,
        body: {
          status,
          reason:
            status === 'VERIFIED'
              ? 'Confirmed active HR employment by Company Admin'
              : 'Rejected unauthorized HR affiliation',
        },
      });
      setMsg(`HR identity marked as ${status}.`);
      await loadData();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Action failed');
    }
  };

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title="Company Administrator Portal"
      subtitle="Manage registered corporate profiles, authorize official HR representatives, and review recruitment records."
    >
      {msg && (
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* Managed Companies */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-bold text-navy-900 font-display">
              Your Managed Corporate Entities
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/companies')}
            className="px-3.5 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold cursor-pointer"
          >
            Register / Manage Companies
          </button>
        </div>

        {profile?.managedCompanies?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile.managedCompanies.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-bold text-navy-900">{c.name}</div>
                  <div className="text-xs font-mono text-slate-600">
                    {c.emailDomain}
                  </div>
                </div>
                <StatusIndicator status={c.verificationStatus} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            No companies registered under your administrator account yet.
          </p>
        )}
      </div>

      {/* HR Verification Management */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-teal-700" />
          <h2 className="text-base font-bold text-navy-900 font-display">
            Authorized HR Representative Approvals
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">HR Name & Email</th>
                <th className="py-3 px-4">Company · Designation</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hrList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    No HR verification requests found for your companies.
                  </td>
                </tr>
              ) : (
                hrList.map((hr) => (
                  <tr key={hr.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-navy-900">
                        {hr.userName}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {hr.corporateEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {hr.companyName} · {hr.designation}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={hr.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleHrDecision(hr.id, 'VERIFIED')}
                        className="px-2.5 py-1 rounded bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHrDecision(hr.id, 'REJECTED')}
                        className="px-2.5 py-1 rounded border border-red-300 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Company Offer Records */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-navy-900 font-display flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700" />
            <span>Recent Offer Records ({offers.length})</span>
          </h2>
          <button
            type="button"
            onClick={() => navigate('/verify-offer')}
            className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            Upload Official Record
          </button>
        </div>
        <div className="divide-y divide-slate-100 text-sm">
          {offers.slice(0, 5).map((o) => (
            <div
              key={o.id}
              className="py-2.5 flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-medium text-navy-900">
                  {o.candidateName || o.fileName} · {o.jobDesignation || 'Role'}
                </div>
                <div className="text-xs text-slate-500">
                  {o.isOfficialRecord ? 'Official Record' : 'Candidate Check'} ·{' '}
                  {formatShortDate(o.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusIndicator status={o.verificationStatus} />
                <button
                  type="button"
                  onClick={() => navigate(`/offers/${o.id}`)}
                  className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Open
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
