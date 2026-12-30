import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, SearchX } from 'lucide-react';
import { usePages } from '../../hooks/use-pages';
import { formatDate } from '../../lib/format';
import repositoryService from '../../services/repository-service';
import InlineCode from '../inline-code';
import { IssueLabels } from '../issue/issue-labels';
import PagedList from '../paged-list';
import { EmptyState } from '../state-message';
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs';

const FILTERS = { all: '모두', beginner: '처음 기여하기 좋은 이슈' };

export default function AvailableIssues({ owner, name }) {
  const [filter, setFilter] = useState('all');
  const isBeginner = filter === 'beginner';
  const pages = usePages(
    useCallback(
      (cursor) =>
        repositoryService.getAvailableIssues(owner, name, {
          isBeginner,
          cursor,
        }),
      [owner, name, isBeginner],
    ),
  );

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">바로 볼 만한 이슈</h2>
        <p className="text-sm text-muted-foreground">
          담당자도 연결된 PR도 없는 열린 이슈입니다.
        </p>
      </div>
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList>
          {Object.entries(FILTERS).map(([value, label]) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <PagedList
        pages={pages}
        className="divide-y rounded-lg border bg-card"
        empty={
          <EmptyState
            icon={SearchX}
            title="조건에 맞는 이슈가 없습니다"
            description={
              isBeginner
                ? '초보자용 라벨을 쓰지 않는 저장소일 수 있습니다. 모두에서 찾아보세요.'
                : '열린 이슈마다 이미 담당자나 PR이 있습니다.'
            }
          />
        }
      >
        {(issue) => (
          <li key={issue.number} className="space-y-2 p-4">
            <h3 className="font-medium break-words">
              <Link
                to={`/repositories/${owner}/${name}/issues/${issue.number}`}
                className="hover:text-link"
              >
                <InlineCode>{issue.title}</InlineCode>
              </Link>
            </h3>
            <IssueLabels labels={issue.labels} />
            <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
              <span>
                #{issue.number} · {issue.author ?? '알 수 없는 사용자'} ·{' '}
                {formatDate(issue.createdAt)}
              </span>
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                댓글 {issue.commentCount}
              </span>
            </p>
          </li>
        )}
      </PagedList>
    </section>
  );
}
