import React, { useEffect, useState } from 'react';
import { Scale, ShieldAlert, Upload } from 'lucide-react';
import { DashboardShell } from '../components/Layout';
import { StatusIndicator } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatShortDate } from '../lib/api';

interface SuspiciousEntity {
  id: number;
  entityName: string;
  entityType: string;
  identifier: string;
  severity: string;
  evidenceCount: number;
  status: string;
  publicSummary: string;
  isSimulated: boolean;
  createdAt: string;
}

interface FraudReportItem {
  id: number;
  category: string;
  entityName: string;
  entityEmailOrDomain: string;
  description: string;
  evidenceFileName: string | null;
  investigationStatus: string;
  investigatorNotes: string | null;
  createdAt: string;
}

export function FraudReportingPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [entities, setEntities] = useState<SuspiciousEntity[]>([]);
  const [reports, setReports] = useState<FraudReportItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Report form
  const [category, setCategory] = useState('FAKE_OFFER_LETTER');
  const [entityName, setEntityName] = useState('');
  const [entityEmailOrDomain, setEntityEmailOrDomain] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Appeal modal state
  const [appealTargetId, setAppealTargetId] = useState<number | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [appealStatement, setAppealStatement] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const qParam = search.trim()
        ? `?q=${encodeURIComponent(search.trim())}`
        : '';
      const entRes = await apiRequest<{ entities: SuspiciousEntity[] }>(
        `/api/suspicious-entities${qParam}`
      );
      setEntities(entRes.entities);

      if (token) {
        const repRes = await apiRequest<{ reports: FraudReportItem[] }>(
          '/api/fraud-reports',
          { token }
        );
        setReports(repRes.reports);
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      navigate('/login');
      return;
    }
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('entityName', entityName);
      formData.append('entityEmailOrDomain', entityEmailOrDomain);
      formData.append('description', description);
      if (evidenceFile) {
        formData.append('evidence', evidenceFile);
      }

      await apiRequest('/api/fraud-reports', {
        method: 'POST',
        token,
        body: formData,
        isFormData: true,
      });

      setSuccess(
        'Fraud report submitted for investigation. OfferTrust never blacklists entities publicly until evidence is verified.'
      );
      setEntityName('');
      setEntityEmailOrDomain('');
      setDescription('');
      setEvidenceFile(null);
      await loadAll();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit fraud report'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !appealTargetId) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest('/api/appeals', {
        method: 'POST',
        token,
        body: {
          suspiciousEntityId: appealTargetId,
          reason: appealReason,
          supportingStatement: appealStatement,
        },
      });
      setSuccess(
        'Appeal logged for compliance review. Entity status updated to Under Appeal.'
      );
      setAppealTargetId(null);
      setAppealReason('');
      setAppealStatement('');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Appeal submission failed');
    }
  };

  const body = (
    <div className="space-y-8">
      {/* Governance Guardrail */}
      <div className="bg-navy-900 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold">
            Evidence-Backed Fraud Watch & Due Process
          </div>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            OfferTrust never publicly blacklists any organization or recruiter
            based on unverified allegations. Listings below reflect corroborated
            evidence reviewed by compliance administrators, and every entity may
            file an appeal.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Submit Fraud Report */}
        <form
          onSubmit={handleSubmitReport}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 self-start"
        >
          <h2 className="text-lg font-bold text-navy-900 font-display">
            Report Recruitment Fraud
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fraud Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="FAKE_OFFER_LETTER">Fake Offer Letter</option>
              <option value="FAKE_HR">Fake HR Representative</option>
              <option value="FRAUDULENT_AGENCY">Fraudulent Recruitment Agency</option>
              <option value="PAYMENT_SCAM">Recruitment Payment Scam</option>
              <option value="COMPANY_IMPERSONATION">Company Impersonation</option>
              <option value="MANIPULATED_DOCUMENT">Manipulated Recruitment Document</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Entity / Recruiter / Agency Name
            </label>
            <input
              type="text"
              required
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
              placeholder="e.g., Apex Careers Desk"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sender Email, Domain, or Phone
            </label>
            <input
              type="text"
              required
              value={entityEmailOrDomain}
              onChange={(e) => setEntityEmailOrDomain(e.target.value)}
              placeholder="e.g., hr-desk@scam-domain.example"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Incident Description
            </label>
            <textarea
              required
              minLength={15}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe how contact occurred, payment amounts requested, or document alterations..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Supporting Evidence (PDF / Screenshot)
            </label>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {evidenceFile ? evidenceFile.name : 'Attach Evidence File'}
              </span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold cursor-pointer"
          >
            {user
              ? submitting
                ? 'Submitting...'
                : 'Submit Evidence Report'
              : 'Sign In to Submit Report'}
          </button>
        </form>

        {/* Evidence-Backed Suspicious Entity Registry */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-navy-900 font-display">
                Verified Suspicious Entity Registry
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search domain or entity..."
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={loadAll}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-navy-900 text-white cursor-pointer"
                >
                  Search
                </button>
              </div>
            </div>

            {loading ? (
              <div className="text-sm text-slate-500 py-6 text-center">
                Loading registry...
              </div>
            ) : entities.length === 0 ? (
              <div className="text-sm text-slate-500 py-6 text-center">
                No active suspicious entity warnings match your search.
              </div>
            ) : (
              <div className="space-y-3">
                {entities.map((ent) => (
                  <div
                    key={ent.id}
                    className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-navy-900">
                          {ent.entityName}
                        </div>
                        <div className="text-xs font-mono text-red-700">
                          {ent.identifier} · {ent.entityType.replace('_', ' ')}
                          {ent.isSimulated ? ' · Simulated Demo' : ''}
                        </div>
                      </div>
                      <StatusIndicator status={ent.status} />
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {ent.publicSummary}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span>
                        Corroborated Evidence Records:{' '}
                        <span className="font-mono font-semibold">
                          {ent.evidenceCount}
                        </span>{' '}
                        · Severity: {ent.severity}
                      </span>
                      {user && (
                        <button
                          type="button"
                          onClick={() => setAppealTargetId(ent.id)}
                          className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline cursor-pointer"
                        >
                          <Scale className="w-3 h-3" />
                          <span>File Appeal / Correction</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {appealTargetId && (
            <form
              onSubmit={handleAppealSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
            >
              <h3 className="text-base font-bold text-navy-900 font-display">
                Submit Correction / Removal Appeal (Listing #{appealTargetId})
              </h3>
              <input
                type="text"
                required
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Appeal reason (e.g., Official corporate domain ownership proof)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <textarea
                required
                rows={3}
                value={appealStatement}
                onChange={(e) => setAppealStatement(e.target.value)}
                placeholder="Provide verifiable corporate registration or official contact details for compliance review..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Submit Appeal
                </button>
                <button
                  type="button"
                  onClick={() => setAppealTargetId(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* User's Submitted Fraud Reports */}
          {user && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-base font-bold text-navy-900 font-display">
                Your Fraud Reports & Investigation Status
              </h3>
              {reports.length === 0 ? (
                <p className="text-xs text-slate-500">
                  You have not submitted any fraud reports yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reports.map((r) => (
                    <div key={r.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-navy-900">
                          #{r.id} · {r.entityName}
                        </div>
                        <StatusIndicator status={r.investigationStatus} />
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {r.category.replace(/_/g, ' ')} ·{' '}
                        {r.entityEmailOrDomain} ·{' '}
                        {formatShortDate(r.createdAt)}
                      </div>
                      <p className="text-xs text-slate-600">{r.description}</p>
                      {r.investigatorNotes && (
                        <div className="text-xs text-teal-800 bg-teal-50 px-2.5 py-1.5 rounded">
                          Compliance Note: {r.investigatorNotes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (user) {
    return (
      <DashboardShell
        currentPath={currentPath}
        navigate={navigate}
        title="Fraud Reporting & Suspicious Entity Registry"
        subtitle="Report recruitment scams with supporting evidence and inspect verified compliance warnings."
      >
        {body}
      </DashboardShell>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-navy-900 font-display flex items-center gap-2.5">
          <ShieldAlert className="w-7 h-7 text-red-700" />
          <span>Fraud Reporting & Suspicious Entity Registry</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Check evidence-backed impersonation warnings or sign in to submit a
          fraud investigation report.
        </p>
      </div>
      {body}
    </div>
  );
}
