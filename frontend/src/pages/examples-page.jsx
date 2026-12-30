import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import InlineCode from '../components/inline-code';
import PageHeader from '../components/page-header';
import { EmptyState, ErrorMessage, Loading } from '../components/state-message';
import { Card } from '../components/ui/card';
import { useFetch } from '../hooks/use-fetch';
import { formatDate } from '../lib/format';
import exampleService from '../services/example-service';

export default function ExamplesPage() {
  const { data, error, loading, reload } = useFetch(exampleService.getAll);

  return (
    <div className="space-y-6">
      <PageHeader
        title="예시 분석"
        description="실제 오픈소스 이슈를 AIssue로 분석한 결과입니다. 로그인하지 않아도 볼 수 있습니다."
      />
      {loading && <Loading message="예시를 불러오는 중..." />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data?.length === 0 && (
        <EmptyState
          icon={Sparkles}
          title="아직 공개한 예시가 없습니다"
          description="로그인하면 관심 있는 이슈를 직접 분석할 수 있습니다."
        />
      )}
      <ul className="space-y-4">
        {data?.map((example) => (
          <li key={example.issueId}>
            <ExampleCard example={example} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExampleCard({ example }) {
  return (
    <Link to={`/examples/${example.issueId}`} className="block">
      <Card className="space-y-3 p-4 transition-colors hover:bg-accent md:p-6">
        <p className="text-sm text-muted-foreground">
          {example.repoFullName} #{example.githubIssueNumber}
        </p>
        <h2 className="text-lg font-semibold break-words">
          <InlineCode>{example.title}</InlineCode>
        </h2>
        <p className="line-clamp-3 text-sm text-muted-foreground">
          <InlineCode>{example.summary}</InlineCode>
        </p>
        <p className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {formatDate(example.analyzedAt)} 분석
          </span>
          <span className="flex items-center gap-1 text-link">
            분석 결과 보기
            <ArrowRight className="h-4 w-4" />
          </span>
        </p>
      </Card>
    </Link>
  );
}
