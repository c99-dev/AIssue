import { request } from './api';

const getAccount = () => request('/account');

const deleteAccount = () => request('/account', { method: 'DELETE' });

const getEmailSetting = () => request('/notifications/email');

const updateEmailSetting = (isEnabled) =>
  request('/notifications/email', { method: 'PUT', body: { isEnabled } });

export default {
  getAccount,
  deleteAccount,
  getEmailSetting,
  updateEmailSetting,
};
