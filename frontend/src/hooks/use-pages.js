import { useCallback, useEffect, useRef, useState } from 'react';

const INITIAL = { items: [], nextCursor: null, error: null, loading: true };

// 목록을 한 쪽씩 이어서 불러온다. fetchPage(cursor)는 { items, nextCursor }를 돌려주며
// 첫 쪽의 cursor는 null이다. fetchPage는 useCallback으로 고정해서 넘긴다.
export function usePages(fetchPage) {
  const [state, setState] = useState(INITIAL);
  const latestRequest = useRef(0);

  const load = useCallback(
    async (cursor) => {
      latestRequest.current += 1;
      const requestId = latestRequest.current;
      setState((previous) => ({ ...previous, error: null, loading: true }));
      let changes;
      try {
        const { items, nextCursor } = await fetchPage(cursor);
        changes = (previous) => ({
          items: cursor === null ? items : [...previous.items, ...items],
          nextCursor,
        });
      } catch (error) {
        changes = () => ({ error });
      }
      // 조건이 바뀐 뒤 늦게 온 결과는 버린다.
      if (requestId !== latestRequest.current) return;
      setState((previous) => ({
        ...previous,
        ...changes(previous),
        loading: false,
      }));
    },
    [fetchPage],
  );

  useEffect(() => {
    setState(INITIAL);
    load(null);
  }, [load]);

  return {
    ...state,
    reload: () => load(null),
    loadMore: () => load(state.nextCursor),
  };
}
