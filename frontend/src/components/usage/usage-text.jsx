import { useAccount } from '../../hooks/use-account';

export default function UsageText({ kind, refreshKey }) {
  const usage = useAccount(refreshKey)?.usage.find(
    (item) => item.kind === kind,
  );

  // 운영자는 한도가 없다.
  if (!usage || usage.limit === null) return null;
  return (
    <p className="text-xs text-muted-foreground">
      계정마다 총 {usage.limit}회 중 {usage.used}회 사용
    </p>
  );
}
