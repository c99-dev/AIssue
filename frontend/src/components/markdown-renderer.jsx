import { useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { Button } from './ui/button';

// 이슈 본문과 README에는 누구나 HTML을 넣을 수 있어 허용한 태그만 남긴다.
// 코드 강조는 정화한 뒤에 적용해야 색상 클래스가 지워지지 않는다.
const REHYPE_PLUGINS = [rehypeRaw, rehypeSanitize, rehypeHighlight];
const REMARK_PLUGINS = [remarkGfm];
const COMPONENTS = { pre: CodeBlock, a: ExternalLink };

export default function MarkdownRenderer({ children }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={COMPONENTS}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

function CodeBlock({ node, children, ...props }) {
  const codeRef = useRef(null);
  const [isCopied, setIsCopied] = useState(false);
  const language = node.children[0]?.properties?.className
    ?.find((name) => name.startsWith('language-'))
    ?.replace('language-', '');

  const copy = async () => {
    await navigator.clipboard.writeText(codeRef.current.textContent);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="my-3 overflow-hidden rounded-lg border">
      <div className="flex items-center justify-between border-b bg-muted px-3 py-1 text-xs font-medium">
        {language ?? '코드'}
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label={isCopied ? '복사했습니다' : '코드 복사'}
          onClick={copy}
        >
          {isCopied ? (
            <Check className="h-3 w-3" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </Button>
      </div>
      <pre ref={codeRef} {...props}>
        {children}
      </pre>
    </div>
  );
}

function ExternalLink({ node, children, ...props }) {
  return (
    <a {...props} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}
