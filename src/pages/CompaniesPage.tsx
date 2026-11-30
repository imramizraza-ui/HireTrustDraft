import React, { useEffect, useState } from 'react';
import {
  Building2,
  ExternalLink,
  FileCheck2,
  FileText,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { DashboardShell } from '../components/Layout';
import { StatusIndicator } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

interface CompanyItem {
  id: number;
  name: string;
  website: string;
  emailDomain: string;
  cinNumber: string;
  registeredAddress: string;
  authorizedHrContact: string;
  industry: string | null;
  verificationStatus: string;
  reviewNotes: string | null;
  isSimulated: boolean;
  documents: Array<{
    id: number;
    documentType: string;
    fileName: string;
    status: string;
  }>;
}

export function CompaniesPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<CompanyItem | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showForm, setShowForm] = useState(false);

  // New company registration state
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [emailDomain, setEmailDomain] = useState('');
  const [cinNumber, setCinNumber] = useState('');
  const [registeredAddress, setRegisteredAddress] = useState('');
  const [authorizedHrContact, setAuthorizedHrContact] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadCompanies = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (query.trim()) params.set('q', query.trim());
      const res = await apiRequest<{ companies: CompanyItem[] }>(
        `/api/companies?${params.toString()}`
      );
      setCompanies(res.companies);
    } catch {
      // Handle quietly
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadCompanies();
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('website', website);
      formData.append('emailDomain', emailDomain);
      formData.append('cinNumber', cinNumber);
      formData.append('registeredAddress', registeredAddress);
      formData.append('authorizedHrContact', authorizedHrContact);
      formData.append('industry', industry);
      formData.append('documentType', 'Corporate Registration Certificate');
      if (docFile) {
        formData.append('document', docFile);
      }

      await apiRequest('/api/companies', {
        method: 'POST',
        token,
        body: formData,
        isFormData: true,
      });

      setSuccess('Company verification request submitted for platform review.');
      setShowForm(false);
      setName('');
      setWebsite('');
      setEmailDomain('');
      setCinNumber('');
      setRegisteredAddress('');
      setAuthorizedHrContact('');
      setDocFile(null);
      await loadCompanies();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit company'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canRegisterCompany =
    user?.role === 'COMPANY_ADMIN' || user?.role === 'PLATFORM_ADMIN';

  const body = (
    <div className="space-y-6">
      {/* Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company name, email domain, CIN, or industry..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {['ALL', 'VERIFIED', 'PENDING', 'SUSPENDED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {canRegisterCompany && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Company</span>
            </button>
          )}
        </div>
      </div>

      {success && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-800">
          {success}
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Company Submission Form */}
      {showForm && canRegisterCompany && (
        <form
          onSubmit={handleRegisterCompany}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-navy-900 font-display">
            Submit Company for Registry Verification
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Company Name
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
                Official Website
              </label>
              <input
                type="url"
                required
                placeholder="https://company.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Corporate Email Domain
              </label>
              <input
                type="text"
                required
                placeholder="company.com"
                value={emailDomain}
                onChange={(e) => setEmailDomain(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                CIN / Business Registration Number
              </label>
              <input
                type="text"
                required
                value={cinNumber}
                onChange={(e) => setCinNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Authorized HR Contact Email
              </label>
              <input
                type="email"
                required
                value={authorizedHrContact}
                onChange={(e) => setAuthorizedHrContact(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Industry
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Office Address
              </label>
              <input
                type="text"
                required
                value={registeredAddress}
                onChange={(e) => setRegisteredAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supporting Incorporation Document (PDF)
              </label>
              <label className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{docFile ? docFile.name : 'Attach Supporting PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit for Verification'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Company Grid */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading company registry...
        </div>
      ) : companies.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No companies matched your filter criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {companies.map((c) => (
            <div
              key={c.id}
              className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-6 space-y-3 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">
                    {c.industry || 'Enterprise'}
                    {c.isSimulated ? ' · Simulated Demo Entity' : ''}
                  </div>
                  <h3 className="text-lg font-bold text-navy-900 font-display truncate mt-0.5">
                    {c.name}
                  </h3>
                </div>
                <StatusIndicator status={c.verificationStatus} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                <div>
                  <span className="text-slate-400">Domain: </span>
                  <span className="font-mono text-navy-900">
                    {c.emailDomain}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">CIN: </span>
                  <span className="font-mono text-navy-900">{c.cinNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400">HR Contact: </span>
                  <span className="font-mono">{c.authorizedHrContact}</span>
                </div>
                <div>
                  <span className="text-slate-400">Website: </span>
                  <span className="inline-flex items-center gap-1 text-teal-700">
                    {c.website.replace(/^https?:\/\//, '')}
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500 truncate">
                  {c.registeredAddress}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCompany(c)}
                  className="font-semibold text-teal-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect Dossier
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Company Detail Modal */}
      {selectedCompany && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs text-slate-500">
                  {selectedCompany.industry || 'Enterprise'}
                  {selectedCompany.isSimulated
                    ? ' · Simulated Demo Entity'
                    : ''}
                </div>
                <h2 className="text-xl font-bold text-navy-900 font-display mt-0.5">
                  {selectedCompany.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close company dossier"
                onClick={() => setSelectedCompany(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Verification Standing
              </span>
              <StatusIndicator status={selectedCompany.verificationStatus} />
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              {[
                ['Official Email Domain', selectedCompany.emailDomain],
                ['Authorized HR Email', selectedCompany.authorizedHrContact],
                ['CIN / Registration No.', selectedCompany.cinNumber],
                ['Official Website', selectedCompany.website],
                ['Registered Address', selectedCompany.registeredAddress],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="text-xs font-mono text-navy-900 sm:text-right">
                    {v}
                  </dd>
                </div>
              ))}
            </dl>

            {selectedCompany.reviewNotes && (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="font-semibold text-navy-900">
                  Compliance Note:{' '}
                </span>
                {selectedCompany.reviewNotes}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Submitted Verification Documents (
                {selectedCompany.documents.length})
              </div>
              {selectedCompany.documents.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No supporting documents listed publicly.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedCompany.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                        <div className="truncate">
                          <div className="font-semibold text-navy-900 truncate">
                            {doc.documentType}
                          </div>
                          <div className="font-mono text-slate-500 truncate">
                            {doc.fileName}
                          </div>
                        </div>
                      </div>
                      <StatusIndicator status={doc.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCompany(null);
                  navigate('/verify-offer');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-teal-400" />
                <span>Verify an Offer from This Company</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <DashboardShell
        currentPath={currentPath}
        navigate={navigate}
        title="Company Verification Registry"
        subtitle="Verified employer domains, CIN registrations, and corporate HR authorizations."
      >
        {body}
      </DashboardShell>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 font-display flex items-center gap-2.5">
            <Building2 className="w-7 h-7 text-teal-700" />
            <span>Company Verification Registry</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verify official employer email domains and registration numbers
            before trusting recruitment communications.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/register')}
          className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Register as Company Admin
        </button>
      </div>
      {body}
    </div>
  );
}
