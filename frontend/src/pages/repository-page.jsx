import { useCallback, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  GitFork,
  RefreshCw,
  Star,
} from 'lucide-react';
import ChatPanel from '../components/repository/chat-panel';
import { Stat } from '../components/repository/repository-card';
import RepositoryIssues from '../components/repository/repository-issues';
import RepositoryOverview from '../components/repository/repository-overview';
import { EmptyState, ErrorMessage, Loading } from '../components/state-message';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui/tabs';
import { useAuth } from '../hooks/use-auth';
import { useFetch } from '../hooks/use-fetch';
import repositoryService from '../services/repository-service';

const STATUS = {
  completed: { label: '분석 완료', variant: 'success' },
  analyzing: { label: '분석 중', variant: 'info' },
  failed: { label: '분석 실패', variant: 'danger' },
  not_analyzed: { label: '분석 전', variant: 'secondary' },
};
const TABS = ['overview', 'issues', 'chatbot'];

export default function RepositoryPage() {
  const { repoId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data: repository,
    error,
    loading,
    reload,
  } = useFetch(
    useCallback(() => repositoryService.getDetails(repoId), [repoId]),
  );
  const [isRequesting, setIsRequesting] = useState(false);
  const [requestError, setRequestError] = useState(null);

  const requestedTab = searchParams.get('tab');
  const tab = TABS.includes(requestedTab) ? requestedTab : 'overview';

  const handleReanalyze = async () => {
    setIsRequesting(true);
    setRequestError(null);
    try {
      await repositoryService.analyze(repository.htmlUrl);
      navigate('/dashboard');
    } catch (failure) {
      setRequestError(failure.message);
      setIsRequesting(false);
    }
  };

  if (loading) return <Loading message="저장소를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const status = STATUS[repository.analysisStatus];
  const isAnalyzing = repository.analysisStatus === 'analyzing';

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="shrink-0" asChild>
            <Link to="/repositories" aria-label="저장소 목록으로">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="min-w-0 text-xl font-bold break-all md:text-2xl">
            {repository.fullName}
          </h1>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <Stat icon={Star} label="스타" value={repository.star} />
          <Stat icon={GitFork} label="포크" value={repository.fork} />
          <Stat
            icon={AlertCircle}
            label="열린 이슈"
            value={repository.issueTotalCount}
          />
          <a
            href={repository.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:text-foreground"
          >
            GitHub에서 보기
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {/* 새 커밋을 분석하는 데 비용이 들어 운영자만 요청할 수 있다. */}
          {user.isOwner && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={isRequesting || isAnalyzing}
              onClick={handleReanalyze}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              최신 코드로 다시 분석
            </Button>
          )}
        </div>
        {requestError && (
          <p role="alert" className="text-sm text-destructive">
            {requestError}
          </p>
        )}
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) =>
          setSearchParams({ tab: value }, { replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="overview">개요</TabsTrigger>
          <TabsTrigger value="issues">이슈 목록</TabsTrigger>
          <TabsTrigger value="chatbot">AI 챗봇</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <RepositoryOverview repository={repository} />
        </TabsContent>
        <TabsContent value="issues">
          <RepositoryIssues repoId={repoId} />
        </TabsContent>
        <TabsContent value="chatbot">
          {repository.lastAnalyzedAt ? (
            <ChatPanel repoId={repository.repoId} />
          ) : (
            <EmptyState
              icon={AlertCircle}
              title="아직 질문할 수 없습니다"
              description="저장소 분석이 끝나면 코드와 문서를 바탕으로 답합니다."
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
