import { request } from './api';

const pathOf = (owner, name) => `/repositories/${owner}/${name}`;

const getDetails = (owner, name) => request(pathOf(owner, name));

// 담당자도 연결된 PR도 없는 열린 이슈를 한 쪽씩 돌려준다.
async function getAvailableIssues(owner, name, { isBeginner, cursor }) {
  const query = new URLSearchParams({
    ...(isBeginner && { beginner: 'true' }),
    ...(cursor && { cursor }),
  });
  const { issues, nextCursor } = await request(
    `${pathOf(owner, name)}/issues?${query}`,
  );
  return { items: issues, nextCursor };
}

export default { getDetails, getAvailableIssues };
