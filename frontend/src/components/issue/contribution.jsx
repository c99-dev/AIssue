import { CircleAlert, CircleCheck, CircleX } from 'lucide-react';
import { cn } from '../../lib/cn';
import ExternalLink from '../external-link';
import { Card } from '../ui/card';

const LEVELS = {
  ok: {
    icon: CircleCheck,
    color: 'text-green-600 dark:text-green-400',
    title: '기여를 막는 것이 없습니다',
  },
  caution: {
    icon: CircleAlert,
    color: 'text-amber-600 dark:text-amber-400',
    title: '기여하기 전에 확인할 것이 있습니다',
  },
  blocked: {
    icon: CircleX,
    color: 'text-red-600 dark:text-red-400',
    title: '지금은 기여하기 어려운 이슈입니다',
  },
};
const KINDS = {
  state: '이슈 상태',
  pullRequests: '관련 PR',
  assignees: '담당자',
  submission: 'PR 제출',
  aiPolicy: 'AI 사용 규칙',
};

function LevelIcon({ level, className }) {
  const { icon: Icon, color } = LEVELS[level];
  return <Icon className={cn('shrink-0', color, className)} aria-hidden />;
}

// 분석을 읽기 전에 이 이슈를 맡아도 되는지 먼저 알린다.
export default function Contribution({ contribution, note }) {
  return (
    <Card className="p-4 md:p-6">
      <ContributionSummary contribution={contribution} />
      {note && <p className="mt-4 text-xs text-muted-foreground">{note}</p>}
    </Card>
  );
}

export function ContributionSummary({ contribution: { level, checks } }) {
  return (
    <>
      <h2 className="mb-4 flex items-start gap-2 font-semibold">
        <LevelIcon level={level} className="mt-0.5 h-5 w-5" />
        {LEVELS[level].title}
      </h2>
      <ContributionChecks checks={checks} />
    </>
  );
}

function ContributionCheck({ check: { kind, level, message, quote, links } }) {
  return (
    <li className="grid gap-x-4 text-sm sm:grid-cols-[8rem_1fr]">
      <span className="flex items-center gap-2 self-start font-medium">
        <LevelIcon level={level} className="h-4 w-4" />
        {KINDS[kind]}
      </span>
      <div className="min-w-0 space-y-1 pl-6 sm:pl-0">
        <p>{message}</p>
        {quote && (
          <blockquote className="rounded-md bg-muted px-3 py-2 break-words text-muted-foreground">
            “{quote}”
          </blockquote>
        )}
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {links.map(({ label, url }) => (
              <li key={url} className="min-w-0">
                <ExternalLink href={url} className="break-words">
                  {label}
                </ExternalLink>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export function ContributionChecks({ checks }) {
  return (
    <ul className="space-y-3">
      {checks.map((check) => (
        <ContributionCheck key={check.kind} check={check} />
      ))}
    </ul>
  );
}
