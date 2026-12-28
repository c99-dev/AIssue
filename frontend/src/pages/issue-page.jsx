import { useCallback, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import ExampleSwitch from '../components/issue/example-switch';
import IssueHeader from '../components/issue/issue-header';
import IssueTabs from '../components/issue/issue-tabs';
import { ErrorMessage, Loading } from '../components/state-message';
import { useAuth } from '../hooks/use-auth';
import { useFetch } from '../hooks/use-fetch';
import issueService from '../services/issue-service';

export default function IssuePage() {
  const { user } = useAuth();
  const { repoId, issueNumber } = useParams();
  const {
    data: issue,
    error,
    loading,
    reload,
    setData,
  } = useFetch(
    useCallback(
      () => issueService.getDetails(repoId, issueNumber),
      [repoId, issueNumber],
    ),
  );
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

  const updateAnalysis = (changes) =>
    setData((previous) => ({
      ...previous,
      analysis: { ...previous.analysis, ...changes },
    }));

  return (
    <div className="space-y-6">
      <IssueHeader
        issue={issue}
        backTo={`/repository/${repoId}?tab=issues`}
        backLabel="이슈 목록으로"
      >
        <Link to={`/repository/${repoId}`} className="hover:text-foreground">
          {issue.repoFullName}
        </Link>
      </IssueHeader>
      {user.isOwner && issue.analysis && (
        <ExampleSwitch
          issueId={issueId}
          isExample={issue.analysis.isExample}
          onChange={(isExample) => updateAnalysis({ isExample })}
        />
      )}
      <IssueTabs
        issue={issue}
        defaultTab="content"
        onAnalyzed={updateAnalysis}
      />
    </div>
  );
}
