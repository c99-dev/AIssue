import { Loader2 } from 'lucide-react';
import { describeStep, getStepIcon } from '../../lib/step';

// AI가 무엇을 찾고 읽었는지 차례대로 보여 준다. 진행 중이면 마지막 단계에 표시한다.
export default function StepList({ steps, isRunning = false }) {
  return (
    <ol className="space-y-2 text-sm text-muted-foreground">
      {steps.map((step, index) => {
        const isCurrent = isRunning && index === steps.length - 1;
        const Icon = isCurrent ? Loader2 : getStepIcon(step);
        return (
          // 같은 파일을 두 번 읽을 수 있어 순서를 key로 쓴다.
          <li key={index} className="flex items-start gap-2">
            <Icon
              className={
                isCurrent
                  ? 'mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary'
                  : 'mt-0.5 h-4 w-4 shrink-0'
              }
            />
            <span className="min-w-0 break-words">{describeStep(step)}</span>
          </li>
        );
      })}
    </ol>
  );
}
