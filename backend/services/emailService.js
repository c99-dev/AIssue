import nodemailer from 'nodemailer';
import config from '../config.js';
import userModel from '../models/userModel.js';

const transporter = config.mail.enabled
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: { user: config.mail.user, pass: config.mail.password },
    })
  : null;

// 메일 알림을 켠 사용자에게만 분석 결과를 보낸다.
async function sendAnalysisResult(userId, { repoName, succeeded }) {
  if (!transporter) return;

  const setting = await userModel.findEmailSetting(userId);
  if (!setting?.isEnabled || !setting.email) return;

  const result = succeeded ? '완료되었습니다' : '실패했습니다';
  await transporter.sendMail({
    from: config.mail.user,
    to: setting.email,
    subject: `[AIssue] ${repoName} 저장소 분석이 ${result}`,
    text: `요청하신 ${repoName} 저장소 분석이 ${result}.\n\n${config.frontendUrl}/dashboard`,
  });
}

export default { sendAnalysisResult };
