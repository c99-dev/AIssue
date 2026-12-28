import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import IssueAnalysis from './issue-analysis';
import IssueContent from './issue-content';

const TABS = { content: '이슈 내용', analysis: 'AI 분석' };

// 고른 탭을 주소에 남겨 새로고침하거나 주소를 보내도 같은 화면을 연다.
export default function IssueTabs({ issue, defaultTab, onAnalyzed }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get('tab');

  return (
    <Tabs
      value={selected in TABS ? selected : defaultTab}
      onValueChange={(tab) => setSearchParams({ tab }, { replace: true })}
    >
      <TabsList className="w-full">
        {Object.entries(TABS).map(([value, label]) => (
          <TabsTrigger key={value} value={value} className="flex-1">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="content">
        <IssueContent issue={issue} />
      </TabsContent>
      <TabsContent value="analysis">
        <IssueAnalysis issue={issue} onAnalyzed={onAnalyzed} />
      </TabsContent>
    </Tabs>
  );
}
