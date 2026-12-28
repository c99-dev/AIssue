import repositoryService from '../services/repositoryService.js';
import { parseRepository } from '../utils/validators.js';

async function getRepository(req, res) {
  const repository = await repositoryService.getRepository({
    userId: req.user.userId,
    ...parseRepository(req.params),
    githubAccessToken: req.githubAccessToken,
  });
  res.json({ data: repository });
}

// 담당자도 연결된 PR도 없는 열린 이슈
async function getAvailableIssues(req, res) {
  const { beginner, cursor } = req.query;
  const issues = await repositoryService.getAvailableIssues({
    ...parseRepository(req.params),
    isBeginner: beginner === 'true',
    cursor: typeof cursor === 'string' && cursor ? cursor : null,
    githubAccessToken: req.githubAccessToken,
  });
  res.json({ data: issues });
}

export default { getRepository, getAvailableIssues };
