import { useCallback, useEffect, useState } from 'react';
import { Footer, TopNavbar } from './components/Layout';
import { OfferTrustChat } from './components/OfferTrustChat';
import { AuthProvider } from './context/AuthContext';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CompaniesPage } from './pages/CompaniesPage';
import { FraudReportingPage } from './pages/FraudReportingPage';
import { LandingPage } from './pages/LandingPage';
import { ContactPage, PrivacyPage, TermsPage } from './pages/LegalPages';
import { OfferResultsPage } from './pages/OfferResultsPage';
import {
  CandidateDashboardPage,
  CompanyDashboardPage,
  HrDashboardPage,
} from './pages/RoleDashboards';
import { SalariesPage } from './pages/SalariesPage';
import {
  NotificationsPage,
  UserProfilePage,
  VerificationHistoryPage,
} from './pages/UserWorkspacePages';
import { VerifyOfferPage } from './pages/VerifyOfferPage';

function OfferTrustRouter() {
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname || '/'
  );

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const renderPage = () => {
    if (currentPath === '/' || currentPath === '') {
      return <LandingPage navigate={navigate} />;
    }
    if (currentPath === '/about') {
      return <AboutPage navigate={navigate} />;
    }
    if (currentPath === '/login') {
      return <LoginPage navigate={navigate} />;
    }
    if (currentPath === '/register') {
      return <RegisterPage navigate={navigate} />;
    }
    if (currentPath === '/dashboard/candidate') {
      return (
        <CandidateDashboardPage currentPath={currentPath} navigate={navigate} />
      );
    }
    if (currentPath === '/dashboard/hr') {
      return <HrDashboardPage currentPath={currentPath} navigate={navigate} />;
    }
    if (currentPath === '/dashboard/company') {
      return (
        <CompanyDashboardPage currentPath={currentPath} navigate={navigate} />
      );
    }
    if (currentPath === '/dashboard/admin') {
      return (
        <AdminDashboardPage currentPath={currentPath} navigate={navigate} />
      );
    }
    if (currentPath === '/verify-offer') {
      return <VerifyOfferPage currentPath={currentPath} navigate={navigate} />;
    }
    if (currentPath === '/results') {
      return (
        <OfferResultsPage
          offerId={null}
          currentPath={currentPath}
          navigate={navigate}
        />
      );
    }
    if (currentPath.startsWith('/offers/')) {
      const id = Number(currentPath.replace('/offers/', ''));
      return (
        <OfferResultsPage
          offerId={Number.isInteger(id) && id > 0 ? id : null}
          currentPath={currentPath}
          navigate={navigate}
        />
      );
    }
    if (currentPath === '/companies') {
      return <CompaniesPage currentPath={currentPath} navigate={navigate} />;
    }
    if (currentPath === '/salaries') {
      return <SalariesPage currentPath={currentPath} navigate={navigate} />;
    }
    if (currentPath === '/fraud-reporting') {
      return (
        <FraudReportingPage currentPath={currentPath} navigate={navigate} />
      );
    }
    if (currentPath === '/history') {
      return (
        <VerificationHistoryPage currentPath={currentPath} navigate={navigate} />
      );
    }
    if (currentPath === '/profile') {
      return <UserProfilePage currentPath={currentPath} navigate={navigate} />;
    }
    if (currentPath === '/notifications') {
      return (
        <NotificationsPage currentPath={currentPath} navigate={navigate} />
      );
    }
    if (currentPath === '/contact') {
      return <ContactPage />;
    }
    if (currentPath === '/privacy') {
      return <PrivacyPage />;
    }
    if (currentPath === '/terms') {
      return <TermsPage />;
    }

    return <LandingPage navigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNavbar currentPath={currentPath} navigate={navigate} />
      <div className="flex-1">{renderPage()}</div>
      <Footer navigate={navigate} />
      <OfferTrustChat currentPath={currentPath} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <OfferTrustRouter />
    </AuthProvider>
  );
}
