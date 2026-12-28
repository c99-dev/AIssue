import { ErrorMessage, Loading } from './state-message';
import { Button } from './ui/button';

// usePages로 불러온 목록. 비어 있을 때 보여 줄 내용은 empty로, 항목은 함수로 받는다.
export default function PagedList({ pages, empty, className, children }) {
  const { items, nextCursor, error, loading, reload, loadMore } = pages;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (items.length === 0) {
    return loading ? <Loading message="이슈를 불러오는 중..." /> : empty;
  }
  return (
    <>
      <ul className={className}>{items.map(children)}</ul>
      {nextCursor !== null && (
        <div className="mt-4 text-center">
          <Button variant="outline" disabled={loading} onClick={loadMore}>
            {loading ? '불러오는 중...' : '더 불러오기'}
          </Button>
        </div>
      )}
    </>
  );
}
