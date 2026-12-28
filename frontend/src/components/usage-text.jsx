import { useEffect, useState } from 'react';
import accountService from '../services/accountService';

// 오늘 남은 사용량. refreshKey가 바뀔 때마다 다시 확인한다.
export default function UsageText({ kind, refreshKey }) {
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    accountService
      .getAccount()
      .then((account) =>
        setUsage(account.usage.find((item) => item.kind === kind)),
      )
      // 한도는 서버가 다시 확인하므로 표시만 생략한다.
      .catch(() => setUsage(null));
  }, [kind, refreshKey]);

  if (!usage) return null;
  return (
    <p className="text-xs text-muted-foreground">
      오늘 {usage.dailyUsed}/{usage.dailyLimit}회 사용
      {usage.monthlyLimit &&
        ` · 이번 달 ${usage.monthlyUsed}/${usage.monthlyLimit}회 사용`}
    </p>
  );
}
