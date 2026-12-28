import { useAccount } from '../../hooks/use-account';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import UsageStats from './usage-stats';

// 분석하기 전에 남은 횟수와 저장소 크기 제한을 알린다.
export default function UsageGuide({ refreshKey }) {
  const account = useAccount(refreshKey);
  if (!account) return null;

  const { isOwner, usage, sizeLimits } = account;
  return (
    <Card>
      <CardHeader>
        <CardTitle>이용 안내</CardTitle>
        <CardDescription>
          {isOwner
            ? '운영자 계정은 횟수와 저장소 크기 제한 없이 이용할 수 있습니다.'
            : '포트폴리오로 공개한 사이트라 AI 비용 때문에 계정마다 횟수를 제한합니다. 사용한 횟수는 다시 채워지지 않습니다.'}
        </CardDescription>
      </CardHeader>
      {!isOwner && (
        <CardContent className="space-y-4">
          <UsageStats usage={usage} />
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              이미 분석된 저장소와 이슈는 횟수를 쓰지 않고 볼 수 있습니다.
            </li>
            <li>
              전체 크기가 {sizeLimits.repositoryMb}MB를 넘거나 테스트와 예제를
              뺀 코드가 {sizeLimits.sourceMb}MB를 넘는 저장소는 분석할 수
              없습니다.
            </li>
            <li>분석이나 답변에 실패하면 횟수를 돌려드립니다.</li>
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
