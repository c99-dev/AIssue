import { useState } from 'react';
import { Github, LogOut } from 'lucide-react';
import Avatar from '../components/avatar';
import LogoutDialog from '../components/layout/logout-dialog';
import PageHeader from '../components/page-header';
import { ErrorMessage, Loading } from '../components/state-message';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import UsageStats from '../components/usage/usage-stats';
import { useFetch } from '../hooks/use-fetch';
import accountService from '../services/account-service';
import { formatDate } from '../lib/format';

export default function ProfilePage() {
  const {
    data: account,
    error,
    loading,
    reload,
  } = useFetch(accountService.getAccount);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);

  if (loading) return <Loading message="계정 정보를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="내 프로필"
        description="계정 정보와 사용량을 확인하세요."
      />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center">
          <Avatar user={account} className="h-16 w-16" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-lg font-medium">@{account.username}</p>
            <p className="text-sm text-muted-foreground">
              {account.email && `${account.email} · `}
              {formatDate(account.createdAt)} 가입
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-1" asChild>
              <a
                href={`https://github.com/${account.username}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github className="h-4 w-4" />
                GitHub
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => setIsLogoutOpen(true)}
            >
              <LogOut className="h-4 w-4" />
              로그아웃
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>사용량</CardTitle>
          <CardDescription>
            {account.isOwner
              ? '운영자 계정은 횟수 제한이 없습니다.'
              : '계정마다 쓸 수 있는 횟수이며 다시 채워지지 않습니다.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UsageStats usage={account.usage} />
        </CardContent>
      </Card>

      <LogoutDialog
        open={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
      />
    </div>
  );
}
