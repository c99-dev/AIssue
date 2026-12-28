import { Suspense } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/use-auth';
import Navbar from './navbar';
import { NotificationProvider } from '../../contexts/notification-provider';
import Sidebar from './sidebar';
import { Loading } from '../state-message';

// 로그인한 사용자만 볼 수 있는 화면의 공통 틀
export default function AppLayout() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  return (
    <NotificationProvider>
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="min-w-0 flex-1 p-4 md:p-6">
          <div className="mx-auto max-w-7xl">
            <Suspense fallback={<Loading message="화면을 불러오는 중..." />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </NotificationProvider>
  );
}
