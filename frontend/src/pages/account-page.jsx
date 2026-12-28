import { useState } from 'react';
import { Github, LogOut } from 'lucide-react';
import Avatar from '../components/avatar';
import ConfirmDialog from '../components/confirm-dialog';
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
import { useAuth } from '../hooks/use-auth';
import { useFetch } from '../hooks/use-fetch';
import { formatDate } from '../lib/format';
import accountService from '../services/account-service';
import authService from '../services/auth-service';

export default function AccountPage() {
  const { clearSession } = useAuth();
  const {
    data: account,
    error,
    loading,
    reload,
  } = useFetch(accountService.getAccount);
  const [dialog, setDialog] = useState(null);

  if (loading) return <Loading message="계정 정보를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const dialogs = {
    unlink: {
      title: 'GitHub 연동 해제',
      description:
        'GitHub에서 이 서비스의 접근 권한을 취소하고 로그아웃합니다.\n다시 로그인하면 연동됩니다.',
      confirmLabel: '연동 해제',
      onConfirm: async () => {
        await authService.unlink();
        clearSession();
      },
    },
    delete: {
      title: '계정 삭제',
      description:
        '열어 본 이슈와 대화를 모두 지웁니다. 사용한 횟수는 초기화되지 않습니다.\n이 작업은 되돌릴 수 없습니다.',
      confirmLabel: '계정 삭제',
      onConfirm: async () => {
        await accountService.deleteAccount();
        clearSession();
      },
    },
  };
  const closeDialog = () => setDialog(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="내 계정"
        description="사용량을 확인하고 계정을 관리하세요."
      />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-4 sm:flex-row md:pt-6 sm:items-center">
          <Avatar user={account} className="h-16 w-16" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-lg font-medium">@{account.username}</p>
            <p className="text-sm text-muted-foreground">
              {formatDate(account.createdAt)} 가입
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1 self-start sm:self-center"
            onClick={() => setDialog('logout')}
          >
            <LogOut className="h-4 w-4" />
            로그아웃
          </Button>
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

      <Card>
        <CardHeader>
          <CardTitle>GitHub 연동</CardTitle>
          <CardDescription>
            공개 저장소와 이슈를 읽는 데만 씁니다. 저장소에 쓰는 권한은 요청하지
            않습니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-1" asChild>
            <a
              href="https://github.com/settings/applications"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Github className="h-4 w-4" />
              GitHub 권한 관리
            </a>
          </Button>
          <Button variant="outline" onClick={() => setDialog('unlink')}>
            연동 해제
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>계정 삭제</CardTitle>
          <CardDescription>
            열어 본 이슈와 대화를 모두 지웁니다. 되돌릴 수 없습니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setDialog('delete')}>
            계정 삭제
          </Button>
        </CardContent>
      </Card>

      <LogoutDialog open={dialog === 'logout'} onClose={closeDialog} />
      {Object.entries(dialogs).map(([name, props]) => (
        <ConfirmDialog
          key={name}
          open={dialog === name}
          onClose={closeDialog}
          {...props}
        />
      ))}
    </div>
  );
}
