import { useEffect, useState } from 'react';
import accountService from '../services/account-service';

// 남은 횟수를 보여 주는 데 쓸 계정 정보. refreshKey가 바뀔 때마다 다시 확인한다.
export function useAccount(refreshKey) {
  const [account, setAccount] = useState(null);

  useEffect(() => {
    accountService
      .getAccount()
      .then(setAccount)
      // 한도는 서버가 다시 확인하므로 표시만 생략한다.
      .catch(() => setAccount(null));
  }, [refreshKey]);

  return account;
}
