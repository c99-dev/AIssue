import MarkdownRenderer from './markdown-renderer';

// 강조와 복사 버튼은 마크다운의 코드 블록과 같이 쓴다.
export default function CodeBlock({ language, children }) {
  // 코드 안에 ```가 있어도 블록이 끊기지 않게 더 긴 구분자를 쓴다.
  const longest = Math.max(
    2,
    ...(children.match(/`+/g) ?? []).map((ticks) => ticks.length),
  );
  const fence = '`'.repeat(longest + 1);
  return (
    <div className="[&_pre]:max-h-[32rem]">
      <MarkdownRenderer>
        {`${fence}${language}\n${children.replace(/\n$/, '')}\n${fence}`}
      </MarkdownRenderer>
    </div>
  );
}
