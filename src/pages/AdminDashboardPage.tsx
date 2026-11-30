import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardShell } from '../components/Layout';
import { StatusIndicator } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatShortDate } from '../lib/api';

type AdminTab =
  | 'analytics'
  | 'companies'
  | 'offers'
  | 'duplicates'
  | 'fraud'
  | 'appeals'
  | 'users'
  | 'audit';

export function AdminDashboardPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [companies, setCompanies] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [fraudReports, setFraudReports] = useState<any[]>([]);
  const [entities, setEntities] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [hrList, setHrList] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = async () => {
    if (!token || user?.role !== 'PLATFORM_ADMIN') return;
    try {
      const [s, c, o, d, f, e, ap, u, hr, al] = await Promise.all([
        apiRequest<Record<string, number>>('/api/stats/overview', { token }),
        apiRequest<{ companies: any[] }>('/api/companies', { token }),
        apiRequest<{ offers: any[] }>('/api/offers', { token }),
        apiRequest<{ clusters: any[] }>('/api/admin/duplicates', { token }),
        apiRequest<{ reports: any[] }>('/api/fraud-reports', { token }),
        apiRequest<{ entities: any[] }>('/api/suspicious-entities', { token }),
        apiRequest<{ appeals: any[] }>('/api/appeals', { token }),
        apiRequest<{ users: any[] }>('/api/admin/users', { token }),
        apiRequest<{ hrProfiles: any[] }>('/api/hr-profiles', { token }),
        apiRequest<{ logs: any[] }>('/api/admin/audit-logs', { token }),
      ]);
      setStats(s);
      setCompanies(c.companies);
      setOffers(o.offers);
      setDuplicates(d.clusters);
      setFraudReports(f.reports);
      setEntities(e.entities);
      setAppeals(ap.appeals);
      setUsersList(u.users);
      setHrList(hr.hrProfiles);
      setAuditLogs(al.logs);
    } catch (error: unknown) {
      setErr(
        error instanceof Error ? error.message : 'Failed to load admin console'
      );
    }
  };

  useEffect(() => {
    loadAll();
  }, [token, user?.role]);

  if (!user || user.role !== 'PLATFORM_ADMIN') {
    return (
      <DashboardShell
        currentPath={currentPath}
        navigate={navigate}
        title="Platform Administration"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-base font-bold text-navy-900">
            Platform Administrator Access Required
          </div>
          <p className="text-sm text-slate-600">
            Sign in with a Platform Admin account to manage companies, fraud
            investigations, appeals, and audit logs.
          </p>
        </div>
      </DashboardShell>
    );
  }

  const runAction = async (
    path: string,
    method: 'PATCH' | 'POST',
    body: unknown,
    successText: string
  ) => {
    setMsg('');
    setErr('');
    try {
      await apiRequest(path, { method, token, body });
      setMsg(successText);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Action failed');
    }
  };

  const chartData = stats
    ? [
        { name: 'Verified Offers', count: stats.verifiedOffers },
        { name: 'Suspicious', count: stats.suspiciousOffers },
        { name: 'Duplicates', count: stats.duplicateOffers },
        { name: 'Pending Review', count: stats.pendingRequests },
        { name: 'Active Fraud Cases', count: stats.fraudReportsUnderInvestigation },
      ]
    : [];

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title="Platform Administration Console"
      subtitle="Centralized compliance governance, company approvals, fraud investigation, appeals, and immutable audit logs."
    >
      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 rounded-xl">
        {(
          [
            ['analytics', 'Analytics'],
            ['companies', `Companies (${companies.length})`],
            ['offers', `Offers (${offers.length})`],
            ['duplicates', `Duplicates (${duplicates.length})`],
            ['fraud', `Fraud & Blacklist (${fraudReports.length})`],
            ['appeals', `Appeals (${appeals.length})`],
            ['users', `Users & HR (${usersList.length})`],
            ['audit', `Audit Logs (${auditLogs.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
              tab === key
                ? 'bg-white text-navy-900 shadow-sm'
                : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* 1. Analytics Tab */}
      {tab === 'analytics' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              ['Registered Candidates', stats.totalCandidates],
              ['Verified Companies', `${stats.verifiedCompanies}/${stats.totalCompanies}`],
              ['Offers Uploaded', stats.uploadedOffers],
              ['Suspicious + Duplicates', stats.suspiciousOffers + stats.duplicateOffers],
              ['Fraud Investigations', stats.fraudReportsUnderInvestigation],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="bg-white border border-slate-200 rounded-xl p-4"
              >
                <div className="text-xs text-slate-500">{label}</div>
                <div className="text-2xl font-bold text-navy-900 font-mono tabular-nums mt-1">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-navy-900 font-display">
              Verification Outcomes & Fraud Queue Distribution
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 2. Companies Tab */}
      {tab === 'companies' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Company & CIN</th>
                  <th className="py-3 px-4">Domain · Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-navy-900">{c.name}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {c.cinNumber}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600">
                      {c.emailDomain} · {c.authorizedHrContact}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={c.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `/api/companies/${c.id}/status`,
                            'PATCH',
                            {
                              status: 'VERIFIED',
                              notes: 'Corporate registration & domain verified by Platform Admin',
                            },
                            `${c.name} approved as VERIFIED.`
                          )
                        }
                        className="px-2.5 py-1 rounded bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `/api/companies/${c.id}/status`,
                            'PATCH',
                            {
                              status: 'SUSPENDED',
                              notes: 'Suspended pending compliance audit',
                            },
                            `${c.name} marked SUSPENDED.`
                          )
                        }
                        className="px-2.5 py-1 rounded border border-amber-400 text-amber-800 text-xs font-semibold cursor-pointer"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `/api/companies/${c.id}/status`,
                            'PATCH',
                            {
                              status: 'REJECTED',
                              notes: 'Insufficient corporate incorporation evidence',
                            },
                            `${c.name} rejected.`
                          )
                        }
                        className="px-2.5 py-1 rounded border border-red-300 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Offers Tab */}
      {tab === 'offers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Offer File & Candidate</th>
                  <th className="py-3 px-4">Company · Domain</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offers.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-navy-900">
                        #{o.id} · {o.fileName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {o.candidateName || 'Unknown'} · {o.jobDesignation || 'N/A'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {o.companyName || 'Unmatched'} ·{' '}
                      <span className="font-mono">{o.emailDomainFound || 'N/A'}</span>
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={o.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/offers/${o.id}`)}
                        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `/api/offers/${o.id}/status`,
                            'PATCH',
                            {
                              status: 'SUSPICIOUS',
                              notes: 'Flagged by Platform Admin compliance check',
                            },
                            `Offer #${o.id} marked SUSPICIOUS.`
                          )
                        }
                        className="px-2 py-1 rounded border border-red-300 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        Flag Suspicious
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Duplicate Investigation Tab */}
      {tab === 'duplicates' && (
        <div className="space-y-4">
          {duplicates.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No duplicate SHA-256 document clusters detected.
            </div>
          ) : (
            duplicates.map((cluster) => (
              <div
                key={cluster.sha256Hash}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="text-xs font-mono text-slate-600 break-all">
                    SHA-256: {cluster.sha256Hash}
                  </div>
                  <div className="text-xs font-semibold text-amber-700 whitespace-nowrap">
                    {cluster.count} Matching Submissions
                  </div>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {cluster.offers.map((o: any) => (
                    <div
                      key={o.id}
                      className="py-2 flex items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-semibold text-navy-900">
                          #{o.id} · {o.fileName}
                        </span>{' '}
                        · {o.candidateName || 'Unknown'} · {o.companyName || 'N/A'}
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusIndicator status={o.verificationStatus} />
                        <button
                          type="button"
                          onClick={() => navigate(`/offers/${o.id}`)}
                          className="text-teal-700 font-semibold hover:underline cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. Fraud Reports & Blacklist Tab */}
      {tab === 'fraud' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-bold text-navy-900 text-sm">
              Fraud Investigation Queue
            </div>
            <div className="divide-y divide-slate-100">
              {fraudReports.map((fr) => (
                <div
                  key={fr.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-navy-900">
                        #{fr.id} · {fr.entityName}
                      </span>
                      <StatusIndicator status={fr.investigationStatus} />
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      {fr.category} · {fr.entityEmailOrDomain}
                    </div>
                    <p className="text-xs text-slate-700">{fr.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `/api/fraud-reports/${fr.id}/status`,
                          'PATCH',
                          {
                            status: 'NEEDS_EVIDENCE',
                            notes: 'Requested additional signed offer PDF or payment receipt.',
                            publishToRegistry: false,
                          },
                          `Report #${fr.id} set to NEEDS EVIDENCE.`
                        )
                      }
                      className="px-2.5 py-1.5 rounded border border-amber-400 text-amber-800 text-xs font-semibold cursor-pointer"
                    >
                      Request Evidence
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `/api/fraud-reports/${fr.id}/status`,
                          'PATCH',
                          {
                            status: 'APPROVED_VERIFIED',
                            notes: `Verified fraud report #${fr.id} with corroborated evidence.`,
                            publishToRegistry: true,
                          },
                          `Report #${fr.id} verified and published to Suspicious Entity Registry.`
                        )
                      }
                      className="px-2.5 py-1.5 rounded bg-red-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Verify & List Entity
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `/api/fraud-reports/${fr.id}/status`,
                          'PATCH',
                          {
                            status: 'REJECTED',
                            notes: 'Insufficient evidence to substantiate fraud claim.',
                            publishToRegistry: false,
                          },
                          `Report #${fr.id} rejected.`
                        )
                      }
                      className="px-2.5 py-1.5 rounded border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-900">
              Active Evidence-Backed Suspicious Entities ({entities.length})
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {entities.map((ent) => (
                <div
                  key={ent.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-navy-900">
                      {ent.entityName} ({ent.identifier})
                    </div>
                    <div className="text-slate-600">{ent.publicSummary}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusIndicator status={ent.status} />
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `/api/admin/suspicious-entities/${ent.id}/status`,
                          'PATCH',
                          {
                            status: 'REMOVED',
                            reason: 'Removed by compliance administrator after review',
                          },
                          `${ent.entityName} removed from active registry.`
                        )
                      }
                      className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. Appeals Tab */}
      {tab === 'appeals' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {appeals.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No pending or past appeals.
            </div>
          ) : (
            appeals.map((a) => (
              <div
                key={a.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-navy-900">
                      Appeal #{a.id} · {a.reason}
                    </span>
                    <StatusIndicator status={a.status} />
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    Appellant: {a.appellantEmail} · {formatShortDate(a.createdAt)}
                  </div>
                  <p className="text-xs text-slate-700">
                    {a.supportingStatement}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        `/api/appeals/${a.id}/status`,
                        'PATCH',
                        {
                          status: 'APPROVED_REMOVED',
                          notes: 'Appeal upheld; entity listing removed.',
                        },
                        `Appeal #${a.id} approved.`
                      )
                    }
                    className="px-3 py-1.5 rounded bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Approve & Remove Listing
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        `/api/appeals/${a.id}/status`,
                        'PATCH',
                        {
                          status: 'REJECTED',
                          notes: 'Insufficient documentation to overturn corroborated evidence.',
                        },
                        `Appeal #${a.id} rejected.`
                      )
                    }
                    className="px-3 py-1.5 rounded border border-red-300 text-red-700 text-xs font-semibold cursor-pointer"
                  >
                    Reject Appeal
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 7. Users & HR Tab */}
      {tab === 'users' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-bold text-navy-900 text-sm">
              HR Identity Verification Requests ({hrList.length})
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              {hrList.map((hr) => (
                <div
                  key={hr.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-navy-900">
                      {hr.userName} ({hr.corporateEmail})
                    </div>
                    <div className="text-xs text-slate-500">
                      {hr.companyName} · {hr.designation}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusIndicator status={hr.verificationStatus} />
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `/api/hr-profiles/${hr.id}/status`,
                          'PATCH',
                          { status: 'VERIFIED', reason: 'Admin HR verification' },
                          `HR ${hr.userName} verified.`
                        )
                      }
                      className="px-2.5 py-1 rounded bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Verify HR
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 font-bold text-navy-900 text-sm">
              All Registered Users ({usersList.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Name & Email</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">State</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-navy-900">{u.name}</div>
                        <div className="font-mono text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        {u.role} {u.isDemo ? '· Demo' : ''}
                      </td>
                      <td className="py-2.5 px-4">
                        {u.isActive ? 'Active' : 'Suspended'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              `/api/admin/users/${u.id}/status`,
                              'PATCH',
                              {
                                isActive: !u.isActive,
                                reason: u.isActive
                                  ? 'Suspended by Platform Admin'
                                  : 'Re-activated by Platform Admin',
                              },
                              `User ${u.email} ${u.isActive ? 'suspended' : 'activated'}.`
                            )
                          }
                          className="px-2.5 py-1 rounded border border-slate-300 font-semibold cursor-pointer"
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 8. Audit Logs Tab */}
      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action & Target</th>
                  <th className="py-3 px-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-navy-900">
                        {log.userEmail}
                      </div>
                      <div className="text-slate-500">{log.userRole}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-navy-900">
                      {log.action} ({log.targetType} #{log.targetId || '—'})
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
