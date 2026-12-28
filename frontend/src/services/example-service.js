import { request } from './api';

const getAll = () => request('/examples');

const getDetails = (issueId) => request(`/examples/${issueId}`);

export default { getAll, getDetails };
