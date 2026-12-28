import { lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ContentLayout from './components/layout/content-layout';
import { useAuth } from './hooks/use-auth';
import CookiePolicyPage from './pages/cookie-policy-page';
import HomePage from './pages/home-page';
import LoginPage from './pages/login-page';
import OAuthCallback from './pages/oauth-callback-page';
import PrivacyPolicyPage from './pages/privacy-policy-page';
import TermsOfServicePage from './pages/terms-of-service-page';

// 첫 화면에서 쓰지 않는 화면은 필요할 때 받는다.
const AccountPage = lazy(() => import('./pages/account-page'));
const AiUsagePage = lazy(() => import('./pages/ai-usage-page'));
const ExamplePage = lazy(() => import('./pages/example-page'));
const ExamplesPage = lazy(() => import('./pages/examples-page'));
const IssuePage = lazy(() => import('./pages/issue-page'));
const IssuesPage = lazy(() => import('./pages/issues-page'));
const RepositoryPage = lazy(() => import('./pages/repository-page'));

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
    user ? <Navigate to="/issues" replace /> : page;

  return (
    <Routes>
      <Route path="/" element={publicOnly(<HomePage />)} />
      <Route path="/login" element={publicOnly(<LoginPage />)} />
      <Route path="/oauth/callback" element={<OAuthCallback />} />
      <Route path="/terms-of-service" element={<TermsOfServicePage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="/cookie-policy" element={<CookiePolicyPage />} />
      <Route element={<ContentLayout />}>
        <Route path="/examples" element={<ExamplesPage />} />
        <Route path="/examples/:issueId" element={<ExamplePage />} />
      </Route>
      <Route element={<ContentLayout isPrivate />}>
        <Route path="/issues" element={<IssuesPage />} />
        {/* 저장소와 이슈는 GitHub과 같은 이름으로 찾는다. */}
        <Route path="/repositories/:owner/:name" element={<RepositoryPage />} />
        <Route
          path="/repositories/:owner/:name/issues/:issueNumber"
          element={<IssuePage />}
        />
        <Route path="/account" element={<AccountPage />} />
        {user?.isOwner && <Route path="/ai-usage" element={<AiUsagePage />} />}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
