import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import issueService from '../../services/issue-service';
import { EmptyState, ErrorMessage, Loading } from '../state-message';
import { Button } from '../ui/button';
import IssueCard from './issue-card';

const PAGE_SIZE = 20;

// 서버에서 검색한 이슈를 한 쪽씩 이어서 보여 준다.
export default function IssueList({
  fetchIssues,
  search,
  emptyTitle,
  emptyDescription,
}) {
  const [issues, setIssues] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const latestRequest = useRef(0);

  const load = useCallback(
    async (offset) => {
      latestRequest.current += 1;
      const requestId = latestRequest.current;
      setLoading(true);
      setError(null);
      try {
        const page = await fetchIssues({ search, limit: PAGE_SIZE, offset });
        // 검색어가 바뀐 뒤 늦게 온 결과는 버린다.
        if (requestId !== latestRequest.current) return;
        setIssues((previous) => (offset === 0 ? page : [...previous, ...page]));
        setHasMore(page.length === PAGE_SIZE);
      } catch (failure) {
        if (requestId === latestRequest.current) setError(failure);
      }
      if (requestId === latestRequest.current) setLoading(false);
    },
    [fetchIssues, search],
  );

  useEffect(() => {
    setIssues([]);
    load(0);
  }, [load]);

  const togglePin = async ({ issueId, isPinned }) => {
    try {
      await issueService.updatePin(issueId, !isPinned);
      // 고정한 이슈가 위로 오도록 처음부터 다시 불러온다.
      load(0);
    } catch (failure) {
      setError(failure);
    }
  };

  if (error) return <ErrorMessage error={error} onRetry={() => load(0)} />;
  if (issues.length === 0) {
    if (loading) return <Loading message="이슈를 불러오는 중..." />;
    return (
      <EmptyState
        icon={AlertCircle}
        title={search ? '검색 결과가 없습니다' : emptyTitle}
        description={
          search ? '다른 검색어로 다시 시도해보세요.' : emptyDescription
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {issues.map((issue) => (
        <IssueCard key={issue.issueId} issue={issue} onTogglePin={togglePin} />
      ))}
      {hasMore && (
        <div className="text-center">
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => load(issues.length)}
          >
            {loading ? '불러오는 중...' : '더 불러오기'}
          </Button>
        </div>
      )}
    </div>
  );
}
