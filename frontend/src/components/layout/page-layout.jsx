import { cn } from '../../lib/cn';
import Footer from './footer';
import Navbar from './navbar';

// 모든 화면의 공통 틀
export default function PageLayout({ className, children }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className={cn('flex-1', className)}>{children}</main>
      <Footer />
    </div>
  );
}
