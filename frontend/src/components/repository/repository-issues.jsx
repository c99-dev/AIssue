import { useCallback } from 'react';
import { AlertCircle } from 'lucide-react';
import { useFetch } from '../../hooks/use-fetch';
import repositoryService from '../../services/repository-service';
import IssueCard from '../issue/issue-card';
import { EmptyState, ErrorMessage, Loading } from '../state-message';

export default function RepositoryIssues({ repoId }) {
  const { data, error, loading, reload } = useFetch(
    useCallback(() => repositoryService.getIssues(repoId), [repoId]),
  );

  if (loading) return <Loading message="이슈를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="이슈가 없습니다"
        description="분석할 때 열려 있던 이슈가 여기에 표시됩니다."
      />
    );
  }
  return (
    <div className="space-y-4">
      {data.map((issue) => (
        <IssueCard key={issue.issueId} issue={issue} />
      ))}
    </div>
  );
}
