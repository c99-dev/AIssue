import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';
import PublicLayout from '../components/layout/public-layout';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import authService from '../services/auth-service';

export default function LoginPage() {
  return (
    <PublicLayout className="flex items-center justify-center bg-gradient-to-b from-purple-50 to-white p-4 dark:from-gray-900 dark:to-gray-800">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="text-2xl">로그인</CardTitle>
          <CardDescription>
            GitHub 계정으로 AIssue를 이용하세요.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Button
            asChild
            className="w-full gap-2 bg-[#24292e] text-white hover:bg-[#1b1f23]"
          >
            <a href={authService.LOGIN_URL}>
              <Github className="h-5 w-5" />
              GitHub로 로그인
            </a>
          </Button>
          <p className="text-sm text-muted-foreground">
            공개 정보만 읽으며 저장소에 쓰는 권한은 요청하지 않습니다.
          </p>
          <p className="text-xs text-muted-foreground">
            로그인하면{' '}
            <Link to="/terms-of-service" className="text-link hover:underline">
              서비스 약관
            </Link>
            과{' '}
            <Link to="/privacy-policy" className="text-link hover:underline">
              개인정보 처리방침
            </Link>
            에 동의한 것으로 봅니다.
          </p>
        </CardContent>
      </Card>
    </PublicLayout>
  );
}
