import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';

const POLICIES = [
  { path: '/privacy-policy', label: '개인정보 처리방침' },
  { path: '/terms-of-service', label: '서비스 약관' },
  { path: '/cookie-policy', label: '쿠키 정책' },
];

export default function Footer() {
  return (
    <footer className="border-t px-4 py-8 text-sm text-muted-foreground md:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="font-semibold text-foreground">AIssue</p>
          <p>
            2025년 Mai-Nova 팀 프로젝트로 시작해 c99-dev가 이어서 운영합니다.
          </p>
        </div>
        <nav
          aria-label="하단 메뉴"
          className="flex flex-wrap items-center gap-4"
        >
          {POLICIES.map(({ path, label }) => (
            <Link key={path} to={path} className="hover:text-foreground">
              {label}
            </Link>
          ))}
          <a
            href="https://github.com/c99-dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="c99-dev GitHub"
            className="hover:text-foreground"
          >
            <Github className="h-5 w-5" />
          </a>
        </nav>
      </div>
    </footer>
  );
}
