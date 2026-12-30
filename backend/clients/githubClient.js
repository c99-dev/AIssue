// 사용자의 토큰으로 공개 저장소와 이슈를 읽는다.
import { assertFound, get, query } from './githubApi.js';

const ISSUES_PER_PAGE = 20;
const MAX_POLICY_DOCUMENTS = 8;
// 관리자의 댓글로 볼 관계
const MAINTAINERS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const BEGINNER_LABELS = '"good first issue","good-first-issue","help wanted"';

const REPOSITORY_FIELDS = `
  databaseId nameWithOwner description url isPrivate isArchived isDisabled diskUsage
  stargazerCount licenseInfo { spdxId } hasPullRequestsEnabled pullRequestCreationPolicy`;
const LABEL_FIELDS = 'labels(first: 20) { nodes { name color } }';
const PULL_REQUEST_FIELDS = `
  __typename ... on PullRequest {
    number title state url updatedAt author { login } repository { nameWithOwner }
  }`;

function toRepository(data) {
  return {
    githubRepoId: data.databaseId,
    fullName: data.nameWithOwner,
    description: data.description?.trim() || null,
    htmlUrl: data.url,
    star: data.stargazerCount,
    licenseSpdxId: data.licenseInfo?.spdxId ?? null,
    // GitHub은 KB 단위로 알려 준다.
    sizeMb: (data.diskUsage ?? 0) / 1024,
    isPrivate: data.isPrivate,
    isArchived: data.isArchived,
    isDisabled: data.isDisabled,
    acceptsPullRequests: data.hasPullRequestsEnabled,
    isPullRequestLimited: data.pullRequestCreationPolicy === 'COLLABORATORS_ONLY',
  };
}

const toLabels = (labels) =>
  labels.nodes.map(({ name, color }) => ({ name, color: `#${color}` }));

async function getRepository(owner, name, accessToken) {
  const { repository } = await query(
    `query ($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        ${REPOSITORY_FIELDS}
        languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {
          totalSize edges { size node { name } }
        }
      }
    }`,
    { owner, name },
    accessToken
  );
  const { languages, ...data } = assertFound(repository);
  return {
    ...toRepository(data),
    languages: languages.edges.map(({ size, node }) => ({
      name: node.name,
      percentage: (size / languages.totalSize) * 100,
    })),
  };
}

// 담당자도 연결된 PR도 없는 열린 이슈를 최신순으로 찾는다.
async function searchAvailableIssues(fullName, { isBeginner, cursor }, accessToken) {
  const conditions = [
    `repo:${fullName}`,
    'is:issue is:open no:assignee -linked:pr sort:created-desc',
    ...(isBeginner ? [`label:${BEGINNER_LABELS}`] : []),
  ];
  const { search } = await query(
    `query ($search: String!, $size: Int!, $cursor: String) {
      search(query: $search, type: ISSUE, first: $size, after: $cursor) {
        issueCount
        pageInfo { hasNextPage endCursor }
        nodes { ... on Issue {
          number title createdAt author { login } ${LABEL_FIELDS} comments { totalCount }
        } }
      }
    }`,
    { search: conditions.join(' '), size: ISSUES_PER_PAGE, cursor },
    accessToken
  );
  return {
    totalCount: search.issueCount,
    nextCursor: search.pageInfo.hasNextPage ? search.pageInfo.endCursor : null,
    issues: search.nodes.map((issue) => ({
      number: issue.number,
      title: issue.title,
      author: issue.author?.login ?? null,
      labels: toLabels(issue.labels),
      commentCount: issue.comments.totalCount,
      createdAt: issue.createdAt,
    })),
  };
}

// 이슈와 최근 댓글, 이슈를 고치거나 언급한 같은 저장소의 PR
async function getIssue(owner, name, number, accessToken) {
  const { repository } = await query(
    `query ($owner: String!, $name: String!, $number: Int!) {
      repository(owner: $owner, name: $name) {
        ${REPOSITORY_FIELDS}
        issueOrPullRequest(number: $number) { ... on Issue {
          fullDatabaseId number title body state url createdAt updatedAt
          author { login }
          ${LABEL_FIELDS}
          assignees(first: 5) { nodes { login } }
          comments(last: 100) { nodes {
            fullDatabaseId author { login } authorAssociation body createdAt isMinimized
          } }
          timelineItems(last: 100, itemTypes: [CROSS_REFERENCED_EVENT, CONNECTED_EVENT]) {
            nodes {
              __typename
              ... on CrossReferencedEvent { willCloseTarget source { ${PULL_REQUEST_FIELDS} } }
              ... on ConnectedEvent { subject { ${PULL_REQUEST_FIELDS} } }
            }
          }
        } }
      }
    }`,
    { owner, name, number },
    accessToken
  );
  const { issueOrPullRequest, ...data } = assertFound(repository);
  // PR 번호면 이슈의 항목이 하나도 없는 객체가 온다.
  const issue = assertFound(issueOrPullRequest?.number && issueOrPullRequest);
  return {
    repository: toRepository(data),
    issue: {
      githubIssueId: issue.fullDatabaseId,
      githubIssueNumber: issue.number,
      title: issue.title,
      body: issue.body ?? '',
      // 탈퇴한 사용자의 이슈에는 작성자가 없다.
      author: issue.author?.login ?? null,
      state: issue.state.toLowerCase(),
      labels: toLabels(issue.labels),
      assignees: issue.assignees.nodes.map((user) => user.login),
      htmlUrl: issue.url,
      createdAt: new Date(issue.createdAt),
      updatedAt: new Date(issue.updatedAt),
    },
    comments: issue.comments.nodes
      .filter((comment) => !comment.isMinimized)
      .map((comment) => ({
        commentId: comment.fullDatabaseId,
        author: comment.author?.login ?? null,
        isMaintainer: MAINTAINERS.has(comment.authorAssociation),
        body: comment.body,
        createdAt: comment.createdAt,
      })),
    pullRequests: toPullRequests(issue.timelineItems.nodes, data.nameWithOwner),
  };
}

