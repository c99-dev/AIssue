import { ExternalLink } from 'lucide-react';
import { formatDateTime } from '../../utils/format';
import MarkdownRenderer from '../markdown-renderer';
import { Button } from '../ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import LanguageChart from './language-chart';
import LicenseInfo from './license-info';

export default function RepositoryOverview({ repository }) {
  const fileUrl = (path) =>
    path && `${repository.htmlUrl}/blob/${repository.defaultBranch}/${path}`;
  const readmeUrl = fileUrl(repository.readmeFilename);
  const details = [
    ['열린 이슈', `${repository.issueTotalCount.toLocaleString()}개`],
    ['열린 PR', `${repository.prTotalCount.toLocaleString()}개`],
    ['마지막 분석', formatDateTime(repository.lastAnalyzedAt)],
    ['분석한 커밋', repository.analyzedCommitSha?.slice(0, 7) ?? '정보 없음'],
  ];

  return (
    <div className="grid items-start gap-4 md:grid-cols-3">
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle className="text-xl">README 요약</CardTitle>
          <CardDescription>
            AI가 저장소의 README를 한국어로 요약했습니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <MarkdownRenderer>
            {repository.readmeSummaryGpt ??
              repository.description ??
              '요약할 README가 없습니다.'}
          </MarkdownRenderer>
          {readmeUrl && (
            <Button variant="outline" size="sm" className="gap-1" asChild>
              <a href={readmeUrl} target="_blank" rel="noopener noreferrer">
                전체 README 보기
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>저장소 정보</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <dl className="space-y-2 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right">{value}</dd>
              </div>
            ))}
          </dl>
          <section>
            <h3 className="mb-2 text-sm font-medium">사용 언어</h3>
            <LanguageChart languages={repository.languages} />
          </section>
          <section>
            <h3 className="mb-2 text-sm font-medium">라이선스</h3>
            <LicenseInfo
              license={repository.license}
              fileUrl={fileUrl(repository.licenseFilename)}
            />
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
