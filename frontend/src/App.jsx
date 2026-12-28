import { lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/app-layout';
import { useAuth } from './hooks/use-auth';
import CookiePolicyPage from './pages/CookiePolicyPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import OAuthCallback from './pages/OAuthCallback';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import TermsOfServicePage from './pages/TermsOfServicePage';

// 로그인한 뒤에 쓰는 화면은 필요할 때 받는다.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const IssuePage = lazy(() => import('./pages/IssuePage'));
const IssuesPage = lazy(() => import('./pages/IssuesPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const RepositoriesPage = lazy(() => import('./pages/RepositoriesPage'));
const RepositoryPage = lazy(() => import('./pages/RepositoryPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

export default function App() {
  const { user } = useAuth();
  const { pathname, hash } = useLocation();

  // 페이지를 옮기면 맨 위나 주소의 #항목으로 이동한다.
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  const publicOnly = (page) =>
    user ? <Navigate to="/dashboard" replace /> : page;

  return (
    <Routes>
      <Route path="/" element={publicOnly(<HomePage />)} />
      <Route path="/login" element={publicOnly(<LoginPage />)} />
      <Route path="/oauth/callback" element={<OAuthCallback />} />
      <Route path="/terms-of-service" element={<TermsOfServicePage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="/cookie-policy" element={<CookiePolicyPage />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/repositories" element={<RepositoriesPage />} />
        <Route path="/repository/:repoId" element={<RepositoryPage />} />
        <Route
          path="/repository/:repoId/issue/:issueNumber"
          element={<IssuePage />}
        />
        <Route path="/issues" element={<IssuesPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
