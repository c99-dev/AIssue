// 서버의 기본 한도(backend/config.js)와 같은 값이다.
export const PLANS = [
  {
    name: '무료 플랜',
    price: '₩0',
    description: '공개 저장소 분석과 AI 질문을 이용할 수 있습니다.',
    features: [
      '저장소 분석 월 3회',
      '이슈 분석 하루 10회',
      'AI 질문 월 100회 (하루 30회)',
    ],
    isAvailable: true,
  },
  {
    name: 'Pro 플랜',
    price: '₩10,000',
    description: '더 많은 저장소를 분석할 수 있습니다.',
    features: [
      '저장소 분석 월 30회 (하루 3회)',
      '이슈 분석 하루 10회',
      'AI 질문 하루 30회',
    ],
    isAvailable: false,
  },
];
