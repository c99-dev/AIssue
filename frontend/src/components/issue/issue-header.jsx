import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ExternalLink from '../external-link';
import InlineCode from '../inline-code';
import { Button } from '../ui/button';
import { IssueStateBadge } from './issue-labels';

// repository에는 저장소 이름을 넣는다. 로그인해야 저장소 화면으로 갈 수 있어서다.
// children에는 제목 옆에 둘 버튼을 넣는다.
export default function IssueHeader({
  issue,
  repository,
  backTo,
  backLabel,
  children,
}) {
  return (
    <div className="flex items-start gap-2">
      <Button variant="ghost" size="icon" className="shrink-0" asChild>
        <Link to={backTo} aria-label={backLabel}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
      </Button>
      <div className="min-w-0 flex-1 space-y-2 pt-1.5">
        <h1 className="text-xl font-bold text-balance break-words">
          <InlineCode>{issue.title}</InlineCode>
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <IssueStateBadge state={issue.state} />
          <span>
            {repository} #{issue.githubIssueNumber}
          </span>
          <ExternalLink href={issue.htmlUrl}>GitHub에서 보기</ExternalLink>
        </div>
      </div>
      {children}
    </div>
  );
}
