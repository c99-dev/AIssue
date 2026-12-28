import emailService from './emailService.js';

const KEEP_ALIVE_MS = 15_000;

// 사용자별로 열린 브라우저 연결. 탭을 여러 개 열 수 있어 묶음으로 둔다.
const connections = new Map();

function connect(userId, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    // nginx가 이벤트를 모아 두지 않고 바로 보내게 한다.
    'X-Accel-Buffering': 'no',
  });
  res.write(format({ type: 'connected' }));

  if (!connections.has(userId)) connections.set(userId, new Set());
  connections.get(userId).add(res);

  const keepAlive = setInterval(() => res.write(': keep-alive\n\n'), KEEP_ALIVE_MS);
  res.on('close', () => {
    clearInterval(keepAlive);
    const opened = connections.get(userId);
    opened?.delete(res);
    if (opened?.size === 0) connections.delete(userId);
  });
}

function format(data) {
  return `data: ${JSON.stringify(data)}\n\n`;
}

function push(userId, data) {
  for (const res of connections.get(userId) ?? []) {
    res.write(format(data));
  }
}

// 분석이 끝났음을 브라우저와 메일로 알린다. 알림 실패는 분석 결과에 영향을 주지 않는다.
async function notifyAnalysisResult(userIds, { repoId, repoName, succeeded }) {
  const event = {
    type: succeeded ? 'analysis_complete' : 'analysis_failed',
    title: succeeded ? '분석 완료' : '분석 실패',
    message: `${repoName} 저장소 분석이 ${succeeded ? '완료되었습니다.' : '실패했습니다.'}`,
    repoId,
    repoName,
  };
  for (const userId of userIds) push(userId, event);

  const results = await Promise.allSettled(
    userIds.map((userId) =>
      emailService.sendAnalysisResult(userId, { repoName, succeeded })
    )
  );
  for (const { reason } of results.filter((item) => item.status === 'rejected')) {
    console.error('메일 알림 실패:', reason.message);
  }
}

function closeAll() {
  for (const opened of connections.values()) {
    for (const res of opened) res.end();
  }
}

export default { connect, notifyAnalysisResult, closeAll };
