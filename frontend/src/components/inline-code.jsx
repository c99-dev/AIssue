// GitHub처럼 제목이나 한 줄 글 속의 `코드`를 코드 모양으로 바꾼다.
export default function InlineCode({ children }) {
  return children.split(/`([^`]+)`/).map((text, index) =>
    index % 2 === 1 ? (
      <code
        key={index}
        className="rounded bg-muted px-1.5 py-0.5 text-[0.9em] [overflow-wrap:anywhere]"
      >
        {text}
      </code>
    ) : (
      text
    ),
  );
}
