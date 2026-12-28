import { request, requestStream } from './api';

const PAGE_SIZE = 20;

// GitHub에서 지금 내용을 읽어 온다. 저장된 분석이 있으면 함께 온다.
const open = (owner, name, issueNumber) =>
  request(`/repositories/${owner}/${name}/issues/${issueNumber}`);

// 열어 본 이슈를 한 쪽씩 돌려준다.
async function getRecent(cursor) {
  const offset = cursor ?? 0;
  const items = await request(
    `/issues/recent?limit=${PAGE_SIZE}&offset=${offset}`,
  );
  return {
    items,
    nextCursor: items.length === PAGE_SIZE ? offset + PAGE_SIZE : null,
  };
}

const updatePin = (issueId, isPinned) =>
  request(`/issues/${issueId}/pin`, { method: 'PATCH', body: { isPinned } });

// 분석하는 동안 progress와 step 이벤트를 onEvent로 넘긴다.
async function analyze(issueId, { isRedo }, onEvent) {
  const { analysis } = await requestStream(
    `/issues/${issueId}/analysis`,
    { method: 'POST', body: { isRedo } },
    onEvent,
  );
  return analysis;
}

export default { open, getRecent, updatePin, analyze };
