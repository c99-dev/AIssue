import PublicLayout from './public-layout';

// 약관과 정책 문서의 공통 틀. 내용은 제목과 문단, 목록으로 받는다.
export default function PolicyLayout({ title, updatedAt, intro, sections }) {
  return (
    <PublicLayout className="px-4 py-12">
      <article className="mx-auto max-w-3xl space-y-8 leading-relaxed">
        <header className="space-y-2 border-b pb-6">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground">시행일: {updatedAt}</p>
          <p>{intro}</p>
        </header>
        {sections.map(({ heading, text, items }) => (
          <section key={heading} className="space-y-2">
            <h2 className="text-lg font-semibold">{heading}</h2>
            {text && <p>{text}</p>}
            {items && (
              <ul className="list-disc space-y-1 pl-6">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>
    </PublicLayout>
  );
}
