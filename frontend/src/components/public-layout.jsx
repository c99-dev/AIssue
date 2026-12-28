import { cn } from '../lib/utils';
import Footer from './footer';
import Navbar from './navbar';

// 로그인하지 않아도 볼 수 있는 화면의 공통 틀
export default function PublicLayout({ className, children }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className={cn('flex-1', className)}>{children}</main>
      <Footer />
    </div>
  );
}
