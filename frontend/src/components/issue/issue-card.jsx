import { Link } from 'react-router-dom';
import { formatDate } from '../../lib/format';
import InlineCode from '../inline-code';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { IssueLabels, IssueStateBadge } from './issue-labels';
import PinButton from './pin-button';

export default function IssueCard({ issue, onTogglePin }) {
  const { repoFullName, githubIssueNumber } = issue;

  return (
    <Card className="space-y-3 p-4 md:p-6">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <IssueStateBadge state={issue.state} />
            <span className="break-all">
              {repoFullName} #{githubIssueNumber}
            </span>
            {issue.analyzedAt && <Badge variant="primary">AI 분석 완료</Badge>}
          </div>
          <h3 className="font-medium break-words">
            <Link
              to={`/repositories/${repoFullName}/issues/${githubIssueNumber}`}
              className="hover:text-link"
            >
              <InlineCode>{issue.title}</InlineCode>
            </Link>
          </h3>
        </div>
        <PinButton issue={issue} onToggle={() => onTogglePin(issue)} />
      </div>
      <IssueLabels labels={issue.labels} />
      <p className="text-xs text-muted-foreground">
        {issue.author ?? '알 수 없는 사용자'} ·{' '}
        {formatDate(issue.createdAtGithub)} 작성
      </p>
    </Card>
  );
}
