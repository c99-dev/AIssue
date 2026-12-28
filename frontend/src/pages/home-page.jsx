import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  Code,
  FileDiff,
  Gauge,
  Github,
  History,
  MessageSquare,
} from 'lucide-react';
import PageLayout from '../components/layout/page-layout';
import { Button } from '../components/ui/button';
import { cn } from '../lib/cn';

const FEATURES = [
  {
    icon: ClipboardCheck,
    title: '맡아도 되는 이슈인지 먼저 확인',
    description:
      '고쳐서 올렸는데 이미 다른 PR이 있거나 받지 않는 기여였던 일을 막습니다. GitHub과 프로젝트의 기여 문서에서 확인하고 근거를 함께 보여 줍니다.',
    points: [
      '이슈를 고치는 PR과 담당자',
      'AI로 만든 기여를 받는지와 그 원문',
      '아직 아무도 맡지 않은 이슈 목록',
    ],
    image: '/screenshot-contribution.webp',
    imageAlt: '이슈에 기여해도 되는지 확인한 화면',
  },
  {
    icon: Code,
    title: '원인과 고칠 코드 찾기',
    description:
      '이슈와 댓글을 읽고 저장소의 코드를 검색합니다. 부족하면 AI가 코드를 더 찾아 읽은 뒤 원인과 해결 방향을 정리합니다.',
    points: [
      '고칠 곳의 파일과 줄 번호로 바로 이동',
      '댓글에서 관리자가 정한 방향 반영',
      'AI가 무엇을 찾고 읽었는지 공개',
    ],
    image: '/screenshot-analysis.webp',
    imageAlt: '이슈의 원인과 관련 코드를 보여 주는 분석 화면',
  },
  {
    icon: FileDiff,
    title: '실제 코드에 적용되는 수정안',
    description:
      'AI가 쓴 수정안을 분석한 커밋의 코드에 적용해 봅니다. 적용되지 않으면 AI에게 다시 고치게 하고, 끝내 안 되면 보여 주지 않습니다.',
    points: [
      '그대로 적용할 수 있는 diff',
      '적용한 뒤 문법 확인',
      'AI 코드를 받지 않는 프로젝트에는 만들지 않음',
    ],
    image: '/screenshot-changes.webp',
    imageAlt: '이슈를 고치는 수정안 diff 화면',
  },
  {
    icon: MessageSquare,
    title: '분석 결과에 이어서 질문',
    description:
      '분석한 코드에 대해 더 물어볼 수 있습니다. 답할 때마다 코드를 다시 찾아 읽고 근거가 된 위치를 알려 줍니다.',
    points: [
      '답변마다 참고한 파일과 줄 번호 표시',
      '분석 결과와 같은 커밋의 코드로 답변',
      '이슈마다 이어지는 대화',
    ],
    image: '/screenshot-chat.webp',
    imageAlt: '분석한 이슈에 대해 질문하고 답변을 받은 화면',
  },
];

const GUIDES = [
  {
    icon: Github,
    title: 'GitHub 계정으로 로그인',
    description:
      '공개 정보만 읽습니다. 비공개 저장소에는 접근하지 않고 코드를 바꾸거나 PR을 올리지도 않습니다.',
  },
  {
    icon: Gauge,
    title: '계정마다 횟수 제한',
    description:
      'AI 비용 때문에 분석과 질문 횟수, 저장소 크기를 제한합니다. 남은 횟수는 로그인한 뒤 첫 화면에서 볼 수 있습니다.',
  },
  {
    icon: History,
    title: '분석된 결과는 바로 보기',
    description:
      '다른 사용자가 이미 분석한 이슈는 횟수를 쓰지 않고 저장된 결과를 볼 수 있습니다.',
  },
];

export default function HomePage() {
  return (
    <PageLayout>
      <section className="bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 px-4 py-20 text-center text-white md:py-32 dark:from-violet-800 dark:via-purple-800 dark:to-indigo-900">
        <h1 className="mx-auto mb-6 max-w-4xl text-3xl leading-tight font-bold tracking-tight sm:text-6xl">
          GitHub 이슈를 고칠 코드,
          <span className="block text-yellow-300">AI로 더 빨리 찾으세요</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-lg leading-relaxed text-white/90">
          이슈 주소를 넣으면 맡아도 되는 이슈인지 확인하고, 원인과 고칠 코드를
          찾아 수정안까지 정리합니다. 처음 보는 오픈소스에 기여할 때 도움을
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
          description="이슈 주소 하나로 기여하기 전에 알아야 할 것을 차례로 확인합니다."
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
          관심 있는 이슈를 분석해보세요
        </h2>
        <StartButton />
      </section>
    </PageLayout>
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
