import { request } from './api';

const getAiUsage = (days) => request(`/admin/ai-usage?days=${days}`);

export default { getAiUsage };
