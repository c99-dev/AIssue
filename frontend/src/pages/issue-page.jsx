import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ChatPanel from '../components/issue/chat-panel';
import Contribution from '../components/issue/contribution';
import ExampleSwitch from '../components/issue/example-switch';
import IssueAnalysis from '../components/issue/issue-analysis';
import IssueContent from '../components/issue/issue-content';
import IssueHeader from '../components/issue/issue-header';
import IssueTabs from '../components/issue/issue-tabs';
import PinButton from '../components/issue/pin-button';
import { ErrorMessage, Loading } from '../components/state-message';
import { useAuth } from '../hooks/use-auth';
import { useFetch } from '../hooks/use-fetch';
import issueService from '../services/issue-service';

export default function IssuePage() {
  const { user } = useAuth();
  const { owner, name, issueNumber } = useParams();
  const {
    data: issue,
    error,
    loading,
    reload,
    setData,
  } = useFetch(
    useCallback(
      () => issueService.open(owner, name, issueNumber),
      [owner, name, issueNumber],
    ),
  );
  const [pinError, setPinError] = useState(null);

  if (loading) return <Loading message="이슈를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  const { issueId, analysis, isPinned } = issue;
  const update = (changes) =>
    setData((previous) => ({ ...previous, ...changes }));

  const togglePin = async () => {
    setPinError(null);
    try {
      await issueService.updatePin(issueId, !isPinned);
      update({ isPinned: !isPinned });
    } catch (failure) {
      setPinError(failure.message);
    }
  };

  const handleAnalyzed = (result) =>
    update({
      analysis: { ...result, staleReasons: [] },
      // 분석하면서 기여 조건도 다시 확인했다.
      contribution: result.contribution ?? issue.contribution,
      isAnalyzing: false,
    });

  const tabs = [
    {
      value: 'analysis',
      label: 'AI 분석',
      content: <IssueAnalysis issue={issue} onAnalyzed={handleAnalyzed} />,
    },
    {
      value: 'content',
      label: '이슈 내용',
      content: <IssueContent issue={issue} />,
    },
    {
      value: 'chat',
      label: '질문',
      content: <ChatPanel issueId={issueId} isAnalyzed={Boolean(analysis)} />,
    },
  ];

  return (
    // 다른 이슈로 옮기면 진행 중인 분석과 대화의 상태를 새로 만든다.
    <div key={issueId} className="space-y-6">
      <IssueHeader
        issue={issue}
        repository={
          <Link
            to={`/repositories/${issue.repoFullName}`}
            className="hover:text-foreground hover:underline"
          >
            {issue.repoFullName}
          </Link>
        }
        backTo="/issues"
        backLabel="이슈 분석으로"
      >
        <PinButton issue={issue} onToggle={togglePin} />
      </IssueHeader>
      {pinError && (
        <p role="alert" className="text-sm text-destructive">
          {pinError}
        </p>
      )}
      <Contribution contribution={issue.contribution} />
      {user.isOwner && analysis && (
        <ExampleSwitch
          issueId={issueId}
          isExample={analysis.isExample}
          onChange={(isExample) =>
            update({ analysis: { ...analysis, isExample } })
          }
        />
      )}
      <IssueTabs tabs={tabs} />
    </div>
  );
}
