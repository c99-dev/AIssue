import { useCallback, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import IssueAnalysis from '../components/issue/issue-analysis';
import IssueContent from '../components/issue/issue-content';
import { IssueStateBadge } from '../components/issue/issue-labels';
import { ErrorMessage, Loading } from '../components/state-message';
import { Button } from '../components/ui/button';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui/tabs';
import { useFetch } from '../hooks/use-fetch';
import issueService from '../services/issueService';

export default function IssuePage() {
  const { repoId, issueNumber } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data: issue,
    error,
    loading,
    reload,
    setData,
  } = useFetch(
    useCallback(
      () => issueService.getDetail(repoId, issueNumber),
      [repoId, issueNumber],
    ),
  );
  const tab = searchParams.get('tab') === 'analysis' ? 'analysis' : 'content';
  const issueId = issue?.issueId;

  useEffect(() => {
    if (!issueId) return;
    issueService
      .saveRecent(issueId)
      .catch((failure) =>
        console.warn('최근 본 이슈 저장 실패:', failure.message),
      );
  }, [issueId]);

  if (loading) return <Loading message="이슈를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2">
        <Button variant="ghost" size="icon" className="shrink-0" asChild>
          <Link
            to={`/repository/${repoId}?tab=issues`}
            aria-label="이슈 목록으로"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="min-w-0 space-y-2">
          <h1 className="text-xl font-bold break-words">{issue.title}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <IssueStateBadge state={issue.state} />
            <Link
              to={`/repository/${repoId}`}
              className="hover:text-foreground"
            >
              {issue.repoFullName}
            </Link>
            #{issue.githubIssueNumber}
            <a
              href={issue.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-foreground"
            >
              GitHub에서 보기
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          setSearchParams({ tab: value }, { replace: true })
        }
      >
        <TabsList className="w-full">
          <TabsTrigger value="content" className="flex-1">
            이슈 내용
          </TabsTrigger>
          <TabsTrigger value="analysis" className="flex-1">
            AI 분석
          </TabsTrigger>
        </TabsList>
        <TabsContent value="content">
          <IssueContent issue={issue} />
        </TabsContent>
        <TabsContent value="analysis">
          <IssueAnalysis
            issue={issue}
            onAnalyzed={(aiAnalysis) =>
              setData((previous) => ({ ...previous, aiAnalysis }))
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
