import { useCallback, useEffect, useRef, useState } from 'react';

const INITIAL = { data: null, error: null, loading: true };

// 데이터를 불러오고 진행 상태와 오류를 함께 돌려준다.
// fetcher가 렌더링마다 바뀌면 계속 다시 부르므로 useCallback으로 고정해서 넘긴다.
export function useFetch(fetcher) {
  const [state, setState] = useState(INITIAL);
  const current = useRef(null);

  const reload = useCallback(async () => {
    current.current = fetcher;
    try {
      const data = await fetcher();
      // 그사이 다른 대상으로 바뀌었으면 늦게 온 응답을 버린다.
      if (current.current === fetcher) {
        setState({ data, error: null, loading: false });
      }
    } catch (error) {
      if (current.current === fetcher) {
        setState((previous) => ({ ...previous, error, loading: false }));
      }
    }
  }, [fetcher]);

  useEffect(() => {
    setState(INITIAL);
    reload();
    return () => {
      current.current = null;
    };
  }, [reload]);

  const setData = useCallback((update) => {
    setState((previous) => ({ ...previous, data: update(previous.data) }));
  }, []);

  return { ...state, reload, setData };
}
