import { useState } from 'react';
import { History } from 'lucide-react';
import { usePages } from '../../hooks/use-pages';
import issueService from '../../services/issue-service';
import PagedList from '../paged-list';
import { EmptyState } from '../state-message';
import IssueCard from './issue-card';

// 열어 본 이슈. 고정한 이슈가 맨 위에 온다.
export default function RecentIssues() {
  const pages = usePages(issueService.getRecent);
  const [pinError, setPinError] = useState(null);

  const togglePin = async ({ issueId, isPinned }) => {
    setPinError(null);
    try {
      await issueService.updatePin(issueId, !isPinned);
      pages.reload();
    } catch (failure) {
      setPinError(failure.message);
    }
  };

  return (
    <>
      {pinError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {pinError}
        </p>
      )}
      <PagedList
        pages={pages}
        className="space-y-4"
        empty={
          <EmptyState
            icon={History}
            title="아직 열어 본 이슈가 없습니다"
            description="위에 이슈 주소를 넣으면 여기에 남습니다."
          />
        }
      >
        {(issue) => (
          <li key={issue.issueId}>
            <IssueCard issue={issue} onTogglePin={togglePin} />
          </li>
        )}
      </PagedList>
    </>
  );
}
