import { Progress } from '../ui/progress';

const LABELS = {
  repository_analysis: '저장소 분석',
  issue_analysis: '이슈 분석',
  chat_message: 'AI 질문',
};

// 기능마다 계정에서 쓴 횟수와 평생 한도
export default function UsageStats({ usage }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
      {usage.map(({ kind, used, limit }) => (
        <div key={kind} className="space-y-2">
          <div className="flex justify-between text-sm">
            <dt className="font-medium">{LABELS[kind]}</dt>
            <dd className="text-muted-foreground">
              {limit === null ? '제한 없음' : `${used}/${limit}회 사용`}
            </dd>
          </div>
          {limit !== null && (
            <Progress
              value={limit > 0 ? (used / limit) * 100 : 100}
              label={`${LABELS[kind]} 사용량`}
            />
          )}
        </div>
      ))}
    </dl>
  );
}
