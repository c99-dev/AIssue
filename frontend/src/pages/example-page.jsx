import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import IssueHeader from '../components/issue/issue-header';
import IssueTabs from '../components/issue/issue-tabs';
import { ErrorMessage, Loading } from '../components/state-message';
import { useFetch } from '../hooks/use-fetch';
import exampleService from '../services/example-service';

export default function ExamplePage() {
  const { issueId } = useParams();
  const {
    data: issue,
    error,
    loading,
    reload,
  } = useFetch(
    useCallback(() => exampleService.getDetails(issueId), [issueId]),
  );

  if (loading) return <Loading message="분석 결과를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <IssueHeader issue={issue} backTo="/examples" backLabel="예시 목록으로">
        {issue.repoFullName}
      </IssueHeader>
      <IssueTabs issue={issue} defaultTab="analysis" />
    </div>
  );
}
