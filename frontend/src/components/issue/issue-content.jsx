import { formatDateTime } from '../../lib/format';
import MarkdownRenderer from '../markdown-renderer';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { IssueLabels } from './issue-labels';

export default function IssueContent({ issue }) {
  return (
    <Card>
      <article className="space-y-4 p-4 md:p-6">
        <Author name={issue.author} createdAt={issue.createdAtGithub} />
        <MarkdownRenderer>{issue.body || '본문이 없습니다.'}</MarkdownRenderer>
        <IssueLabels labels={issue.labels} />
      </article>
      {/* 로그인 없이 보는 예시에는 댓글이 없다. */}
      {issue.comments !== undefined && (
        <section className="space-y-4 border-t p-4 md:p-6">
          <Comments comments={issue.comments} />
        </section>
      )}
    </Card>
  );
}

function Comments({ comments }) {
  return (
    <>
      <h2 className="text-sm font-medium">댓글 {comments.length}개</h2>
      {comments.map((comment) => (
        <article key={comment.commentId} className="rounded-lg border">
          <div className="border-b bg-muted/50 px-4 py-2">
            <Author
              name={comment.author}
              createdAt={comment.createdAt}
              isMaintainer={comment.isMaintainer}
            />
          </div>
          <div className="p-4">
            <MarkdownRenderer>{comment.body}</MarkdownRenderer>
          </div>
        </article>
      ))}
    </>
  );
}

function Author({ name, createdAt, isMaintainer }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-sm">
      <span className="font-medium">{name ?? '알 수 없는 사용자'}</span>
      {isMaintainer && <Badge variant="info">관리자</Badge>}
      <time dateTime={createdAt} className="text-muted-foreground">
        {formatDateTime(createdAt)}
      </time>
    </p>
  );
}
