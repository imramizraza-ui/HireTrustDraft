import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSearch,
  Printer,
  ShieldAlert,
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

interface OfferDetailResponse {
  offer: {
    id: number;
    fileName: string;
    fileSize: number;
    sha256Hash: string;
    extractionMethod: string;
    extractedText: string;
    candidateName: string | null;
    companyName: string | null;
    emailDomainFound: string | null;
    hrEmailFound: string | null;
    hrNameFound: string | null;
    contactPhoneFound: string | null;
    jobDesignation: string | null;
    annualCtc: string | null;
    fixedSalary: string | null;
    variableSalary: string | null;
    joiningDate: string | null;
    location: string | null;
    verificationStatus: string;
    isOfficialRecord: boolean;
    isSimulated: boolean;
    createdAt: string;
  };
  verificationResult: {
    finalStatus: string;
    domainVerified: boolean;
    companyRecordMatched: boolean;
    officialOfferMatched: boolean;
    duplicateDetected: boolean;
    duplicateOfOfferId: number | null;
    signaturePresent: boolean;
    anomalyIndicators: Array<{
      code: string;
      severity: string;
      title: string;
      detail: string;
    }>;
    aiSummary: string;
    matchedCompanyData: {
      id?: number;
      name?: string;
      website?: string;
      emailDomain?: string;
      cinNumber?: string;
      registeredAddress?: string;
      verificationStatus?: string;
      isSimulated?: boolean;
    } | null;
    reviewerNotes: string | null;
  } | null;
  duplicateHistory: Array<{
    id: number;
    fileName: string;
    verificationStatus: string;
    createdAt: string;
    isOfficialRecord: boolean;
  }>;
}

function getNextStepGuidance(status: string): {
  headline: string;
  steps: string[];
} {
  switch (status) {
    case 'VERIFIED':
      return {
        headline:
          'Corroborated against verified corporate domain and official HR issuance records.',
        steps: [
          'Safe to proceed with standard onboarding steps.',
          'Keep your offer PDF and SHA-256 fingerprint for future reference.',
          'Optionally share anonymized compensation figures with explicit consent on Salary Transparency.',
        ],
      };
    case 'SUSPICIOUS':
      return {
        headline:
          'High-risk fraud or manipulation indicators detected. Do not resign or transfer money.',
        steps: [
          'Never pay upfront laptop, security, training, or background-check deposits.',
          'Contact the employer directly via their official website careers page (never reply to free webmail addresses).',
          'Submit a formal Fraud Report with this PDF attached so compliance teams can warn other candidates.',
        ],
      };
    case 'DUPLICATE':
      return {
        headline:
          'This exact file or offer metadata already exists from a prior submission.',
        steps: [
          'Confirm with the official HR department why an identical document fingerprint appeared across multiple uploads.',
          'Recycled offer PDFs with swapped names are a common indicator of template fraud.',
        ],
      };
    case 'PENDING_REVIEW':
      return {
        headline:
          'Company record or domain exists, but an official HR issuance match is still pending.',
        steps: [
          'Ask the recruiting HR representative to confirm the offer inside their OfferTrust HR portal.',
          'Avoid making irreversible financial or employment changes until confirmed.',
        ],
      };
    default:
      return {
        headline:
          'Insufficient trusted company or HR records exist in OfferTrust to corroborate this offer.',
        steps: [
          'Independently verify the company’s official registration (CIN / business registry) and website domain.',
          'Request that the employer register and verify their domain on OfferTrust.',
        ],
      };
  }
}

