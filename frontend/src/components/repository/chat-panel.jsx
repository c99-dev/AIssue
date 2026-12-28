import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { useFetch } from '../../hooks/use-fetch';
import { cn } from '../../lib/cn';
import { formatLocation } from '../../lib/format';
import chatService from '../../services/chat-service';
import ConfirmDialog from '../confirm-dialog';
import MarkdownRenderer from '../markdown-renderer';
import { ErrorMessage, Loading } from '../state-message';
import { Button } from '../ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { Input } from '../ui/input';
import UsageText from '../usage/usage-text';

const MAX_LENGTH = 1000;
// 맨 아래에서 이만큼 안에 있으면 답변을 따라 내려간다.
const FOLLOW_DISTANCE = 40;

const describeStep = ({ type, target }) =>
  type === 'search'
    ? `코드에서 찾고 있습니다: ${target}`
    : `코드를 읽고 있습니다: ${target}`;

export default function ChatPanel({ repoId }) {
  const { data, error, loading, reload, setData } = useFetch(
    useCallback(() => chatService.getMessages(repoId), [repoId]),
  );
  const [input, setInput] = useState('');
  // 답변을 받고 있는 질문과 지금까지 받은 내용
  const [pending, setPending] = useState(null);
  const [sendError, setSendError] = useState(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const scrollRef = useRef(null);
  const isFollowing = useRef(true);

  // 답변을 따라 대화 영역만 아래로 내린다. 위로 올려 읽고 있으면 그대로 둔다.
  useEffect(() => {
    const element = scrollRef.current;
    if (element && isFollowing.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [data, pending]);

  const handleScroll = ({ currentTarget }) => {
    const { scrollHeight, scrollTop, clientHeight } = currentTarget;
    isFollowing.current =
      scrollHeight - scrollTop - clientHeight < FOLLOW_DISTANCE;
  };

  const handleEvent = ({ type, text, step }) =>
    setPending((current) =>
      type === 'text'
        ? { ...current, answer: current.answer + text }
        : // 코드를 더 찾기 전에 쓴 글은 답변이 아니므로 지운다.
          { ...current, answer: '', status: describeStep(step) },
    );

  const handleSubmit = async (event) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || pending) return;

    setInput('');
    setSendError(null);
    isFollowing.current = true;
    setPending({
      question,
      answer: '',
      status: '관련 코드를 찾고 있습니다...',
    });
    try {
      const { answer, sources } = await chatService.ask(
        repoId,
        question,
        handleEvent,
      );
      setData((messages) => [
        ...messages,
        { role: 'user', content: question },
        { role: 'assistant', content: answer, sources },
      ]);
    } catch (failure) {
      // 실패한 질문은 저장되지 않으므로 다시 보낼 수 있게 되돌린다.
      setInput(question);
      setSendError(failure.message);
    } finally {
      setPending(null);
    }
  };

  const handleReset = async () => {
    await chatService.reset(repoId);
    setData(() => []);
  };

  if (loading) return <Loading message="대화를 불러오는 중..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle className="text-xl">저장소 AI 챗봇</CardTitle>
          <CardDescription>
            저장소의 코드와 문서를 검색해 답하고 근거가 된 파일을 알려 줍니다.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 gap-2 self-start"
          disabled={data.length === 0 || Boolean(pending)}
          onClick={() => setIsResetOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
          대화 초기화
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          ref={scrollRef}
          aria-live="polite"
          // 답변을 쓰는 동안 화면 낭독기가 조각마다 읽지 않게 한다.
          aria-busy={Boolean(pending)}
          onScroll={handleScroll}
          className="flex h-[55dvh] min-h-72 flex-col gap-4 overflow-y-auto rounded-lg bg-muted p-4"
        >
          <Message role="assistant">
            이 저장소에 대해 물어보세요. 기여 방법, 실행 방법, 특정 기능이
            구현된 위치 등을 답할 수 있습니다.
          </Message>
          {data.map((message, index) => (
            <Message
              key={message.messageId ?? `new-${index}`}
              role={message.role}
              sources={message.sources}
            >
              {message.content}
            </Message>
          ))}
          {pending && (
            <>
              <Message role="user">{pending.question}</Message>
              {pending.answer ? (
                <Message role="assistant">{pending.answer}</Message>
              ) : (
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
                  <span className="min-w-0 break-words">{pending.status}</span>
                </p>
              )}
            </>
          )}
        </div>
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            aria-label="질문"
            placeholder="질문을 입력하세요."
            maxLength={MAX_LENGTH}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <Button type="submit" disabled={!input.trim() || Boolean(pending)}>
            전송
          </Button>
        </form>
        {sendError && (
          <p role="alert" className="text-sm text-destructive">
            {sendError}
          </p>
        )}
        <UsageText kind="chat_message" refreshKey={data.length} />
      </CardContent>
      <ConfirmDialog
        open={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        title="대화 초기화"
        description="이 저장소에서 나눈 대화를 모두 지웁니다."
        confirmLabel="초기화"
        onConfirm={handleReset}
      />
    </Card>
  );
}

function Message({ role, sources = [], children }) {
  const isUser = role === 'user';
  return (
    <div
      className={cn(
        'max-w-[85%] rounded-lg p-3 text-sm',
        isUser
          ? 'self-end bg-primary text-primary-foreground whitespace-pre-wrap'
          : 'self-start bg-card text-card-foreground',
      )}
    >
      {isUser ? children : <MarkdownRenderer>{children}</MarkdownRenderer>}
      {sources.length > 0 && (
        <div className="mt-3 border-t pt-2 text-xs">
          <p className="mb-1 font-medium">참고한 코드</p>
          <ul className="space-y-1">
            {sources.map((source) => (
              <li key={formatLocation(source)}>
                <a
                  href={source.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-link hover:underline"
                >
                  {formatLocation(source)}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
