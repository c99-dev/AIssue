import { request } from './api';

const getAiUsage = (days) => request(`/admin/ai-usage?days=${days}`);

const updateExample = (issueId, isExample) =>
  request(`/admin/examples/${issueId}`, {
    method: 'PATCH',
    body: { isExample },
  });

export default { getAiUsage, updateExample };
