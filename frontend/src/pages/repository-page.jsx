import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import ExternalLink from '../components/external-link';
import { ContributionChecks } from '../components/issue/contribution';
import AvailableIssues from '../components/repository/available-issues';
import LanguageChart from '../components/repository/language-chart';
import LicenseInfo from '../components/repository/license-info';
import { ErrorMessage, Loading } from '../components/state-message';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { useFetch } from '../hooks/use-fetch';
import repositoryService from '../services/repository-service';

// 저장소의 기여 규칙을 확인하고 맡을 이슈를 고르는 화면
export default function RepositoryPage() {
  const { owner, name } = useParams();
  const {
    data: repository,
    error,
    loading,
    reload,
  } = useFetch(
    useCallback(() => repositoryService.getDetails(owner, name), [owner, name]),
  );

  if (loading) return <Loading message="저장소를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2">
        <Button variant="ghost" size="icon" className="shrink-0" asChild>
          <Link to="/issues" aria-label="이슈 분석으로">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="min-w-0 space-y-2 pt-1.5">
          <h1 className="text-xl font-bold break-all">{repository.fullName}</h1>
          {repository.description && <p>{repository.description}</p>}
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4" aria-hidden />
              <span className="sr-only">스타</span>
              {repository.star.toLocaleString()}
            </span>
            <ExternalLink href={repository.htmlUrl}>
              GitHub에서 보기
            </ExternalLink>
          </p>
        </div>
      </div>

      <Card className="p-4 md:p-6">
        <ContributionChecks checks={repository.checks} />
      </Card>

      <div className="grid items-start gap-8 md:grid-cols-[1fr_18rem]">
        <AvailableIssues owner={owner} name={name} />
        <aside className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-semibold">사용 언어</h2>
            <LanguageChart languages={repository.languages} />
          </section>
          <section className="space-y-3">
            <h2 className="font-semibold">라이선스</h2>
            <LicenseInfo license={repository.license} />
          </section>
        </aside>
      </div>
    </div>
  );
}
