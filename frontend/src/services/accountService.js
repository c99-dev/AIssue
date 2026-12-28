import { request } from './api';

const getAccount = async () => (await request('/account')).data;

const getEmailSetting = () => request('/notification/email');

const updateEmailSetting = (isEnabled) =>
  request('/notification/email', { method: 'PUT', body: { isEnabled } });

export default { getAccount, getEmailSetting, updateEmailSetting };
