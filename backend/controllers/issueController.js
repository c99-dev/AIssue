import analysisService from '../services/analysisService.js';
import chatService from '../services/chatService.js';
import issueService from '../services/issueService.js';
import { streamEvents } from '../utils/eventStream.js';
import {
  parseBoolean,
  parseId,
  parsePaging,
  parseRepository,
  parseText,
} from '../utils/validators.js';

const MAX_QUESTION_LENGTH = 1000;

const parseIssueId = (req) => parseId(req.params.issueId, '이슈 ID');

// GitHub 주소의 소유자, 저장소, 번호로 이슈를 연다.
async function openIssue(req, res) {
  const issue = await issueService.open({
    userId: req.user.userId,
    ...parseRepository(req.params),
    issueNumber: parseId(req.params.issueNumber, '이슈 번호'),
    githubAccessToken: req.githubAccessToken,
  });
  res.json({ data: issue });
}

async function getRecentIssues(req, res) {
  const issues = await issueService.getRecent(req.user.userId, parsePaging(req.query));
  res.json({ data: issues });
}

async function updatePin(req, res) {
  const isPinned = parseBoolean(req.body?.isPinned, 'isPinned');
  await issueService.updatePin(req.user.userId, parseIssueId(req), isPinned);
  res.sendStatus(204);
}

async function analyze(req, res) {
  const issueId = parseIssueId(req);
  const isRedo = parseBoolean(req.body?.isRedo ?? false, 'isRedo');
  await streamEvents(req, res, async (onEvent) => ({
    analysis: await analysisService.analyze({
      userId: req.user.userId,
      issueId,
      isRedo,
      githubAccessToken: req.githubAccessToken,
      onEvent,
    }),
  }));
}

async function getMessages(req, res) {
  res.json({ data: await chatService.getMessages(req.user.userId, parseIssueId(req)) });
}

async function ask(req, res) {
  const issueId = parseIssueId(req);
  const question = parseText(req.body?.question, '질문', MAX_QUESTION_LENGTH);
  await streamEvents(req, res, (onEvent) =>
    chatService.ask({ userId: req.user.userId, issueId, question, onEvent })
  );
}

async function resetChat(req, res) {
  await chatService.reset(req.user.userId, parseIssueId(req));
  res.sendStatus(204);
}

export default {
  openIssue,
  getRecentIssues,
  updatePin,
  analyze,
  getMessages,
  ask,
  resetChat,
};
