import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import IssueList from '../components/issue/issue-list';
import PageHeader from '../components/page-header';
import SearchInput from '../components/search-input';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui/tabs';
import { useDebounce } from '../hooks/use-debounce';
import issueService from '../services/issue-service';

export default function IssuesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [input, setInput] = useState('');
  const search = useDebounce(input.trim());
  const tab = searchParams.get('tab') === 'recent' ? 'recent' : 'all';

  return (
    <div className="space-y-6">
      <PageHeader title="이슈" description="분석한 저장소의 이슈를 확인하세요.">
        <SearchInput
          label="이슈 검색"
          value={input}
          onChange={setInput}
          className="w-full sm:w-64"
        />
      </PageHeader>
      <Tabs
        value={tab}
        onValueChange={(value) =>
          setSearchParams({ tab: value }, { replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="all">모든 이슈</TabsTrigger>
          <TabsTrigger value="recent">최근 본 이슈</TabsTrigger>
        </TabsList>
        <TabsContent value="all">
          <IssueList
            fetchIssues={issueService.getAll}
            search={search}
            emptyTitle="이슈가 없습니다"
            emptyDescription="저장소를 분석하면 열린 이슈가 여기에 표시됩니다."
          />
        </TabsContent>
        <TabsContent value="recent">
          <IssueList
            fetchIssues={issueService.getRecent}
            search={search}
            emptyTitle="최근 본 이슈가 없습니다"
            emptyDescription="이슈를 열어 보면 여기에 표시됩니다."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
