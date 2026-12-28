import exampleService from '../services/exampleService.js';
import { parseBoolean, parseId } from '../utils/validators.js';

const parseIssueId = (req) => parseId(req.params.issueId, '이슈 ID');

async function getExamples(req, res) {
  res.json({ data: await exampleService.getExamples() });
}

async function getExample(req, res) {
  res.json({ data: await exampleService.getExample(parseIssueId(req)) });
}

async function updateExample(req, res) {
  const isExample = parseBoolean(req.body?.isExample, 'isExample');
  await exampleService.updateExample(parseIssueId(req), isExample);
  res.sendStatus(204);
}

export default { getExamples, getExample, updateExample };
