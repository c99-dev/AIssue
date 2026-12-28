import { useState } from 'react';
import { Github } from 'lucide-react';
import ConfirmDialog from '../components/confirm-dialog';
import PageHeader from '../components/page-header';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Switch } from '../components/ui/switch';
import { useAuth } from '../hooks/use-auth';
import { useFetch } from '../hooks/use-fetch';
import { useNotification } from '../hooks/use-notification';
import accountService from '../services/account-service';
import authService from '../services/auth-service';

export default function SettingsPage() {
  const { user, clearSession } = useAuth();
  const [dialog, setDialog] = useState(null);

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
        '내 저장소 목록과 대화를 모두 지웁니다. 사용한 횟수는 초기화되지 않습니다.\n이 작업은 되돌릴 수 없습니다.',
      confirmLabel: '계정 삭제',
      onConfirm: async () => {
        await accountService.deleteAccount();
        clearSession();
      },
    },
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="설정" description="알림과 계정을 관리하세요." />
      <NotificationSettings />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            GitHub 연동
            <Badge variant="success">연동됨</Badge>
          </CardTitle>
          <CardDescription>
            @{user.username} 계정으로 공개 저장소와 이슈를 읽습니다. 저장소에
            쓰는 권한은 요청하지 않습니다.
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
            내 저장소 목록과 대화를 모두 지웁니다. 되돌릴 수 없습니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setDialog('delete')}>
            계정 삭제
          </Button>
        </CardContent>
      </Card>

      {Object.entries(dialogs).map(([name, props]) => (
        <ConfirmDialog
          key={name}
          open={dialog === name}
          onClose={() => setDialog(null)}
          {...props}
        />
      ))}
    </div>
  );
}

function NotificationSettings() {
  const { isSupported, isEnabled, setEnabled } = useNotification();
  const { data: email, setData: setEmail } = useFetch(
    accountService.getEmailSetting,
  );
  const [error, setError] = useState(null);

  const toggleBrowser = async (checked) => {
    setError(null);
    const isTurnedOn = await setEnabled(checked);
    if (checked && !isTurnedOn) {
      setError('브라우저 설정에서 이 사이트의 알림을 허용해주세요.');
    }
  };

  const toggleEmail = async (checked) => {
    setError(null);
    try {
      const { isEnabled: isSaved } =
        await accountService.updateEmailSetting(checked);
      setEmail((previous) => ({ ...previous, isEnabled: isSaved }));
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>알림</CardTitle>
        <CardDescription>저장소 분석이 끝나면 알려 줍니다.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <SwitchRow
          label="브라우저 알림"
          description={
            isSupported
              ? '이 사이트를 열어 둔 동안 알림을 띄웁니다.'
              : '이 브라우저는 알림을 지원하지 않습니다.'
          }
          checked={isEnabled}
          disabled={!isSupported}
          onCheckedChange={toggleBrowser}
        />
        {email?.isAvailable && (
          <SwitchRow
            label="이메일 알림"
            description="GitHub에 등록한 기본 이메일로 보냅니다."
            checked={email.isEnabled}
            onCheckedChange={toggleEmail}
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function SwitchRow({ label, description, ...props }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch aria-label={label} {...props} />
    </div>
  );
}
