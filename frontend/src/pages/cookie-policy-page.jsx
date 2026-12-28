import PolicyLayout from '../components/layout/policy-layout';

const SECTIONS = [
  {
    heading: '1. 사용하는 쿠키',
    text: '로그인에 꼭 필요한 쿠키만 씁니다. 화면의 스크립트에서는 읽을 수 없습니다.',
    items: [
      '로그인 유지 쿠키: 다시 방문했을 때 로그인 상태를 확인합니다. 7일 뒤 만료됩니다.',
      'GitHub 연결 쿠키: 로그아웃하거나 연동을 해제할 때 GitHub 접근 권한을 취소하는 데 씁니다.',
      '로그인 확인 쿠키: 로그인하는 동안 요청이 위조되지 않았는지 확인하고 바로 지웁니다.',
    ],
  },
  {
    heading: '2. 브라우저 저장소',
    text: '화면 테마, 사이드바 상태, 브라우저 알림 설정, 로그인한 적이 있는지를 이 브라우저에 저장합니다.',
  },
  {
    heading: '3. 쓰지 않는 것',
    text: '광고 쿠키와 방문 분석 도구는 쓰지 않습니다.',
  },
  {
    heading: '4. 쿠키를 막으면',
    text: '브라우저에서 쿠키를 막으면 로그인할 수 없습니다. 로그인하지 않고 볼 수 있는 화면은 그대로 이용할 수 있습니다.',
  },
];

export default function CookiePolicyPage() {
  return (
    <PolicyLayout
      title="쿠키 정책"
      updatedAt="2026년 12월 28일"
      intro="AIssue가 브라우저에 저장하는 정보를 안내합니다."
      sections={SECTIONS}
    />
  );
}
