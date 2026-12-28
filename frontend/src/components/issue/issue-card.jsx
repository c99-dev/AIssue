import { Link } from 'react-router-dom';
import { Pin } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatDate, formatDateTime } from '../../utils/format';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { IssueLabels, IssueStateBadge } from './issue-labels';

export default function IssueCard({ issue, onTogglePin }) {
  const { title, isPinned } = issue;

  return (
    <Card className="space-y-3 p-4 transition-shadow hover:shadow-md md:p-6">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge>{issue.repoName}</Badge>
            <IssueStateBadge state={issue.state} />#{issue.githubIssueNumber}
            {issue.analyzedAt && <Badge variant="primary">AI 분석 완료</Badge>}
          </div>
          <h2 className="font-medium break-words">
            <Link
              to={`/repository/${issue.repoId}/issue/${issue.githubIssueNumber}`}
              className="hover:text-link"
            >
              {title}
            </Link>
          </h2>
        </div>
        {onTogglePin && (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label={`${title} 고정`}
            aria-pressed={isPinned}
            onClick={() => onTogglePin(issue)}
          >
            <Pin
              className={cn('h-4 w-4', isPinned && 'fill-primary text-primary')}
            />
          </Button>
        )}
      </div>
      {issue.body && (
        <p className="line-clamp-2 text-sm break-words text-muted-foreground">
          {issue.body}
        </p>
      )}
      <IssueLabels labels={issue.labels} />
      <p className="text-xs text-muted-foreground">
        {issue.viewedAt
          ? `마지막 조회 ${formatDateTime(issue.viewedAt)}`
          : `${issue.author ?? '알 수 없는 사용자'} · ${formatDate(issue.createdAtGithub)} 작성`}
      </p>
    </Card>
  );
}
