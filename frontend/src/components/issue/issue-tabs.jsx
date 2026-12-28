import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

// tabs는 { value, label, content } 목록이고 첫 탭을 먼저 연다. 고른 탭을 주소에 남겨
// 새로고침하거나 주소를 보내도 같은 화면을 연다.
export default function IssueTabs({ tabs }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get('tab');
  const isKnown = tabs.some((tab) => tab.value === selected);

  return (
    <Tabs
      value={isKnown ? selected : tabs[0].value}
      onValueChange={(tab) => setSearchParams({ tab }, { replace: true })}
    >
      <TabsList className="w-full">
        {tabs.map(({ value, label }) => (
          <TabsTrigger key={value} value={value} className="flex-1">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({ value, content }) => (
        <TabsContent key={value} value={value}>
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
