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
export default function UsageGuide() {
  const account = useAccount();
  if (!account) return null;

  const { isOwner, usage, maxRepositoryMb } = account;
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
              다른 사용자가 분석한 이슈도 횟수를 쓰지 않고 결과를 볼 수
              있습니다.
            </li>
            <li>
              이력까지 합한 크기가 {maxRepositoryMb}MB를 넘는 저장소의 이슈는
              분석할 수 없습니다.
            </li>
            <li>분석이나 답변에 실패하면 횟수를 돌려드립니다.</li>
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
