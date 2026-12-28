import { Link } from 'react-router-dom';
import AddressForm from '../components/issue/address-form';
import RecentIssues from '../components/issue/recent-issues';
import PageHeader from '../components/page-header';
import { Card } from '../components/ui/card';
import UsageGuide from '../components/usage/usage-guide';

export default function IssuesPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="이슈 분석"
        description="맡아도 되는 이슈인지 확인하고 고칠 코드를 찾아 줍니다."
      />
      <Card className="space-y-3 p-4 md:p-6">
        <h2 className="font-semibold">GitHub 이슈 주소를 넣어 주세요</h2>
        <AddressForm />
        <p className="text-sm text-muted-foreground">
          저장소 주소를 넣으면 아직 아무도 맡지 않은 이슈를 골라 볼 수 있습니다.
          먼저 둘러보려면{' '}
          <Link to="/examples" className="text-link hover:underline">
            예시 분석
          </Link>
          을 보세요.
        </p>
      </Card>
      <UsageGuide />
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">열어 본 이슈</h2>
        <RecentIssues />
      </section>
    </div>
  );
}
