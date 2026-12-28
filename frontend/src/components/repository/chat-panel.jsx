import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useFetch } from '../../hooks/use-fetch';
import { cn } from '../../lib/utils';
import chatbotService from '../../services/chatbotService';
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
import UsageText from '../usage-text';

const MAX_LENGTH = 1000;

export default function ChatPanel({ repoId }) {
  const { data, error, loading, reload, setData } = useFetch(
    useCallback(() => chatbotService.getMessages(repoId), [repoId]),
  );
  const [input, setInput] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState(null);
  const [sendError, setSendError] = useState(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const scrollRef = useRef(null);

  // 새 메시지가 보이도록 대화 영역만 아래로 내린다.
  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [data, pendingQuestion]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || pendingQuestion) return;

    setInput('');
    setSendError(null);
    setPendingQuestion(question);
    try {
      const { answer, sources } = await chatbotService.ask(repoId, question);
      setData((messages) => [
        ...messages,
        { senderType: 'User', content: question },
        { senderType: 'Agent', content: answer, sources },
      ]);
    } catch (failure) {
      // 실패한 질문은 저장되지 않으므로 다시 보낼 수 있게 되돌린다.
      setInput(question);
      setSendError(failure.message);
    } finally {
      setPendingQuestion(null);
    }
  };

  const handleReset = async () => {
    await chatbotService.reset(repoId);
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
          disabled={data.length === 0 || Boolean(pendingQuestion)}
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
          className="flex h-[55dvh] min-h-72 flex-col gap-4 overflow-y-auto rounded-lg bg-muted p-4"
        >
          <Message senderType="Agent">
            이 저장소에 대해 물어보세요. 기여 방법, 실행 방법, 특정 기능이
            구현된 위치 등을 답할 수 있습니다.
          </Message>
          {data.map((message, index) => (
            <Message
              key={message.messageId ?? `new-${index}`}
              senderType={message.senderType}
              sources={message.sources}
            >
              {message.content}
            </Message>
          ))}
          {pendingQuestion && (
            <>
              <Message senderType="User">{pendingQuestion}</Message>
              <Message senderType="Agent">답변을 작성하고 있습니다...</Message>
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
          <Button
            type="submit"
            disabled={!input.trim() || Boolean(pendingQuestion)}
          >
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

function Message({ senderType, sources = [], children }) {
  const isUser = senderType === 'User';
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
            {sources.map(({ path, startLine, endLine, githubUrl }) => (
              <li key={`${path}:${startLine}`}>
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-link hover:underline"
                >
                  {path}:{startLine}-{endLine}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
