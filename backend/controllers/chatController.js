import { toErrorResponse } from '../middlewares/errorHandler.js';
import chatService from '../services/chatService.js';
import { parseId, parseText } from '../utils/validators.js';

const MAX_QUESTION_LENGTH = 1000;

const parseRepoId = (req) => parseId(req.params.repoId, '저장소 ID');

async function getMessages(req, res) {
  res.json({ data: await chatService.getMessages(req.user.userId, parseRepoId(req)) });
}

// 답변을 한 줄에 JSON 하나씩 나눠 보낸다. 화면을 닫아도 답변은 끝까지 받아 저장한다.
async function ask(req, res) {
  const question = parseText(req.body?.question, '질문', MAX_QUESTION_LENGTH);
  const send = (event) => {
    if (!res.headersSent) {
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson',
        'Cache-Control': 'no-cache',
        // nginx가 답변을 모아 두지 않고 바로 보내게 한다.
        'X-Accel-Buffering': 'no',
      });
    }
    if (!res.destroyed) res.write(`${JSON.stringify(event)}\n`);
  };

  try {
    const answer = await chatService.ask({
      userId: req.user.userId,
      repoId: parseRepoId(req),
      question,
      onEvent: send,
    });
    send({ type: 'done', ...answer });
  } catch (error) {
    // 보내기 시작한 뒤에는 상태 코드를 바꿀 수 없어 오류도 이벤트로 알린다.
    if (!res.headersSent) throw error;
    const { message, errorType } = toErrorResponse(error, req);
    send({ type: 'error', message, errorType });
  }
  res.end();
}

async function reset(req, res) {
  await chatService.reset(req.user.userId, parseRepoId(req));
  res.sendStatus(204);
}

export default { getMessages, ask, reset };
