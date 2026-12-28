import { useState } from 'react';
import { Code, FileText, Loader2, Search, Sparkles } from 'lucide-react';
import issueService from '../../services/issue-service';
import { formatDateTime } from '../../lib/format';
import { getCodeLanguage } from '../../lib/language';
import MarkdownRenderer from '../markdown-renderer';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import UsageText from '../usage/usage-text';

// 분석에는 사용량이 들기 때문에 화면을 열 때가 아니라 버튼을 눌렀을 때 시작한다.
export default function IssueAnalysis({ issue, onAnalyzed }) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError(null);
    try {
      onAnalyzed(
        await issueService.analyze(issue.repoId, issue.githubIssueNumber),
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (issue.analysis) return <AnalysisResult analysis={issue.analysis} />;

  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      <p className="text-sm text-muted-foreground">
        AI가 저장소에서 관련 코드를 찾아 읽고 원인과 해결 방향을 정리합니다.
      </p>
      <Button className="gap-2" onClick={handleAnalyze} disabled={isAnalyzing}>
        {isAnalyzing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        {isAnalyzing ? '코드를 찾아 읽고 있습니다...' : 'AI 분석 시작'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <UsageText kind="issue_analysis" />
    </Card>
  );
}

function AnalysisResult({ analysis }) {
  return (
    <Card className="space-y-8 p-4 md:p-6">
      <Section title="요약">
        <MarkdownRenderer>{analysis.summary}</MarkdownRenderer>
      </Section>
      <Section title="관련 파일">
        {analysis.relatedFiles.length === 0 && (
          <p className="text-sm text-muted-foreground">
            관련 파일을 찾지 못했습니다.
          </p>
        )}
        <ul className="space-y-2">
          {analysis.relatedFiles.map(({ path, reason, githubUrl }) => (
            <li
              key={path}
              className="flex items-start gap-2 rounded-md border bg-muted/30 p-2 text-sm"
            >
              <Code className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <FileLink href={githubUrl}>{path}</FileLink>
                {reason && <p className="text-muted-foreground">{reason}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="관련 코드">
        {analysis.codeSnippets.length === 0 && (
          <p className="text-sm text-muted-foreground">
            관련 코드를 찾지 못했습니다.
          </p>
        )}
        <div className="space-y-6">
          {analysis.codeSnippets.map((snippet) => (
            <Snippet
              key={`${snippet.path}:${snippet.startLine}`}
              snippet={snippet}
            />
          ))}
        </div>
      </Section>
      <Section title="해결 제안">
        <MarkdownRenderer>{analysis.solution}</MarkdownRenderer>
      </Section>
      {analysis.steps.length > 0 && <Steps steps={analysis.steps} />}
      <p className="border-t pt-4 text-xs text-muted-foreground">
        {formatDateTime(analysis.analyzedAt)}에 커밋{' '}
        {analysis.commitSha.slice(0, 7)} 기준으로 분석했습니다. AI가 만든
        내용이므로 코드를 직접 확인하세요.
      </p>
    </Card>
  );
}

function Snippet({ snippet }) {
  // 코드 안에 ```가 있어도 블록이 끊기지 않게 더 긴 구분자를 쓴다.
  const longest = Math.max(
    2,
    ...(snippet.code.match(/`+/g) ?? []).map((s) => s.length),
  );
  const fence = '`'.repeat(longest + 1);

  return (
    <div>
      <p className="text-sm">
        <FileLink href={snippet.githubUrl}>
          {snippet.path}:{snippet.startLine}-{snippet.endLine}
        </FileLink>
      </p>
      <div className="[&_pre]:max-h-96">
        <MarkdownRenderer>
          {`${fence}${getCodeLanguage(snippet.path)}\n${snippet.code}\n${fence}`}
        </MarkdownRenderer>
      </div>
      {snippet.explanation && (
        <div className="text-muted-foreground">
          <MarkdownRenderer>{snippet.explanation}</MarkdownRenderer>
        </div>
      )}
    </div>
  );
}

// 결론만 보고는 믿을 수 있는지 알기 어려워 무엇을 찾고 읽었는지 함께 보여 준다.
function Steps({ steps }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium">
        AI가 살펴본 과정 ({steps.length}단계)
      </summary>
      <ol className="mt-3 space-y-2 text-muted-foreground">
        {steps.map(({ type, target }, index) => {
          const Icon = type === 'search' ? Search : FileText;
          return (
            // 같은 파일을 두 번 읽을 수 있어 순서를 key로 쓴다.
            <li key={index} className="flex items-start gap-2">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0 break-words">
                {type === 'search' ? '검색' : '읽기'}: {target}
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-3 font-medium">{title}</h2>
      {children}
    </section>
  );
}

function FileLink({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="min-w-0 break-all text-link hover:underline"
    >
      {children}
    </a>
  );
}
