import PolicyLayout from '../components/layout/policy-layout';

const SECTIONS = [
  {
    heading: '1. 저장하는 정보',
    items: [
      'GitHub 로그인: 사용자 번호, 사용자 이름, 프로필 사진 주소, GitHub에 공개한 이메일(메일 알림을 제공할 때는 기본 이메일)',
      '서비스 이용: 분석한 저장소 목록, 즐겨찾기, 고정하거나 최근에 본 이슈, 챗봇 대화, 기능별 사용 횟수',
      '로그인 유지: 로그인 확인용 토큰의 해시값과 만료 시간',
      '서버 기록: 접속 시간, 요청한 주소, IP 주소',
    ],
  },
  {
    heading: '2. 이용 목적',
    text: '로그인 확인, 분석 결과와 대화 제공, 사용 한도 확인, 오류 확인에만 씁니다. 광고나 이용 행태 분석에는 쓰지 않습니다.',
  },
  {
    heading: '3. 외부 서비스로 보내는 정보',
    items: [
      'GitHub: 로그인 처리와 공개 저장소·이슈 조회',
      'Google Gemini API: 공개 저장소의 코드와 문서, 이슈 내용, 챗봇에 입력한 질문. 사용자 이름과 이메일은 보내지 않습니다.',
    ],
  },
  {
    heading: '4. 챗봇에 입력할 때 주의할 점',
    text: '질문은 답변을 만들기 위해 Google에 전달됩니다. 비밀번호, 토큰, 개인정보, 회사 내부 정보는 입력하지 마세요.',
  },
  {
    heading: '5. 보관과 삭제',
    text: '설정 화면에서 계정을 삭제하면 계정 정보, 저장소 목록, 대화를 바로 지웁니다. 다시 가입해 사용 한도를 새로 받는 일을 막기 위해 GitHub 사용자 번호와 기능별 사용 횟수는 남겨 둡니다. 공개 저장소의 분석 결과는 여러 사용자가 함께 쓰므로 개인과 연결하지 않고 남겨 둡니다.',
  },
  {
    heading: '6. 문의',
    text: '운영자의 GitHub(github.com/c99-dev)로 연락해 주세요.',
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PolicyLayout
      title="개인정보 처리방침"
      updatedAt="2026년 12월 28일"
      intro="AIssue는 개인이 운영하는 포트폴리오용 서비스입니다. 서비스에 필요한 정보만 저장합니다."
      sections={SECTIONS}
    />
  );
}
