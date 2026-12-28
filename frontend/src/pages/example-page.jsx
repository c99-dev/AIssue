import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import AnalysisResult from '../components/issue/analysis-result';
import Contribution from '../components/issue/contribution';
import IssueContent from '../components/issue/issue-content';
import IssueHeader from '../components/issue/issue-header';
import IssueTabs from '../components/issue/issue-tabs';
import { ErrorMessage, Loading } from '../components/state-message';
import { useFetch } from '../hooks/use-fetch';
import { formatDate } from '../lib/format';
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

  const { analysis } = issue;
  return (
    <div className="space-y-6">
      <IssueHeader
        issue={issue}
        repository={issue.repoFullName}
        backTo="/examples"
        backLabel="예시 목록으로"
      />
      {/* 기여 조건을 확인하기 전에 분석한 예시에는 없다. */}
      {analysis.contribution && (
        <Contribution
          contribution={analysis.contribution}
          note={`분석한 날(${formatDate(analysis.analyzedAt)})에 확인한 내용이며 지금은 다를 수 있습니다.`}
        />
      )}
      <IssueTabs
        tabs={[
          {
            value: 'analysis',
            label: 'AI 분석',
            content: <AnalysisResult analysis={analysis} />,
          },
          {
            value: 'content',
            label: '이슈 내용',
            content: <IssueContent issue={issue} />,
          },
        ]}
      />
    </div>
  );
}
