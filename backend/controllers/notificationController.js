import accountService from '../services/accountService.js';
import notificationService from '../services/notificationService.js';
import { parseBoolean } from '../utils/validators.js';

// 브라우저 알림 연결(SSE)
function openStream(req, res) {
  notificationService.connect(req.user.userId, res);
}

async function getEmailSetting(req, res) {
  res.json({ data: await accountService.getEmailSetting(req.user.userId) });
}

async function updateEmailSetting(req, res) {
  const isEnabled = parseBoolean(req.body?.isEnabled, 'isEnabled');
  await accountService.updateEmailSetting(req.user.userId, isEnabled);
  res.sendStatus(204);
}

export default { openStream, getEmailSetting, updateEmailSetting };
