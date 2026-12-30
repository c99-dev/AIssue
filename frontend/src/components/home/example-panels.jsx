import { MessageSquare } from 'lucide-react';
import ExternalLink from '../external-link';
import { ContributionSummary } from '../issue/contribution';
import { IssueLabels, IssueStateBadge } from '../issue/issue-labels';
import StepList from '../issue/step-list';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { AVAILABLE_ISSUES, EXAMPLE_ISSUE } from './example-issue';

// 사진 대신 실제 화면의 부품으로 그려 테마와 화면 크기를 그대로 따르게 한다.

export function ContributionPanel() {
  const { repository, number, title, url, contribution } = EXAMPLE_ISSUE;
  return (
    <Card className="overflow-hidden shadow-xl shadow-black/20">
      <div className="space-y-2 border-b bg-muted/60 p-4 md:px-6">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <IssueStateBadge state="open" />
          {repository} #{number}
        </p>
        <p className="font-semibold text-pretty">
          <a href={url} target="_blank" rel="noopener noreferrer">
            {title}
          </a>
        </p>
      </div>
      <div className="stream p-4 md:p-6">
        <ContributionSummary contribution={contribution} />
      </div>
    </Card>
  );
}

export function CausePanel() {
  return (
    <Card className="divide-y">
      <div className="p-4 md:p-6">
        <h4 className="mb-3 text-sm font-semibold">AI가 살펴본 과정</h4>
        <StepList steps={EXAMPLE_ISSUE.steps} />
      </div>
      <div className="p-4 md:p-6">
        <h4 className="mb-2 text-sm font-semibold">원인</h4>
        <Prose>{EXAMPLE_ISSUE.cause}</Prose>
      </div>
    </Card>
  );
}

export function ChangePanel() {
  const { path, diff } = EXAMPLE_ISSUE.change;
  return (
    <Card className="overflow-hidden">
      <p className="flex flex-wrap items-center gap-2 border-b bg-muted/60 px-4 py-3 text-sm font-medium">
        {path}
        <Badge variant="success">문법 확인함</Badge>
      </p>
      <div className="markdown">
        <pre>
          <code>
            {diff.split('\n').map((line, index) => (
              // 줄은 바뀌지 않으므로 순서를 key로 쓴다.
              <span key={index}>
                <span className={getLineClass(line)}>{line || ' '}</span>
                {'\n'}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </Card>
  );
}

function getLineClass(line) {
  if (line.startsWith('@@')) return 'hljs-meta';
  if (line.startsWith('+')) return 'hljs-addition';
  if (line.startsWith('-')) return 'hljs-deletion';
  return undefined;
}

export function QuestionPanel() {
  const { question, answer, sources } = EXAMPLE_ISSUE;
  return (
    <Card className="flex flex-col gap-4 bg-muted p-4 md:p-6">
      <p className="max-w-[85%] self-end rounded-lg bg-primary p-3 text-sm text-primary-foreground">
        {question}
      </p>
      <div className="max-w-[92%] space-y-3 self-start rounded-lg bg-card p-4">
        {answer.map((paragraph) => (
          <Prose key={paragraph}>{paragraph}</Prose>
        ))}
        <div className="border-t pt-3 text-xs">
          <p className="mb-1 font-medium">참고한 코드</p>
          <ul className="space-y-1">
            {sources.map(({ label, url }) => (
              <li key={url}>
                <ExternalLink href={url}>{label}</ExternalLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

export function AvailableIssuesPanel() {
  return (
    <Card>
      <ul className="divide-y">
        {AVAILABLE_ISSUES.map(
          ({ number, title, url, labels, commentCount }) => (
            <li key={number} className="space-y-2 p-4">
              <p className="text-sm font-medium text-pretty">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-link"
                >
                  {title}
                </a>
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <IssueLabels labels={labels} />
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  #{number}
                  <MessageSquare className="ml-2 h-3.5 w-3.5" aria-hidden />
                  댓글 {commentCount}
                </p>
              </div>
            </li>
          ),
        )}
      </ul>
    </Card>
  );
}

// 문장 속의 `코드`만 코드 모양으로 바꾼다.
function Prose({ children }) {
  return (
    <div className="markdown">
      <p>
        {children
          .split('`')
          .map((text, index) =>
            index % 2 === 1 ? <code key={index}>{text}</code> : text,
          )}
      </p>
    </div>
  );
}
