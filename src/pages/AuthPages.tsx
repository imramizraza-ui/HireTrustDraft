import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { getDashboardPathForRole } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

interface DemoAccount {
  role: string;
  email: string;
  name: string;
  label: string;
}

export function LoginPage({ navigate }: { navigate: (path: string) => void }) {
  const { login, demoLogin, loginWithGoogle, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [demoPassword, setDemoPassword] = useState('OfferTrust@2026');

  useEffect(() => {
    apiRequest<{ accounts: DemoAccount[]; demoPassword: string }>(
      '/api/auth/demo-accounts'
    )
      .then((res) => {
        setDemoAccounts(res.accounts);
        setDemoPassword(res.demoPassword);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const loggedUser = await login(email, password);
      navigate(getDashboardPathForRole(loggedUser.role));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  const handleDemo = async (demoEmail: string) => {
    setError('');
    try {
      const loggedUser = await demoLogin(demoEmail);
      navigate(getDashboardPathForRole(loggedUser.role));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed');
    }
  };

  const handleGoogle = async () => {
    setError('');
    try {
      const loggedUser = await loginWithGoogle();
      navigate(getDashboardPathForRole(loggedUser.role));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Google Sign-In could not complete'
      );
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Login Form */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-navy-900 font-display">
              Sign In to OfferTrust
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Access your verification dashboard, company records, and fraud
              reporting controls.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink mx-3 text-xs text-slate-400">or</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-teal-700" />
            <span>Continue with Google Sign-In</span>
          </button>

          <div className="text-sm text-slate-600 text-center pt-2">
            Need an account?{' '}
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Register here
            </button>
          </div>
        </div>

        {/* Simulated Demo Accounts */}
        <div className="lg:col-span-6 bg-navy-900 text-white rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-bold font-display">
                Simulated Demo Role Access
              </h2>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Evaluate Candidate, HR Professional, Company Admin, and Platform
                Admin portals instantly. All pre-seeded records are clearly
                labeled as simulated demonstration data.
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-300 bg-navy-800 rounded-lg p-3 font-mono">
            Demo password for all simulated accounts: {demoPassword}
          </div>

          <div className="space-y-3">
            {demoAccounts.map((acc) => (
              <div
                key={acc.email}
                className="bg-navy-800 border border-navy-700 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {acc.name} · {acc.label}
                  </div>
                  <div className="text-xs text-slate-400 font-mono truncate mt-0.5">
                    {acc.email}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemo(acc.email)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage({
  navigate,
}: {
  navigate: (path: string) => void;
}) {
  const { register, loading } = useAuth();
  const [role, setRole] = useState<'CANDIDATE' | 'HR' | 'COMPANY_ADMIN'>(
    'CANDIDATE'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [designation, setDesignation] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [companies, setCompanies] = useState<Array<{ id: number; name: string }>>(
    []
  );
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ companies: Array<{ id: number; name: string }> }>(
      '/api/companies'
    )
      .then((res) => setCompanies(res.companies))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    try {
      const created = await register({
        name,
        email,
        password,
        role,
        companyId: role === 'HR' && companyId ? Number(companyId) : undefined,
        designation: role === 'HR' ? designation : undefined,
        employeeId: role === 'HR' ? employeeId : undefined,
      });
      navigate(getDashboardPathForRole(created.role));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  return (
    <div className="max-w-[580px] mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 font-display">
            Create an OfferTrust Account
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Choose your portal role to verify offers, manage corporate records,
            or share verified compensation data.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
          {(
            [
              ['CANDIDATE', 'Candidate'],
              ['HR', 'HR Pro'],
              ['COMPANY_ADMIN', 'Company Admin'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRole(val)}
              className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                role === val
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {role === 'HR' ? 'Corporate Email Address' : 'Email Address'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password (minimum 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {role === 'HR' && (
            <div className="space-y-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Associate with Registered Company
                </label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="">Select a registered company...</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    HR Designation
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Talent Partner"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                    placeholder="EMP-204"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="text-sm text-slate-600 text-center">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}
