import { useState } from 'react';
import { Github, LogOut } from 'lucide-react';
import Avatar from '../components/avatar';
import LogoutDialog from '../components/logout-dialog';
import PageHeader from '../components/page-header';
import PlanCards from '../components/plan-cards';
import { ErrorMessage, Loading } from '../components/state-message';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { useFetch } from '../hooks/use-fetch';
import accountService from '../services/accountService';
import { formatDate } from '../utils/format';

const USAGE_LABELS = {
  repository_analysis: '저장소 분석',
  issue_analysis: '이슈 분석',
  chat_message: 'AI 질문',
};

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
          <CardTitle className="flex items-center gap-2">
            사용량
            <Badge variant={account.isProPlan ? 'primary' : 'secondary'}>
              {account.isProPlan ? 'Pro 플랜' : '무료 플랜'}
            </Badge>
          </CardTitle>
          <CardDescription>
            하루 한도는 매일 오전 9시, 월 한도는 매월 1일 오전 9시에
            초기화됩니다.
            {account.isProPlan &&
              ` Pro 플랜은 ${formatDate(account.proPlanExpiresAt)}까지입니다.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-3">
          {account.usage.map((usage) => (
            <Usage key={usage.kind} usage={usage} />
          ))}
        </CardContent>
      </Card>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">플랜</h2>
        <PlanCards />
      </section>

      <LogoutDialog
        open={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
      />
    </div>
  );
}

function Usage({ usage }) {
  const label = USAGE_LABELS[usage.kind];
  const rows = [
    { period: '오늘', used: usage.dailyUsed, limit: usage.dailyLimit },
    { period: '이번 달', used: usage.monthlyUsed, limit: usage.monthlyLimit },
  ].filter(({ limit }) => limit !== null);

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium">{label}</h3>
      {rows.map(({ period, used, limit }) => (
        <div key={period} className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{period}</span>
            <span>
              {used}/{limit}회
            </span>
          </div>
          <Progress
            value={(used / limit) * 100}
            label={`${period} ${label} 사용량`}
          />
        </div>
      ))}
    </div>
  );
}
