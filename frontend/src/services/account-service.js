import { request } from './api';

const getAccount = () => request('/account');

const deleteAccount = () => request('/account', { method: 'DELETE' });

export default { getAccount, deleteAccount };
