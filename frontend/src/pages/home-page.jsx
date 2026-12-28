import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Code,
  FolderSearch,
  Gauge,
  Github,
  History,
  MessageSquare,
} from 'lucide-react';
import PublicLayout from '../components/layout/public-layout';
import { Button } from '../components/ui/button';
import { cn } from '../lib/cn';

const FEATURES = [
  {
    icon: Code,
    title: '이슈와 관련된 코드 찾기',
    description:
      '이슈 내용으로 저장소의 코드를 검색하고, 부족하면 AI가 코드를 더 찾아 읽은 뒤 원인과 해결 방향을 정리합니다.',
    points: [
      '코드 이름과 의미를 함께 쓰는 검색',
      '고칠 곳의 파일과 줄 번호로 바로 이동',
      '실제 코드를 고치는 diff 제안',
    ],
    image: '/screenshot-analysis.webp',
    imageAlt: '이슈와 관련된 파일과 코드를 보여 주는 AI 분석 화면',
  },
  {
    icon: MessageSquare,
    title: '저장소에 묻고 답하기',
    description:
      '저장소의 코드와 문서에서 근거를 찾아 답합니다. 실행 방법, 기여 규칙, 기능이 구현된 위치를 물어보세요.',
    points: [
      '답변마다 참고한 파일 표시',
      '저장소별로 이어지는 대화',
      '기여 문서와 코딩 규칙 안내',
    ],
    image: '/screenshot-chat.webp',
    imageAlt: '저장소 AI 챗봇 화면',
  },
  {
    icon: BookOpen,
    title: '한국어로 읽는 README',
    description:
      '긴 영문 README를 한국어로 요약해 프로젝트의 목적과 사용 방법을 빠르게 파악할 수 있습니다.',
    points: ['README 한국어 요약', '저장소 설명 번역', '원문으로 바로 이동'],
    image: '/screenshot-overview.webp',
    imageAlt: '저장소 개요 화면',
  },
  {
    icon: FolderSearch,
    title: '저장소 한눈에 보기',
    description:
      '기여하기 전에 확인할 언어 구성, 라이선스, 열린 이슈를 한 화면에 모아 보여 줍니다.',
    points: [
      '사용 언어 비율',
      '라이선스의 허용 사항과 조건',
      '열린 이슈 검색과 고정',
    ],
    image: '/screenshot-issues.webp',
    imageAlt: '저장소 이슈 목록 화면',
  },
];

const GUIDES = [
  {
    icon: Github,
    title: 'GitHub 계정으로 로그인',
    description:
      '공개 정보만 읽습니다. 비공개 저장소에는 접근하지 않고 코드를 바꾸지도 않습니다.',
  },
  {
    icon: Gauge,
    title: '계정마다 횟수 제한',
    description:
      'AI 비용 때문에 분석과 질문 횟수, 저장소 크기를 제한합니다. 남은 횟수는 대시보드에서 볼 수 있습니다.',
  },
  {
    icon: History,
    title: '분석된 결과는 바로 보기',
    description:
      '이미 분석된 저장소와 이슈는 횟수를 쓰지 않고 저장된 결과를 볼 수 있습니다.',
  },
];

export default function HomePage() {
  return (
    <PublicLayout>
      <section className="bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 px-4 py-20 text-center text-white md:py-32 dark:from-violet-800 dark:via-purple-800 dark:to-indigo-900">
        <h1 className="mx-auto mb-6 max-w-4xl text-3xl leading-tight font-bold tracking-tight sm:text-6xl">
          GitHub 이슈를 고칠 코드,
          <span className="block text-yellow-300">AI로 더 빨리 찾으세요</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-lg leading-relaxed text-white/90">
          AIssue는 GitHub 공개 저장소를 분석해 이슈와 관련된 코드를 찾고
          저장소에 대한 질문에 답합니다. 처음 보는 오픈소스에 기여할 때 도움을
          받아보세요.
        </p>
        <div className="flex flex-col justify-center gap-4 sm:flex-row">
          <StartButton />
          <Button
            asChild
            size="lg"
            className="border border-white/40 bg-white/10 hover:bg-white/20"
          >
            <Link to="/examples">로그인 없이 예시 보기</Link>
          </Button>
        </div>
      </section>

      <section id="features" className="scroll-mt-14 bg-muted/40 px-4 py-20">
        <SectionTitle
          title="주요 기능"
          description="저장소를 한 번 분석하면 이슈, 코드, 문서를 함께 살펴볼 수 있습니다."
        />
        <div className="mx-auto max-w-6xl space-y-12">
          {FEATURES.map((feature, index) => (
            <Feature
              key={feature.title}
              isReversed={index % 2 === 1}
              {...feature}
            />
          ))}
        </div>
      </section>

      <section id="guide" className="scroll-mt-14 px-4 py-20">
        <SectionTitle
          title="이용 안내"
          description="포트폴리오로 공개한 사이트입니다."
        />
        <ul className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {GUIDES.map(({ icon: Icon, title, description }) => (
            <li key={title} className="rounded-2xl border bg-card p-6">
              <Icon className="mb-4 h-6 w-6 text-primary" />
              <h3 className="mb-2 font-semibold">{title}</h3>
              <p className="text-sm text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-gradient-to-r from-purple-700 to-indigo-800 px-4 py-16 text-center text-white">
        <h2 className="mb-6 text-3xl font-bold">
          관심 있는 저장소를 분석해보세요
        </h2>
        <StartButton />
      </section>
    </PublicLayout>
  );
}

function StartButton() {
  return (
    <Button
      asChild
      size="lg"
      className="gap-2 bg-white text-purple-700 hover:bg-white/90"
    >
      <Link to="/login">
        시작하기
        <ArrowRight className="h-4 w-4" />
      </Link>
    </Button>
  );
}

function SectionTitle({ title, description }) {
  return (
    <div className="mb-12 text-center">
      <h2 className="mb-4 text-3xl font-bold">{title}</h2>
      <p className="text-muted-foreground">{description}</p>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  description,
  points,
  image,
  imageAlt,
  isReversed,
}) {
  return (
    <article className="grid items-center overflow-hidden rounded-2xl border bg-card shadow-sm lg:grid-cols-2">
      <div className="p-6 md:p-10">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="mb-3 text-2xl font-bold">{title}</h3>
        <p className="mb-6 text-muted-foreground">{description}</p>
        <ul className="space-y-2">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-2 text-sm">
              <Check className="h-4 w-4 shrink-0 text-primary" />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div
        className={cn(
          'flex h-full items-center bg-primary/5 p-6 md:p-10',
          isReversed && 'lg:order-first',
        )}
      >
        <img
          src={image}
          alt={imageAlt}
          loading="lazy"
          className="w-full rounded-lg border shadow-md"
        />
      </div>
    </article>
  );
}
