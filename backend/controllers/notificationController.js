import config from '../config.js';
import UserModel from '../models/User.js';
import NotificationService from '../services/notificationService.js';
import { AppError } from '../utils/errors.js';
import { parseBoolean } from '../utils/validators.js';

// 브라우저 알림 연결(SSE)
function openStream(req, res) {
  NotificationService.connect(req.user.userId, res);
}

async function getEmailSetting(req, res) {
  const setting = await UserModel.findEmailSetting(req.user.userId);
  res.json({
    success: true,
    isAvailable: config.mail.enabled && Boolean(setting?.email),
    isEnabled: Boolean(setting?.isEnabled),
  });
}

async function updateEmailSetting(req, res) {
  const isEnabled = parseBoolean(req.body?.isEnabled, 'isEnabled');
  if (isEnabled && !config.mail.enabled) {
    throw new AppError(503, 'EMAIL_DISABLED', '지금은 메일 알림을 제공하지 않습니다.');
  }
  await UserModel.updateEmailSetting(req.user.userId, isEnabled);
  res.json({ success: true, isEnabled });
}

export default { openStream, getEmailSetting, updateEmailSetting };
