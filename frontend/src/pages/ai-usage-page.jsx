import { useCallback, useState } from 'react';
import { Activity } from 'lucide-react';
import PageHeader from '../components/page-header';
import { EmptyState, ErrorMessage, Loading } from '../components/state-message';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import DailyCostChart from '../components/usage/daily-cost-chart';
import { useFetch } from '../hooks/use-fetch';
import {
  formatDateTime,
  formatSeconds,
  formatWon,
  WON_PER_USD,
} from '../lib/format';
import adminService from '../services/admin-service';

const PERIODS = [7, 30, 90];
const FEATURES = {
  issue_analysis: '이슈 분석',
  chat: '질문',
  policy: '기여 규칙 확인',
  // 저장소를 미리 분석하던 이전 버전의 기록
  indexing: '저장소 임베딩',
  readme_summary: 'README 요약',
  translation: '설명 번역',
  code_search: '코드 검색',
};

const count = (value) => value.toLocaleString('ko-KR');

// 운영자만 볼 수 있다. 메뉴를 숨기는 것과 별개로 서버가 권한을 확인한다.
export default function AiUsagePage() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useFetch(
    useCallback(() => adminService.getAiUsage(days), [days]),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI 사용량"
        description="AI를 부른 횟수와 예상 비용을 확인하세요."
      >
        <Tabs value={days} onValueChange={setDays}>
          <TabsList>
            {PERIODS.map((period) => (
              <TabsTrigger key={period} value={period}>
                {period}일
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </PageHeader>
      {loading && <Loading message="사용량을 불러오는 중..." />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data && !error && <Usage usage={data} days={days} />}
      <p className="text-xs text-muted-foreground">
        AI 응답에 적힌 토큰 수와 2026년 12월 28일의 공식 가격으로 계산했습니다.
        1달러를 {count(WON_PER_USD)}원으로 어림한 값이라 실제 청구액과 다를 수
        있습니다.
      </p>
    </div>
  );
}

function Usage({ usage: { total, byDay, byFeature, recentTasks }, days }) {
  if (total.calls === 0) {
    return (
      <EmptyState
        icon={Activity}
        title={`최근 ${days}일 동안 AI를 부르지 않았습니다`}
        description="이슈를 분석하면 여기에 기록됩니다."
      />
    );
  }

  const cachedPercent = total.inputTokens
    ? Math.round((total.cachedTokens / total.inputTokens) * 100)
    : 0;

  return (
    <>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Figure
          label="예상 비용"
          value={formatWon(total.costUsd)}
          note={
            total.unpricedCalls > 0
              ? `가격을 모르는 호출 ${count(total.unpricedCalls)}번 제외`
              : `$${total.costUsd.toFixed(4)}`
          }
        />
        <Figure
          label="작업"
          value={count(total.tasks)}
          note={`AI 호출 ${count(total.calls)}번, 실패 ${count(total.failedCalls)}번`}
        />
        <Figure
          label="입력 토큰"
          value={count(total.inputTokens)}
          note={`${cachedPercent}%는 캐시 요금`}
        />
        <Figure
          label="출력 토큰"
          value={count(total.outputTokens)}
          note="추론 포함"
        />
      </dl>

      <Card>
        <CardHeader>
          <CardTitle>날짜별 비용</CardTitle>
        </CardHeader>
        <CardContent>
          <DailyCostChart byDay={byDay} days={days} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>기능별 사용량</CardTitle>
        </CardHeader>
        <CardContent>
          <Table
            headers={['기능', '작업', '입력', '출력', '비용', '작업당 비용']}
            rows={byFeature.map((item) => [
              FEATURES[item.feature] ?? item.feature,
              count(item.tasks),
              count(item.inputTokens),
              count(item.outputTokens),
              formatWon(item.costUsd),
              formatWon(item.costUsd / item.tasks),
            ])}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>최근 작업</CardTitle>
          <CardDescription>
            이슈와 질문의 내용은 기록하지 않습니다. 시간은 AI의 응답을 기다린
            시간의 합입니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table
            headers={['시작', '기능', '저장소', '호출', '시간', '비용']}
            rows={recentTasks.map((item) => [
              formatDateTime(item.startedAt),
              FEATURES[item.feature] ?? item.feature,
              item.repository ?? '-',
              item.failedCalls > 0
                ? `${count(item.calls)} (실패 ${count(item.failedCalls)})`
                : count(item.calls),
              formatSeconds(item.durationMs),
              formatWon(item.costUsd),
            ])}
          />
        </CardContent>
      </Card>
    </>
  );
}

function Figure({ label, value, note }) {
  return (
    <Card className="p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
      <dd className="text-xs text-muted-foreground">{note}</dd>
    </Card>
  );
}

function Table({ headers, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {headers.map((header) => (
              <th key={header} className="py-2 pr-6 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, row) => (
            <tr key={row} className="border-b last:border-0">
              {cells.map((cell, column) => (
                <td key={headers[column]} className="py-2 pr-6 tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
