import { useEffect, useState } from 'react';
import repositoryService from '../../services/repositoryService';
import { formatRemaining } from '../../utils/format';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { Progress } from '../ui/progress';

const POLL_INTERVAL_MS = 3000;

// 분석 중인 저장소의 진행률을 보여 주고, 실패하면 이유와 다시 시도 버튼을 보여 준다.
export default function AnalysisCard({ repository, onFinished, onRetry }) {
  const [status, setStatus] = useState(repository);
  const isAnalyzing = status.status === 'analyzing';
  const isFailed = status.status === 'failed';

  useEffect(() => {
    if (!isAnalyzing) return;
    let timer;
    let isStopped = false;

    const poll = async () => {
      try {
        const next = await repositoryService.getStatus(repository.repoId);
        if (isStopped) return;
        setStatus(next);
        if (next.status !== 'analyzing') {
          onFinished();
          return;
        }
      } catch (error) {
        // 다음 주기에 다시 확인한다.
        console.warn('분석 상태 조회 실패:', error.message);
      }
      if (!isStopped) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };
    poll();

    return () => {
      isStopped = true;
      clearTimeout(timer);
    };
  }, [isAnalyzing, repository.repoId, onFinished]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="truncate">{status.name}</CardTitle>
            <CardDescription className="truncate">
              {status.fullName}
            </CardDescription>
          </div>
          <Badge variant={isFailed ? 'danger' : 'info'}>
            {isFailed ? '분석 실패' : '분석 중'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {isFailed ? (
          <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>{status.errorMessage ?? '분석 중 오류가 발생했습니다.'}</p>
            {status.errorType !== 'REPOSITORY_SIZE_EXCEEDED' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRetry(`https://github.com/${status.fullName}`)}
              >
                다시 분석
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>{Math.round(status.progress)}%</span>
              <span className="text-muted-foreground">
                {formatRemaining(status.estimatedCompletion)}
              </span>
            </div>
            <Progress
              value={status.progress}
              label={`${status.name} 분석 진행률`}
            />
            <p className="text-xs text-muted-foreground">
              {status.currentStep ?? '분석을 준비하고 있습니다.'}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
