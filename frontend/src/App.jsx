import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/layout/app-layout';
import PublicLayout from './components/layout/public-layout';
import { Loading } from './components/state-message';
import { useAuth } from './hooks/use-auth';
import CookiePolicyPage from './pages/cookie-policy-page';
import HomePage from './pages/home-page';
import LoginPage from './pages/login-page';
import OAuthCallback from './pages/oauth-callback-page';
import PrivacyPolicyPage from './pages/privacy-policy-page';
import TermsOfServicePage from './pages/terms-of-service-page';

// 첫 화면에서 쓰지 않는 화면은 필요할 때 받는다.
const AiUsagePage = lazy(() => import('./pages/ai-usage-page'));
const DashboardPage = lazy(() => import('./pages/dashboard-page'));
const ExamplePage = lazy(() => import('./pages/example-page'));
const ExamplesPage = lazy(() => import('./pages/examples-page'));
const IssuePage = lazy(() => import('./pages/issue-page'));
const IssuesPage = lazy(() => import('./pages/issues-page'));
const ProfilePage = lazy(() => import('./pages/profile-page'));
const RepositoriesPage = lazy(() => import('./pages/repositories-page'));
const RepositoryPage = lazy(() => import('./pages/repository-page'));
const SettingsPage = lazy(() => import('./pages/settings-page'));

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
      <Route
        element={
          <PublicLayout className="mx-auto w-full max-w-4xl px-4 py-10">
            <Suspense fallback={<Loading message="화면을 불러오는 중..." />}>
              <Outlet />
            </Suspense>
          </PublicLayout>
        }
      >
        <Route path="/examples" element={<ExamplesPage />} />
        <Route path="/examples/:issueId" element={<ExamplePage />} />
      </Route>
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
        {user?.isOwner && <Route path="/ai-usage" element={<AiUsagePage />} />}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
