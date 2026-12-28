import { useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { useAuth } from '../../hooks/use-auth';
import issueService from '../../services/issue-service';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import UsageText from '../usage/usage-text';
import AnalysisResult from './analysis-result';
import StepList from './step-list';

const STALE_REASONS = {
  issue: '분석한 뒤로 이슈나 댓글이 바뀌었습니다.',
  code: '분석에 나온 파일이 그 뒤로 바뀌었습니다.',
};

// 비용이 드는 일이라 화면을 열 때가 아니라 버튼을 눌렀을 때 분석한다.
export default function IssueAnalysis({ issue, onAnalyzed }) {
  // 분석하는 동안 AI가 살펴본 과정. 분석하는 중이 아니면 null이다.
  const [steps, setSteps] = useState(null);
  const [error, setError] = useState(null);

  const start = async (isRedo) => {
    setSteps([]);
    setError(null);
    try {
      const analysis = await issueService.analyze(
        issue.issueId,
        { isRedo },
        ({ type, stage, step }) =>
          setSteps((previous) => [
            ...previous,
            type === 'progress' ? { type: stage } : step,
          ]),
      );
      onAnalyzed(analysis);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSteps(null);
    }
  };

  if (steps) return <Running steps={steps} />;

  const errorMessage = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );
  if (issue.analysis) {
    return (
      <div className="space-y-4">
        <Redo issue={issue} onStart={() => start(true)}>
          {errorMessage}
        </Redo>
        <AnalysisResult analysis={issue.analysis} />
      </div>
    );
  }
  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      {issue.analysisBlock ? (
        <p>{issue.analysisBlock}</p>
      ) : (
        <>
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            {issue.isAnalyzing
              ? '다른 화면에서 이 이슈를 분석하고 있습니다. 횟수를 쓰지 않고 함께 볼 수 있습니다.'
              : 'AI가 저장소에서 관련 코드를 찾아 읽고 원인과 고칠 곳, 수정안을 정리합니다. 보통 1분 안에 끝납니다.'}
          </p>
          <Button className="gap-2" onClick={() => start(false)}>
            <Sparkles className="h-4 w-4" />
            {issue.isAnalyzing ? '분석 과정 보기' : 'AI 분석 시작'}
          </Button>
          {errorMessage}
          <UsageText kind="issue_analysis" />
        </>
      )}
    </Card>
  );
}

function Running({ steps }) {
  return (
    <Card className="space-y-4 p-4 md:p-6" aria-live="polite">
      <div>
        <h2 className="font-semibold">분석하고 있습니다</h2>
        <p className="text-sm text-muted-foreground">
          화면을 닫아도 끝까지 분석하며, 끝나면 이 이슈에서 볼 수 있습니다.
        </p>
      </div>
      <StepList steps={[{ type: 'start' }, ...steps]} isRunning />
    </Card>
  );
}

// 분석한 뒤에 바뀐 것이 있으면 알린다. 바뀐 것이 없으면 운영자만 다시 분석할 수 있다.
function Redo({ issue, onStart, children }) {
  const { user } = useAuth();
  const { staleReasons, isExample } = issue.analysis;
  const isStale = staleReasons.length > 0;
  const canRedo =
    !issue.analysisBlock && (user.isOwner || (isStale && !isExample));
  if (!isStale && !canRedo) return children;

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        {staleReasons.map((reason) => (
          <p key={reason}>{STALE_REASONS[reason]}</p>
        ))}
        {!isStale && <p>분석한 뒤로 바뀐 것이 없습니다.</p>}
        {children}
        {canRedo && <UsageText kind="issue_analysis" />}
      </div>
      {canRedo && (
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 gap-2 self-start"
          onClick={onStart}
        >
          <RefreshCw className="h-4 w-4" />
          다시 분석
        </Button>
      )}
    </div>
  );
}
