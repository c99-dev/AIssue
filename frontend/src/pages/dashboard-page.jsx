import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Search } from 'lucide-react';
import PageHeader from '../components/page-header';
import AnalysisCard from '../components/repository/analysis-card';
import { EmptyState, ErrorMessage, Loading } from '../components/state-message';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import UsageGuide from '../components/usage/usage-guide';
import { useFetch } from '../hooks/use-fetch';
import repositoryService from '../services/repository-service';
import { formatDateTime } from '../lib/format';

// 이미 분석해 두어 횟수를 쓰지 않고 볼 수 있는 저장소
const EXAMPLE = {
  name: 'pallets/click',
  url: 'https://github.com/pallets/click',
};

async function fetchDashboard() {
  const [inProgress, newlyAnalyzed] = await Promise.all([
    repositoryService.getInProgress(),
    repositoryService.getNewlyAnalyzed(),
  ]);
  return { inProgress, newlyAnalyzed };
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useFetch(fetchDashboard);
  const [repoUrl, setRepoUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const analyze = useCallback(
    async (url) => {
      setIsSubmitting(true);
      setMessage(null);
      try {
        const result = await repositoryService.analyze(url);
        setRepoUrl('');
        if (result.isExistingResult) {
          setMessage({
            text: `${result.fullName}은(는) 이미 분석된 저장소라 횟수를 쓰지 않고 저장된 결과를 사용합니다.`,
            repoId: result.repoId,
          });
        }
        await reload();
      } catch (failure) {
        setMessage({ text: failure.message, isError: true });
      } finally {
        setIsSubmitting(false);
      }
    },
    [reload],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    analyze(repoUrl.trim());
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="대시보드"
        description="GitHub 저장소를 분석하고 이슈와 관련된 코드를 찾아보세요."
      />

      <Card>
        <CardHeader>
          <CardTitle>GitHub 저장소 분석</CardTitle>
          <CardDescription>공개 저장소의 주소를 입력하세요.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              type="url"
              required
              aria-label="GitHub 저장소 주소"
              placeholder="https://github.com/owner/repository"
              value={repoUrl}
              onChange={(event) => setRepoUrl(event.target.value)}
            />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? '요청 중...' : '분석하기'}
            </Button>
          </form>
          {message && (
            <p
              role={message.isError ? 'alert' : 'status'}
              className={
                message.isError ? 'text-sm text-destructive' : 'text-sm'
              }
            >
              {message.text}{' '}
              {message.repoId && (
                <Link
                  to={`/repository/${message.repoId}`}
                  className="text-link hover:underline"
                >
                  결과 보기
                </Link>
              )}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            먼저 둘러보려면 이미 분석된{' '}
            <button
              type="button"
              className="cursor-pointer text-link hover:underline"
              onClick={() => setRepoUrl(EXAMPLE.url)}
            >
              {EXAMPLE.name}
            </button>{' '}
            주소를 넣어 보세요.
          </p>
        </CardContent>
      </Card>

      <UsageGuide refreshKey={data} />

      {loading && <Loading message="저장소를 불러오는 중..." />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data && !error && (
        <AnalysisSections data={data} onReload={reload} onRetry={analyze} />
      )}
    </div>
  );
}

function AnalysisSections({
  data: { inProgress, newlyAnalyzed },
  onReload,
  onRetry,
}) {
  if (inProgress.length === 0 && newlyAnalyzed.length === 0) {
    return (
      <EmptyState
        icon={Search}
        title="분석 중이거나 새로 분석된 저장소가 없습니다"
        description="위에 저장소 주소를 입력하거나, 이미 분석한 저장소를 확인하세요."
      >
        <Button variant="outline" asChild>
          <Link to="/repositories">저장소 목록 보기</Link>
        </Button>
      </EmptyState>
    );
  }

  return (
    <>
      {inProgress.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">분석 현황</h2>
          {inProgress.map((repository) => (
            <AnalysisCard
              // 다시 분석하면 시작 시간이 바뀌어 새 카드로 그린다.
              key={`${repository.repoId}-${repository.startedAt}`}
              repository={repository}
              onFinished={onReload}
              onRetry={onRetry}
            />
          ))}
        </section>
      )}
      {newlyAnalyzed.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">새로 분석된 저장소</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {newlyAnalyzed.map((repository) => (
              <Link
                key={repository.repoId}
                to={`/repository/${repository.repoId}`}
              >
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="truncate">
                        {repository.name}
                      </CardTitle>
                      <CheckCircle className="h-4 w-4 shrink-0 text-green-600" />
                    </div>
                    <CardDescription className="line-clamp-2 min-h-10">
                      {repository.description ?? '설명이 없습니다.'}
                    </CardDescription>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(repository.lastAnalyzedAt)} 완료
                    </p>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
