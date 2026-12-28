import { Suspense } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/use-auth';
import { Loading } from '../state-message';
import PageLayout from './page-layout';

// 본문 폭이 같은 화면의 틀. isPrivate면 로그인한 사용자만 볼 수 있다.
export default function ContentLayout({ isPrivate = false }) {
  const { user } = useAuth();
  if (isPrivate && !user) return <Navigate to="/login" replace />;

  return (
    <PageLayout className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <Suspense fallback={<Loading message="화면을 불러오는 중..." />}>
        <Outlet />
      </Suspense>
    </PageLayout>
  );
}
