import { formatDateTime, formatLocation } from '../../lib/format';
import { getCodeLanguage } from '../../lib/language';
import CodeBlock from '../code-block';
import ExternalLink from '../external-link';
import MarkdownRenderer from '../markdown-renderer';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import StepList from './step-list';

export default function AnalysisResult({ analysis }) {
  const { steps } = analysis;
  return (
    <Card className="space-y-8 p-4 md:p-6">
      <TextSection title="요약">{analysis.summary}</TextSection>
      <TextSection title="댓글에서 나온 이야기">
        {analysis.discussion}
      </TextSection>
      <TextSection title="원인">{analysis.cause}</TextSection>
      <TextSection title="해결 방향">{analysis.approach}</TextSection>
      <Changes status={analysis.changeStatus} changes={analysis.changes} />
      {analysis.snippets.length > 0 && (
        <Section title="관련 코드">
          <div className="space-y-6">
            {analysis.snippets.map((snippet) => (
              <Snippet
                key={`${snippet.path}:${snippet.startLine}`}
                snippet={snippet}
              />
            ))}
          </div>
        </Section>
      )}
      <Files title="관련 파일" files={analysis.files} />
      <Files title="테스트와 예제" files={analysis.tests} />
      <TextSection title="확인 방법">{analysis.verification}</TextSection>
      {/* 결론만 보고는 믿을 수 있는지 알기 어려워 무엇을 살펴봤는지 함께 보여 준다. */}
      {steps.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            AI가 살펴본 과정 ({steps.length}단계)
          </summary>
          <div className="mt-3">
            <StepList steps={steps} />
          </div>
        </details>
      )}
      <p className="border-t pt-4 text-xs text-muted-foreground">
        {formatDateTime(analysis.analyzedAt)}에 커밋{' '}
        {analysis.commitSha.slice(0, 7)} 기준으로 분석했습니다. AI가 만든
        내용이므로 코드를 직접 확인하세요.
      </p>
    </Card>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function TextSection({ title, children }) {
  if (!children) return null;
  return (
    <Section title={title}>
      <div className="max-w-[75ch]">
        <MarkdownRenderer>{children}</MarkdownRenderer>
      </div>
    </Section>
  );
}

const CHANGE_NOTES = {
  applied:
    '분석한 커밋에 그대로 적용되는 것까지 확인했습니다. 테스트는 실행하지 않았습니다.',
  failed:
    'AI가 만든 수정안이 실제 코드에 적용되지 않아 보여 주지 않습니다. 해결 방향을 참고해 직접 고쳐 보세요.',
  none: 'AI가 고칠 코드를 확신하지 못해 수정안을 만들지 않았습니다. 해결 방향을 참고해 직접 고쳐 보세요.',
  not_allowed:
    'AI로 만든 코드를 받지 않는 프로젝트라 수정안을 만들지 않았습니다. 원인과 코드 위치를 참고해 직접 작성하세요.',
};

function Changes({ status, changes }) {
  return (
    <Section title="수정안">
      <p className="text-sm text-muted-foreground">{CHANGE_NOTES[status]}</p>
      {changes.map(({ path, diff, isSyntaxChecked }) => (
        <div key={path} className="mt-4">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-0 font-medium break-all">{path}</span>
            {isSyntaxChecked && <Badge variant="success">문법 확인함</Badge>}
          </p>
          <CodeBlock language="diff">{diff}</CodeBlock>
        </div>
      ))}
    </Section>
  );
}

function Snippet({ snippet }) {
  return (
    <div>
      <ExternalLink href={snippet.githubUrl} className="text-sm break-all">
        {formatLocation(snippet)}
      </ExternalLink>
      <CodeBlock language={getCodeLanguage(snippet.path)}>
        {snippet.code}
      </CodeBlock>
      {snippet.explanation && (
        <MarkdownRenderer>{snippet.explanation}</MarkdownRenderer>
      )}
    </div>
  );
}

function Files({ title, files }) {
  if (files.length === 0) return null;
  return (
    <Section title={title}>
      <ul className="space-y-3 text-sm">
        {files.map(({ path, reason, githubUrl }) => (
          <li key={path}>
            <ExternalLink href={githubUrl} className="break-all">
              {path}
            </ExternalLink>
            {reason && <p className="text-muted-foreground">{reason}</p>}
          </li>
        ))}
      </ul>
    </Section>
  );
}
