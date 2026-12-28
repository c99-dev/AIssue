import { useState } from 'react';
import { Code, Loader2, Sparkles } from 'lucide-react';
import issueService from '../../services/issueService';
import { formatDateTime } from '../../utils/format';
import { getCodeLanguage } from '../../utils/language';
import MarkdownRenderer from '../markdown-renderer';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import UsageText from '../usage-text';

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

  if (issue.aiAnalysis) return <AnalysisResult analysis={issue.aiAnalysis} />;

  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      <p className="text-sm text-muted-foreground">
        이슈와 관련된 코드를 저장소에서 찾아 원인과 해결 방향을 정리합니다.
      </p>
      <Button className="gap-2" onClick={handleAnalyze} disabled={isAnalyzing}>
        {isAnalyzing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        {isAnalyzing ? '관련 코드를 찾고 있습니다...' : 'AI 분석 시작'}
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
          {analysis.relatedFiles.map(({ path, githubUrl, relevance }) => (
            <li
              key={path}
              className="flex items-center gap-2 rounded-md border bg-muted/30 p-2 text-sm"
            >
              <Code className="h-4 w-4 shrink-0 text-muted-foreground" />
              <FileLink href={githubUrl}>{path}</FileLink>
              <Similarity value={relevance} />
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
              key={`${snippet.file}:${snippet.startLine}`}
              snippet={snippet}
            />
          ))}
        </div>
      </Section>
      <Section title="해결 제안">
        <MarkdownRenderer>{analysis.suggestion}</MarkdownRenderer>
      </Section>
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
      <div className="flex items-center gap-2 text-sm">
        <FileLink href={snippet.githubUrl}>
          {snippet.file}:{snippet.startLine}-{snippet.endLine}
        </FileLink>
        <Similarity value={snippet.relevance} />
      </div>
      <div className="[&_pre]:max-h-96">
        <MarkdownRenderer>
          {`${fence}${getCodeLanguage(snippet.file)}\n${snippet.code}\n${fence}`}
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
      className="min-w-0 flex-1 break-all text-link hover:underline"
    >
      {children}
    </a>
  );
}

function Similarity({ value }) {
  return (
    <span className="shrink-0 text-xs text-muted-foreground">
      유사도 {value.toFixed(1)}%
    </span>
  );
}
