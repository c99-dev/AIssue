import { Link } from 'react-router-dom';
import { Check, FileDiff, Github, MessageSquare, Search } from 'lucide-react';
import {
  AvailableIssuesPanel,
  CausePanel,
  ChangePanel,
  ContributionPanel,
  QuestionPanel,
} from '../components/home/example-panels';
import PageLayout from '../components/layout/page-layout';
import { Button } from '../components/ui/button';

const FEATURES = [
  {
    icon: Search,
    title: '원인과 고칠 코드 찾기',
    description:
      '이슈와 댓글을 읽고 저장소의 코드를 검색합니다. 부족하면 AI가 코드를 더 찾아 읽은 뒤 원인과 해결 방향을 정리합니다.',
    points: [
      '고칠 곳의 파일과 줄 번호로 바로 이동',
      '댓글에서 관리자가 정한 방향 반영',
      'AI가 무엇을 찾고 읽었는지 공개',
    ],
    panel: <CausePanel />,
  },
  {
    icon: FileDiff,
    title: '실제 코드에 적용되는 수정안',
    description:
      'AI가 쓴 수정안을 분석한 커밋의 코드에 적용해 봅니다. 적용되지 않으면 AI에게 다시 고치게 하고, 끝내 안 되면 보여 주지 않습니다.',
    points: [
      '그대로 적용할 수 있는 diff',
      '기존 동작을 깨뜨리지 않는지 AI가 한 번 더 점검',
      'AI 코드를 받지 않는 프로젝트에는 만들지 않음',
    ],
    panel: <ChangePanel />,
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
    panel: <QuestionPanel />,
  },
];

const GUIDES = [
  {
    title: 'GitHub 계정으로 로그인',
    description:
      '공개 정보만 읽습니다. 비공개 저장소에는 접근하지 않고 코드를 바꾸거나 PR을 올리지도 않습니다.',
  },
  {
    title: '계정마다 횟수 제한',
    description:
      'AI 비용 때문에 분석과 질문 횟수, 저장소 크기를 제한합니다. 남은 횟수는 로그인한 뒤 첫 화면에서 볼 수 있습니다.',
  },
  {
    title: '분석된 결과는 바로 보기',
    description:
      '다른 사용자가 이미 분석한 이슈는 횟수를 쓰지 않고 저장된 결과를 볼 수 있습니다.',
  },
];

const CONTAINER = 'mx-auto max-w-6xl px-4 md:px-8';

export default function HomePage() {
  return (
    <PageLayout>
      <section className="bg-brand text-brand-foreground">
        <div
          className={`${CONTAINER} grid gap-10 pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14 lg:pt-20`}
        >
          <div className="lg:pt-6 lg:pb-14">
            <h1 className="text-4xl leading-[1.2] font-extrabold tracking-[-0.03em] sm:text-5xl xl:text-6xl xl:leading-[1.15]">
              이슈 주소 하나로
              <br />
              맡아도 되는지부터
              <br />
              수정안까지
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-brand-foreground/85">
              GitHub 이슈 주소를 넣으면 기여해도 되는 이슈인지 확인하고, 원인과
              고칠 코드를 찾아 수정안까지 정리합니다. 처음 보는 오픈소스에
              기여할 때 도움을 받아보세요.
            </p>
            <Actions className="mt-8" />
          </div>
          {/* 이 이슈의 분석이 다음 구역으로 이어지므로 경계에 걸쳐 놓는다. */}
          <div className="-mb-16 lg:self-end">
            <ContributionPanel />
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-14 pt-32 pb-24 lg:pt-40">
        <div className={CONTAINER}>
          <SectionTitle title="맡기로 했다면, 고칠 곳을 찾습니다">
            위의 Pillow 이슈를 AIssue로 이어서 분석한 실제 결과입니다. 2026년
            12월 31일에 분석했습니다.
          </SectionTitle>
          <ol className="mt-14 space-y-16 lg:space-y-24">
            {FEATURES.map((feature) => (
              <Feature key={feature.title} {...feature} />
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y bg-muted/50 py-20 dark:bg-transparent lg:py-24">
        <div
          className={`${CONTAINER} grid items-center gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14`}
        >
          <div className="order-last lg:order-first">
            <AvailableIssuesPanel />
          </div>
          <SectionTitle title="맡을 이슈를 아직 못 정했다면">
            저장소 주소를 넣으세요. 담당자도 연결된 PR도 없는 열린 이슈만 모아
            보여 줍니다. 처음 기여하기 좋은 이슈만 따로 볼 수도 있습니다.
          </SectionTitle>
        </div>
      </section>

      <section id="guide" className="scroll-mt-14 py-20 lg:py-24">
        <div className={CONTAINER}>
          <SectionTitle title="이용 안내">
            포트폴리오로 공개한 사이트입니다.
          </SectionTitle>
          <dl className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {GUIDES.map(({ title, description }) => (
              <div key={title} className="border-t pt-5">
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-brand text-brand-foreground">
        <div
          className={`${CONTAINER} flex flex-col gap-6 py-14 lg:flex-row lg:items-center lg:justify-between`}
        >
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            관심 있는 이슈를 분석해보세요
          </h2>
          <Actions />
        </div>
      </section>
    </PageLayout>
  );
}

function Actions({ className = '' }) {
  return (
    <div className={`flex flex-col gap-3 sm:flex-row ${className}`}>
      <Button
        asChild
        size="lg"
        className="gap-2 bg-white px-6 text-violet-800 hover:bg-white/90"
      >
        <Link to="/login">
          <Github className="h-4 w-4" />
          GitHub로 시작하기
        </Link>
      </Button>
      <Button
        asChild
        size="lg"
        variant="outline"
        className="border-brand-foreground/40 px-6 hover:bg-brand-foreground/10"
      >
        <Link to="/examples">로그인 없이 예시 보기</Link>
      </Button>
    </div>
  );
}

function SectionTitle({ title, children }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-3xl font-bold tracking-tight text-balance">
        {title}
      </h2>
      <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">
        {children}
      </p>
    </div>
  );
}

// 설명은 오른쪽 결과를 읽는 동안 따라 내려가고, 단계 사이는 선으로 잇는다.
function Feature({ icon: Icon, title, description, points, panel }) {
  return (
    <li className="relative grid gap-6 before:absolute before:top-0 before:-bottom-24 before:left-5 before:hidden before:w-px before:bg-border last:before:content-none lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:before:block">
      <div className="relative flex gap-4 lg:sticky lg:top-24 lg:gap-6 lg:self-start">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-card text-link">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h3 className="pt-1 text-xl font-bold tracking-tight">{title}</h3>
          <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">
            {description}
          </p>
          <ul className="mt-5 space-y-2">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-link"
                  aria-hidden
                />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="min-w-0">{panel}</div>
    </li>
  );
}