// fork에 올린 연습용 PR은 원래 저장소의 상태와 관계없어 뺀다.
function toPullRequests(events, fullName) {
  const found = new Map();
  for (const event of events) {
    const pull = event.source ?? event.subject;
    if (pull?.__typename !== 'PullRequest' || pull.repository.nameWithOwner !== fullName) {
      continue;
    }
    const isFix = event.__typename === 'ConnectedEvent' || event.willCloseTarget;
    found.set(pull.number, {
      number: pull.number,
      title: pull.title,
      state: pull.state.toLowerCase(),
      author: pull.author?.login ?? null,
      htmlUrl: pull.url,
      updatedAt: pull.updatedAt,
      isFix: isFix || Boolean(found.get(pull.number)?.isFix),
    });
  }
  return [...found.values()];
}

const POLICY_FILE = /^(contributing|agents|pull_request_template)\b|(^|[_\-.])(ai|llms?|genai)([_\-.]|$)/i;
const TEXT_FILE = /(^[^.]+|\.(md|rst|txt|adoc))$/i;

// 기여 방법과 AI 사용 규칙이 있을 만한 문서. 저장소에 없는 규칙이 조직의 .github
// 저장소에만 있을 수 있어 함께 찾는다.
async function getPolicyDocuments(fullName, accessToken) {
  const [owner, name] = fullName.split('/');
  const folders = await query(
    `query ($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) { ...Folders }
      community: repository(owner: $owner, name: ".github") { ...Folders }
    }
    fragment Folders on Repository {
      nameWithOwner
      root: object(expression: "HEAD:") { ...Files }
      github: object(expression: "HEAD:.github") { ...Files }
      docs: object(expression: "HEAD:docs") { ...Files }
    }
    fragment Files on Tree { entries { name path type } }`,
    { owner, name },
    accessToken
  );
  const files = [assertFound(folders.repository), folders.community]
    .filter(Boolean)
    .flatMap(({ nameWithOwner, root, github, docs }) =>
      [root, github, docs]
        .flatMap((folder) => folder?.entries ?? [])
        .filter(
          (entry) =>
            entry.type === 'blob' && POLICY_FILE.test(entry.name) && TEXT_FILE.test(entry.name)
        )
        .map((entry) => ({ fullName: nameWithOwner, path: entry.path }))
    )
    .slice(0, MAX_POLICY_DOCUMENTS);
  if (files.length === 0) return [];
  return readFiles(files, accessToken);
}

async function readFiles(files, accessToken) {
  const variables = {};
  const fields = files.map((file, index) => {
    const [owner, name] = file.fullName.split('/');
    Object.assign(variables, {
      [`owner${index}`]: owner,
      [`name${index}`]: name,
      [`path${index}`]: `HEAD:${file.path}`,
    });
    return `file${index}: repository(owner: $owner${index}, name: $name${index}) {
      object(expression: $path${index}) { ... on Blob { text } }
    }`;
  });
  const types = Object.keys(variables).map((name) => `$${name}: String!`);
  const data = await query(
    `query (${types.join(', ')}) { ${fields.join('\n')} }`,
    variables,
    accessToken
  );
  return files
    .map(({ fullName, path }, index) => ({
      path: `${fullName}/${path}`,
      content: data[`file${index}`]?.object?.text ?? '',
      htmlUrl: `https://github.com/${fullName}/blob/HEAD/${path}`,
    }))
    .filter((document) => document.content.trim());
}

// 커밋 뒤에 바뀐 파일. GitHub은 300개까지만 알려 준다.
async function getChangedFiles(fullName, commitSha, accessToken) {
  const { files = [] } = await get(
    `/repos/${fullName}/compare/${commitSha}...HEAD?per_page=1`,
    accessToken
  );
  return files.map((file) => file.previous_filename ?? file.filename);
}

export default {
  getRepository,
  searchAvailableIssues,
  getIssue,
  getPolicyDocuments,
  getChangedFiles,
};
