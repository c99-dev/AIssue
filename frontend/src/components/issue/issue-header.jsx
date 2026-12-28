import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Button } from '../ui/button';
import { IssueStateBadge } from './issue-labels';

// children에는 저장소 이름을 넣는다. 로그인해야 저장소 화면으로 갈 수 있어서다.
export default function IssueHeader({ issue, backTo, backLabel, children }) {
  return (
    <div className="flex items-start gap-2">
      <Button variant="ghost" size="icon" className="shrink-0" asChild>
        <Link to={backTo} aria-label={backLabel}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
      </Button>
      <div className="min-w-0 space-y-2">
        <h1 className="text-xl font-bold break-words">{issue.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <IssueStateBadge state={issue.state} />
          {children}#{issue.githubIssueNumber}
          <a
            href={issue.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:text-foreground"
          >
            GitHub에서 보기
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
