import accountService from '../services/accountService.js';
import { clearSessionCookies } from '../utils/cookies.js';

async function getAccount(req, res) {
  res.json({ data: await accountService.getAccount(req.user.userId) });
}

async function deleteAccount(req, res) {
  await accountService.deleteAccount({
    userId: req.user.userId,
    githubAccessToken: req.cookies.githubAccessToken,
  });
  clearSessionCookies(res);
  res.sendStatus(204);
}

export default { getAccount, deleteAccount };