export function OfferResultsPage({
  offerId,
  currentPath,
  navigate,
}: {
  offerId: number | null;
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [data, setData] = useState<OfferDetailResponse | null>(null);
  const [recentOffers, setRecentOffers] = useState<
    Array<{
      id: number;
      fileName: string;
      companyName: string | null;
      verificationStatus: string;
      createdAt: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  // Manual review form (HR / Company Admin / Platform Admin)
  const [reviewStatus, setReviewStatus] = useState('VERIFIED');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');

  const canReview =
    user?.role === 'HR' ||
    user?.role === 'COMPANY_ADMIN' ||
    user?.role === 'PLATFORM_ADMIN';

  const loadData = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      if (offerId) {
        const res = await apiRequest<OfferDetailResponse>(
          `/api/offers/${offerId}`,
          { token }
        );
        setData(res);
      } else {
        const list = await apiRequest<{
          offers: Array<{
            id: number;
            fileName: string;
            companyName: string | null;
            verificationStatus: string;
            createdAt: string;
          }>;
        }>('/api/offers', { token });
        setRecentOffers(list.offers);
        if (list.offers[0]) {
          const first = await apiRequest<OfferDetailResponse>(
            `/api/offers/${list.offers[0].id}`,
            { token }
          );
          setData(first);
        }
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not load offer report'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [token, offerId]);

  const handleManualReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !token) return;
    setReviewSaving(true);
    setReviewMsg('');
    setError('');
    try {
      await apiRequest(`/api/offers/${data.offer.id}/status`, {
        method: 'PATCH',
        token,
        body: { status: reviewStatus, notes: reviewNotes },
      });
      setReviewMsg('Verification decision saved and logged.');
      setReviewNotes('');
      await loadData();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update offer status'
      );
    } finally {
      setReviewSaving(false);
    }
  };

  const handleDownloadJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `offertrust_report_${data.offer.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="max-w-[780px] mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-navy-900 font-display">
          Sign In to View Offer Verification Reports
        </h1>
        <p className="text-sm text-slate-600">
          Verification reports are private to the submitting candidate and
          authorized company HR reviewers.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const guidance = data
    ? getNextStepGuidance(data.offer.verificationStatus)
    : null;

  return (
    <DashboardShell
      currentPath={currentPath}
      navigate={navigate}
      title="Offer Verification Report"
      subtitle="Cryptographic SHA-256 fingerprinting, AI forensic triage, and trusted employer registry matching."
    >
      {!offerId && recentOffers.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-navy-900">
            Select Verification Report
          </div>
          <select
            value={data?.offer.id || ''}
            onChange={(e) => navigate(`/offers/${e.target.value}`)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {recentOffers.map((o) => (
              <option key={o.id} value={o.id}>
                #{o.id} · {o.fileName} ({o.verificationStatus})
              </option>
            ))}
          </select>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading verification report...
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !data && !error && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <FileSearch className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="text-base font-semibold text-navy-900">
            No offer verification reports yet
          </div>
          <p className="text-sm text-slate-600">
            Upload your first PDF offer letter to generate a full verification
            report.
          </p>
          <button
            type="button"
            onClick={() => navigate('/verify-offer')}
            className="px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-semibold cursor-pointer"
          >
            Verify Offer Letter
          </button>
        </div>
      )}

      {data && guidance && (
        <div className="space-y-6">
          {/* Top Verdict Header */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 font-mono">
                  Report #{data.offer.id} · Uploaded{' '}
                  {formatShortDate(data.offer.createdAt)} · Method:{' '}
                  {data.offer.extractionMethod} ·{' '}
                  {(data.offer.fileSize / 1024).toFixed(1)} KB
                  {data.offer.isSimulated ? ' · Simulated Demo Record' : ''}
                </div>
                <h2 className="text-xl font-bold text-navy-900 font-display mt-1">
                  {data.offer.fileName}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <StatusIndicator status={data.offer.verificationStatus} />
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
                {data.offer.verificationStatus === 'VERIFIED' &&
                  user.role === 'CANDIDATE' && (
                    <button
                      type="button"
                      onClick={() => navigate('/salaries')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>Share Salary Anonymously</span>
                    </button>
                  )}
                {data.offer.verificationStatus === 'SUSPICIOUS' && (
                  <button
                    type="button"
                    onClick={() => navigate('/fraud-reporting')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Report Fraud</span>
                  </button>
                )}
              </div>
            </div>

            {data.verificationResult?.aiSummary && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700">
                <span className="font-semibold text-navy-900">
                  Forensic Summary:{' '}
                </span>
                {data.verificationResult.aiSummary}
              </div>
            )}

            {/* Recommended Next Steps */}
            <div className="p-4 rounded-lg bg-navy-900 text-white space-y-2">
              <div className="text-sm font-semibold">{guidance.headline}</div>
              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                {guidance.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>

            {/* 5-Point Verification Audit Breakdown */}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-500 mb-2">
                5-Point Verification Breakdown
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">1. Corporate Domain</div>
                  <div className="font-semibold text-navy-900 mt-1 flex items-center gap-1">
                    {data.verificationResult?.domainVerified ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                        <span>Verified Match</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Unverified</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">2. Company Registry</div>
                  <div className="font-semibold text-navy-900 mt-1">
                    {data.verificationResult?.companyRecordMatched
                      ? 'Found in Registry'
                      : 'Not Registered'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">3. Official HR Record</div>
                  <div className="font-semibold text-navy-900 mt-1">
                    {data.verificationResult?.officialOfferMatched
                      ? 'Matched Issuance'
                      : 'No Official Match'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">4. SHA-256 Uniqueness</div>
                  <div className="font-semibold text-navy-900 mt-1">
                    {data.verificationResult?.duplicateDetected
                      ? `Duplicate (#${data.verificationResult.duplicateOfOfferId})`
                      : 'Unique Binary'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">5. Signatory Block</div>
                  <div className="font-semibold text-navy-900 mt-1">
                    {data.verificationResult?.signaturePresent
                      ? 'Signatory Detected'
                      : 'Not Confirmed'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Extracted Details */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-navy-900 font-display">
                Extracted Document Information
              </h3>
              <dl className="divide-y divide-slate-100 text-sm">
                {[
                  ['Candidate Name', data.offer.candidateName],
                  ['Company Name', data.offer.companyName],
                  ['Job Designation', data.offer.jobDesignation],
                  ['Annual CTC', formatCurrencyINR(data.offer.annualCtc)],
                  ['Fixed Salary', formatCurrencyINR(data.offer.fixedSalary)],
                  [
                    'Variable Salary',
                    formatCurrencyINR(data.offer.variableSalary),
                  ],
                  ['Joining Date', data.offer.joiningDate],
                  ['Work Location', data.offer.location],
                  ['HR Contact Name', data.offer.hrNameFound],
                  ['HR Email', data.offer.hrEmailFound],
                  ['Email Domain', data.offer.emailDomainFound],
                  ['Contact Phone', data.offer.contactPhoneFound],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="py-2.5 flex items-center justify-between gap-4"
                  >
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-medium text-navy-900 text-right tabular-nums">
                      {value || 'Not detected'}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs text-slate-500 mb-1">
                  SHA-256 Cryptographic Fingerprint
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700 break-all">
                  {data.offer.sha256Hash}
                </div>
              </div>

              {/* Expandable Extracted Raw Text */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="flex items-center justify-between w-full text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  <span>
                    {showRawText
                      ? 'Hide Raw Extracted PDF / OCR Text'
                      : 'Inspect Raw Extracted PDF / OCR Text'}
                  </span>
                  {showRawText ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showRawText && (
                  <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 max-h-48 overflow-y-auto whitespace-pre-wrap">
                    {data.offer.extractedText ||
                      'No raw text buffer recorded.'}
                  </div>
                )}
              </div>
            </div>

            {/* Matched Company & Anomalies */}
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-teal-700" />
                  <h3 className="text-base font-semibold text-navy-900 font-display">
                    Matched Company Information
                  </h3>
                </div>
                {data.verificationResult?.matchedCompanyData ? (
                  <div className="text-sm space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-navy-900">
                        {data.verificationResult.matchedCompanyData.name}
                      </span>
                      <StatusIndicator
                        status={String(
                          data.verificationResult.matchedCompanyData
                            .verificationStatus || 'PENDING'
                        )}
                      />
                    </div>
                    <div className="text-xs text-slate-600 font-mono">
                      Domain:{' '}
                      {data.verificationResult.matchedCompanyData.emailDomain} ·
                      CIN: {data.verificationResult.matchedCompanyData.cinNumber}
                    </div>
                    <div className="text-xs text-slate-600">
                      Address:{' '}
                      {
                        data.verificationResult.matchedCompanyData
                          .registeredAddress
                      }
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">
                    No matching employer found in the OfferTrust verified
                    company registry.
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h3 className="text-base font-semibold text-navy-900 font-display">
                  Detected Suspicious Indicators
                </h3>
                {data.verificationResult?.anomalyIndicators?.length ? (
                  <div className="space-y-3">
                    {data.verificationResult.anomalyIndicators.map((ind, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-navy-900">
                            {ind.title}
                          </span>
                          <StatusIndicator status={ind.severity} />
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {ind.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-teal-700">
                    No anomalous indicators or scam signatures detected.
                  </p>
                )}
              </div>

              {/* Duplicate History */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Copy className="w-4 h-4 text-navy-900" />
                  <h3 className="text-base font-semibold text-navy-900 font-display">
                    Duplicate Detection History
                  </h3>
                </div>
                {data.duplicateHistory.length > 0 ? (
                  <div className="space-y-2 text-xs">
                    {data.duplicateHistory.map((d) => (
                      <div
                        key={d.id}
                        className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-navy-900">
                            Record #{d.id} ·{' '}
                            {d.isOfficialRecord
                              ? 'Official HR Reference'
                              : 'Prior Submission'}
                          </div>
                          <div className="text-slate-600">
                            Submitted {formatShortDate(d.createdAt)}
                          </div>
                        </div>
                        <StatusIndicator status={d.verificationStatus} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    No identical SHA-256 document duplicates found across prior
                    submissions.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Authorized Manual Verification Review */}
          {canReview && (
            <form
              onSubmit={handleManualReview}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-navy-900 font-display">
                Authorized HR / Compliance Review Decision
              </h3>
              {reviewMsg && (
                <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-800">
                  {reviewMsg}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Verification Status
                  </label>
                  <select
                    value={reviewStatus}
                    onChange={(e) => setReviewStatus(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="VERIFIED">VERIFIED</option>
                    <option value="SUSPICIOUS">SUSPICIOUS</option>
                    <option value="DUPLICATE">DUPLICATE</option>
                    <option value="PENDING_REVIEW">PENDING REVIEW</option>
                    <option value="UNVERIFIED">UNVERIFIED</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Audit Reason / Reviewer Notes
                  </label>
                  <input
                    type="text"
                    required
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="e.g., Confirmed offer ID against internal HRIS issuance ledger"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={reviewSaving}
                className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold cursor-pointer"
              >
                {reviewSaving
                  ? 'Saving decision...'
                  : 'Record Verification Decision'}
              </button>
            </form>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
