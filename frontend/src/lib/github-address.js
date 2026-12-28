const ADDRESS =
  /^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z\d-]+)\/([\w.-]+?)(?:\.git)?(?:\/issues(?:\/(\d+))?)?\/?(?:[?#].*)?$/i;

// GitHub 저장소나 이슈의 주소를 이 서비스의 화면 주소로 바꾼다. 다른 주소면 null이다.
export function toPagePath(address) {
  const [, owner, name, issueNumber] = address.trim().match(ADDRESS) ?? [];
  if (!owner) return null;
  const path = `/repositories/${owner}/${name}`;
  return issueNumber ? `${path}/issues/${issueNumber}` : path;
}
