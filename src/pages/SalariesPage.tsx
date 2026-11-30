import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Lock, Plus, Search, Wallet } from 'lucide-react';
import { DashboardShell } from '../components/Layout';
import { StatusIndicator } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatCurrencyINR } from '../lib/api';

interface SalaryRow {
  id: number;
  companyName: string;
  jobDesignation: string;
  annualCtc: number;
  fixedSalary: number;
  variableSalary: number;
  experienceLevel: string;
  location: string;
  verificationStatus: string;
  isSimulated: boolean;
  createdAt: string;
}

interface BenchmarkItem {
  name: string;
  averageCtc: number;
  medianCtc: number;
  count: number;
}

interface MySalaryItem extends SalaryRow {
  consentGiven: boolean;
  isPublic: boolean;
}

export function SalariesPage({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user, token } = useAuth();
  const [salaries, setSalaries] = useState<SalaryRow[]>([]);
  const [companyBenchmarks, setCompanyBenchmarks] = useState<BenchmarkItem[]>(
    []
  );
  const [roleBenchmarks, setRoleBenchmarks] = useState<BenchmarkItem[]>([]);
  const [mySalaries, setMySalaries] = useState<MySalaryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [companyFilter, setCompanyFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [chartMode, setChartMode] = useState<'company' | 'role'>('company');

  // Share Salary Form
  const [showShareForm, setShowShareForm] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [jobDesignation, setJobDesignation] = useState('');
  const [annualCtc, setAnnualCtc] = useState('');
  const [fixedSalary, setFixedSalary] = useState('');
  const [variableSalary, setVariableSalary] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<
    'Entry' | 'Mid' | 'Senior' | 'Lead'
  >('Mid');
  const [location, setLocation] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadSalaries = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (companyFilter.trim()) params.set('company', companyFilter.trim());
      if (roleFilter.trim()) params.set('role', roleFilter.trim());
      if (levelFilter !== 'ALL') params.set('level', levelFilter);

      const res = await apiRequest<{
        salaries: SalaryRow[];
        companyBenchmarks: BenchmarkItem[];
        roleBenchmarks: BenchmarkItem[];
      }>(`/api/salaries?${params.toString()}`);

      setSalaries(res.salaries);
      setCompanyBenchmarks(res.companyBenchmarks);
      setRoleBenchmarks(res.roleBenchmarks);

      if (token) {
        const mine = await apiRequest<{ salaries: MySalaryItem[] }>(
          '/api/salaries/mine',
          { token }
        );
        setMySalaries(mine.salaries);
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSalaries();
  }, [levelFilter, token]);

  const handleShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSuccess('');

    if (!consentChecked) {
      setError(
        'Explicit consent is mandatory before publishing anonymized compensation data.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/salaries', {
        method: 'POST',
        token,
        body: {
          companyName,
          jobDesignation,
          annualCtc: Number(annualCtc),
          fixedSalary: Number(fixedSalary),
          variableSalary: Number(variableSalary || 0),
          experienceLevel,
          location,
          consentGiven: true,
        },
      });
      setSuccess(
        'Your anonymized salary disclosure has been added with explicit consent.'
      );
      setShowShareForm(false);
      setCompanyName('');
      setJobDesignation('');
      setAnnualCtc('');
      setFixedSalary('');
      setVariableSalary('');
      setLocation('');
      setConsentChecked(false);
      await loadSalaries();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit salary disclosure'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleConsent = async (id: number, granted: boolean) => {
    if (!token) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/salaries/${id}/consent`, {
        method: 'PATCH',
        token,
        body: { granted },
      });
      setSuccess(
        granted
          ? 'Consent re-authorized. Record is visible in anonymous benchmarks.'
          : 'Consent withdrawn. Record has been immediately removed from public benchmarks.'
      );
      await loadSalaries();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to update consent status'
      );
    }
  };

  const chartData =
    chartMode === 'company' ? companyBenchmarks : roleBenchmarks;

  const content = (
    <div className="space-y-6">
      {/* Privacy & Consent Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Lock className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-navy-900">
              Consent-Based Anonymous Salary Transparency
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              Only candidates who explicitly opt in appear in public statistics.
              No candidate names, emails, or offer PDFs are ever exposed, and
              consent can be withdrawn anytime.
            </div>
          </div>
        </div>
        {user?.role === 'CANDIDATE' && (
          <button
            type="button"
            onClick={() => setShowShareForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Share Verified Salary</span>
          </button>
        )}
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

      {/* Candidate Share Form */}
      {showShareForm && user?.role === 'CANDIDATE' && (
        <form
          onSubmit={handleShareSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-navy-900 font-display">
            Share Anonymous Compensation Breakdown
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Name
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Job Designation
              </label>
              <input
                type="text"
                required
                value={jobDesignation}
                onChange={(e) => setJobDesignation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Work Location
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Annual CTC (INR)
              </label>
              <input
                type="number"
                required
                min={100000}
                value={annualCtc}
                onChange={(e) => setAnnualCtc(e.target.value)}
                placeholder="2400000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fixed Salary (INR)
              </label>
              <input
                type="number"
                required
                min={50000}
                value={fixedSalary}
                onChange={(e) => setFixedSalary(e.target.value)}
                placeholder="2000000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Variable Salary (INR)
              </label>
              <input
                type="number"
                min={0}
                value={variableSalary}
                onChange={(e) => setVariableSalary(e.target.value)}
                placeholder="400000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) =>
                  setExperienceLevel(
                    e.target.value as 'Entry' | 'Mid' | 'Senior' | 'Lead'
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Entry">Entry</option>
                <option value="Mid">Mid</option>
                <option value="Senior">Senior</option>
                <option value="Lead">Lead</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              I explicitly consent to share this anonymized compensation
              breakdown (company, role, experience level, location, CTC/fixed/variable)
              in OfferTrust’s public salary benchmarks. I understand I can
              withdraw consent at any time.
            </span>
          </label>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Anonymously'}
            </button>
            <button
              type="button"
              onClick={() => setShowShareForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Interactive Recharts Benchmark Comparison */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-navy-900 font-display">
              Average & Median CTC Benchmarks
            </h2>
            <p className="text-xs text-slate-500">
              Aggregated strictly from active candidate-consented records.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setChartMode('company')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                chartMode === 'company'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              By Company
            </button>
            <button
              type="button"
              onClick={() => setChartMode('role')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                chartMode === 'role'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              By Job Role
            </button>
          </div>
        </div>

        <div className="h-72 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={55}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(val) =>
                    `${(Number(val) / 100000).toFixed(0)}L`
                  }
                />
                <Tooltip
                  formatter={(value: unknown) => formatCurrencyINR(Number(value))}
                />
                <Legend />
                <Bar
                  dataKey="averageCtc"
                  name="Average CTC"
                  fill="#0B192C"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="medianCtc"
                  name="Median CTC"
                  fill="#0D9488"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              No salary records match the current filters.
            </div>
          )}
        </div>
      </div>

      {/* Filters + Anonymous Salary Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 flex-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter company..."
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <input
              type="text"
              placeholder="Filter job role..."
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={loadSalaries}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-navy-900 text-white cursor-pointer"
            >
              Apply
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {['ALL', 'Entry', 'Mid', 'Senior', 'Lead'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  levelFilter === lvl
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">Level · Location</th>
                <th className="py-3 px-4 text-right">Annual CTC</th>
                <th className="py-3 px-4 text-right">Fixed / Variable</th>
                <th className="py-3 px-4">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Loading salary records...
                  </td>
                </tr>
              ) : salaries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No salary benchmarks found.
                  </td>
                </tr>
              ) : (
                salaries.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-navy-900">
                      {row.companyName}
                      {row.isSimulated && (
                        <div className="text-[11px] font-normal text-slate-400">
                          Simulated Demo Record
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {row.jobDesignation}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {row.experienceLevel} · {row.location}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-navy-900">
                      {formatCurrencyINR(row.annualCtc)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                      {formatCurrencyINR(row.fixedSalary)} /{' '}
                      {formatCurrencyINR(row.variableSalary)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={row.verificationStatus} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate's Own Consent Controls */}
      {user && mySalaries.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-navy-900 font-display">
            Your Shared Salary Disclosures & Consent Controls
          </h3>
          <div className="divide-y divide-slate-100">
            {mySalaries.map((mine) => (
              <div
                key={mine.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-navy-900">
                    {mine.jobDesignation} at {mine.companyName} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatCurrencyINR(mine.annualCtc)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Consent Status:{' '}
                    {mine.consentGiven && mine.isPublic
                      ? 'Active (Visible Anonymously)'
                      : 'Withdrawn (Hidden from Public)'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleToggleConsent(mine.id, !mine.consentGiven)
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    mine.consentGiven
                      ? 'border border-red-300 text-red-700 hover:bg-red-50'
                      : 'bg-teal-600 text-white hover:bg-teal-700'
                  }`}
                >
                  {mine.consentGiven ? 'Withdraw Consent' : 'Restore Consent'}
                </button>
              </div>
            ))}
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
        title="Salary Transparency"
        subtitle="Consent-based verified compensation benchmarks across companies and roles."
      >
        {content}
      </DashboardShell>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900 font-display flex items-center gap-2.5">
            <Wallet className="w-7 h-7 text-teal-700" />
            <span>Salary Transparency Dashboard</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Compare anonymous compensation benchmarks shared voluntarily with
            explicit candidate consent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sign In to Share Salary
        </button>
      </div>
      {content}
    </div>
  );
}
