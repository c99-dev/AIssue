import { toErrorResponse } from '../middlewares/errorHandler.js';

// 작업하는 과정을 한 줄에 JSON 하나씩 나눠 보낸다. 화면을 닫아도 작업은 끝까지 한다.
// work가 돌려준 값은 마지막에 done 이벤트로 보낸다.
export async function streamEvents(req, res, work) {
  const send = (event) => {
    if (!res.headersSent) {
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson',
        'Cache-Control': 'no-cache',
        // nginx가 응답을 모아 두지 않고 바로 보내게 한다.
        'X-Accel-Buffering': 'no',
      });
    }
    if (!res.destroyed) res.write(`${JSON.stringify(event)}\n`);
  };

  try {
    send({ type: 'done', ...(await work(send)) });
  } catch (error) {
    // 보내기 시작한 뒤에는 상태 코드를 바꿀 수 없어 오류도 이벤트로 알린다.
    if (!res.headersSent) throw error;
    const { message, errorType } = toErrorResponse(error, req);
    send({ type: 'error', message, errorType });
  }
  res.end();
}
