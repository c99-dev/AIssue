import PolicyLayout from '../components/layout/policy-layout';

const SECTIONS = [
  {
    heading: '1. 서비스 내용',
    text: 'GitHub 공개 저장소의 이슈에 기여할 수 있는지 확인하고, 관련 코드를 찾아 분석과 질의응답을 제공합니다. 포트폴리오로 공개한 무료 서비스이며 결제 기능은 없습니다.',
  },
  {
    heading: '2. 사용 한도',
    text: 'AI 사용 비용 때문에 계정마다 쓸 수 있는 횟수, 서비스 전체의 하루 한도, 분석할 수 있는 저장소 크기를 제한합니다. 계정의 횟수는 다시 채워지지 않으며 한도는 사정에 따라 바뀔 수 있습니다.',
  },
  {
    heading: '3. AI 결과 이용',
    text: '분석 결과와 답변은 AI가 만든 참고 자료이며 틀릴 수 있습니다. 코드에 적용하기 전에 직접 확인하고, 기여할 때는 해당 프로젝트의 AI 사용 규칙을 따라 주세요.',
  },
  {
    heading: '4. 저장소의 권리',
    text: '분석한 코드와 문서의 권리는 원저작자에게 있습니다. 코드를 쓸 때는 해당 저장소의 라이선스를 따라야 합니다.',
  },
  {
    heading: '5. 금지하는 행동',
    items: [
      '한도를 피하려고 계정을 여러 개 만들거나 자동으로 대량 요청하는 행동',
      '서비스나 다른 사용자의 이용을 방해하는 행동',
      '다른 사람의 계정을 쓰거나 권한 없이 정보에 접근하려는 행동',
    ],
  },
  {
    heading: '6. 서비스 변경과 중단',
    text: '개인이 운영하는 서비스라 예고 없이 멈추거나 끝날 수 있습니다. 중요한 내용은 따로 보관해 주세요.',
  },
];

export default function TermsOfServicePage() {
  return (
    <PolicyLayout
      title="서비스 약관"
      updatedAt="2026년 12월 29일"
      intro="AIssue를 이용할 때 적용되는 내용입니다."
      sections={SECTIONS}
    />
  );
}
