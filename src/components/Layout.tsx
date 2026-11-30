import React, { useState } from 'react';
import {
  Bell,
  Building2,
  FileCheck2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function getDashboardPathForRole(role?: string): string {
  switch (role) {
    case 'HR':
      return '/dashboard/hr';
    case 'COMPANY_ADMIN':
      return '/dashboard/company';
    case 'PLATFORM_ADMIN':
      return '/dashboard/admin';
    default:
      return '/dashboard/candidate';
  }
}

export function TopNavbar({
  currentPath,
  navigate,
}: {
  currentPath: string;
  navigate: (path: string) => void;
}) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Verify Offer', path: '/verify-offer' },
    { label: 'Companies', path: '/companies' },
    { label: 'Salaries', path: '/salaries' },
    { label: 'Fraud Watch', path: '/fraud-reporting' },
    { label: 'About', path: '/about' },
  ];

  const primaryActionPath = user
    ? getDashboardPathForRole(user.role)
    : '/login';
  const primaryActionLabel = user ? 'Dashboard' : 'Get Started';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark only */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-xl font-bold tracking-tight text-navy-900 font-display whitespace-nowrap shrink-0 cursor-pointer"
        >
          OfferTrust
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navLinks.map((link) => {
            const active = currentPath === link.path;
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => navigate(link.path)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-navy-900 border-teal-600 font-semibold'
                    : 'border-transparent hover:text-navy-900 hover:border-slate-300'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate(primaryActionPath)}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryActionLabel}
          </button>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navLinks.map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate(link.path);
              }}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              {link.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate(primaryActionPath);
            }}
            className="block w-full text-center mt-2 px-4 py-2.5 text-sm font-semibold text-white bg-navy-900 rounded-lg"
          >
            {primaryActionLabel}
          </button>
        </div>
      )}
    </header>
  );
}

export function Footer({ navigate }: { navigate: (path: string) => void }) {
  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-navy-800">
          <div className="md:col-span-2 space-y-3">
            <div className="text-lg font-bold text-white font-display">
              OfferTrust
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Centralized recruitment verification connecting candidates, verified
              HR teams, and registered employers to prevent offer letter fraud and
              promote consent-based compensation transparency.
            </p>
            <p className="text-xs text-slate-500">
              Demo records seeded for PromptWars 2026 evaluation are clearly
              marked as simulated and never presented as genuine corporate
              endorsements.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-white">Platform</div>
            <div className="flex flex-col gap-2 text-slate-400">
              <button
                type="button"
                onClick={() => navigate('/verify-offer')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Verify Offer Letter
              </button>
              <button
                type="button"
                onClick={() => navigate('/companies')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Company Registry
              </button>
              <button
                type="button"
                onClick={() => navigate('/salaries')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Salary Transparency
              </button>
              <button
                type="button"
                onClick={() => navigate('/fraud-reporting')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Fraud Reporting
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-white">Governance</div>
            <div className="flex flex-col gap-2 text-slate-400">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Contact Us
              </button>
              <button
                type="button"
                onClick={() => navigate('/privacy')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => navigate('/terms')}
                className="text-left hover:text-white transition-colors cursor-pointer"
              >
                Terms & Conditions
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            OfferTrust Verification Portal · PromptWars 2026 · trust@offertrust.org
          </div>
          <div>
            © 2026 OfferTrust. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}

export function DashboardShell({
  currentPath,
  navigate,
  title,
  subtitle,
  children,
}: {
  currentPath: string;
  navigate: (path: string) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();

  const dashPath = getDashboardPathForRole(user?.role);

  const items = [
    { label: 'Overview', path: dashPath, icon: LayoutDashboard },
    { label: 'Verify Offer Letter', path: '/verify-offer', icon: FileCheck2 },
    { label: 'Verification History', path: '/history', icon: History },
    { label: 'Company Registry', path: '/companies', icon: Building2 },
    { label: 'Salary Transparency', path: '/salaries', icon: Wallet },
    { label: 'Fraud & Appeals', path: '/fraud-reporting', icon: ShieldAlert },
    { label: 'Notifications', path: '/notifications', icon: Bell },
    { label: 'User Profile', path: '/profile', icon: User },
  ];

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-navy-900 text-slate-200 shrink-0 border-b lg:border-b-0 lg:border-r border-navy-800">
        <div className="p-5 border-b border-navy-800">
          <div className="text-sm font-semibold text-white truncate">
            {user?.name || 'Guest Session'}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 truncate">
            {user?.role.replace('_', ' ')} {user?.isDemo ? '· Simulated' : ''}
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {items.map((item) => {
            const Icon = item.icon;
            const active = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-navy-800 hover:text-white whitespace-nowrap shrink-0 lg:mt-4 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          )}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="max-w-[1140px] mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h1 className="text-2xl font-bold text-navy-900 tracking-tight font-display">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
              )}
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
