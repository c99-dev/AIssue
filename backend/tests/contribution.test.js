import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { judgeContribution } from '../services/contribution.js';

const pull = (state, overrides = {}) => ({
  number: 7,
  title: '수정',
  state,
  htmlUrl: 'https://github.com/a/b/pull/7',
  updatedAt: '2026-01-02T03:04:05Z',
  isFix: true,
  ...overrides,
});

function judge({ repository, issue, pullRequests = [], policy } = {}) {
  const { level, checks } = judgeContribution({
    repository: {
      isArchived: false,
      acceptsPullRequests: true,
      isPullRequestLimited: false,
      ...repository,
    },
    issue: { state: 'open', assignees: [], ...issue },
    pullRequests,
    policy: { level: 'unspecified', summary: '', quote: null, documents: [], ...policy },
  });
  return { level, ...Object.fromEntries(checks.map((check) => [check.kind, check])) };
}

describe('기여 판단', () => {
  test('막는 것이 없으면 기여할 수 있다', () => {
    const result = judge();
    assert.equal(result.level, 'ok');
    assert.deepEqual(Object.keys(result).slice(1), [
      'state',
      'pullRequests',
      'assignees',
      'submission',
      'aiPolicy',
    ]);
  });

  test('닫힌 이슈, 보관된 저장소, 병합된 수정은 기여하기 어렵다', () => {
    assert.equal(judge({ issue: { state: 'closed' } }).level, 'blocked');
    assert.equal(judge({ repository: { isArchived: true } }).level, 'blocked');
    const merged = judge({ pullRequests: [pull('open'), pull('merged', { number: 8 })] });
    assert.equal(merged.level, 'blocked');
    assert.deepEqual(merged.pullRequests.links.map((link) => link.label), ['#8 수정']);
  });

  test('열린 수정 PR과 담당자는 먼저 확인하게 한다', () => {
    const opened = judge({ pullRequests: [pull('open')] });
    assert.equal(opened.level, 'caution');
    assert.match(opened.pullRequests.message, /고치는 PR.*2026-01-02/);
    // 고치는 PR이라고 연결하지 않은 PR도 같은 수정일 수 있다.
    const mentioned = judge({ pullRequests: [pull('open', { isFix: false })] });
    assert.equal(mentioned.level, 'caution');
    assert.match(mentioned.pullRequests.message, /언급한 PR/);
    const assigned = judge({ issue: { assignees: ['octocat'] } });
    assert.equal(assigned.level, 'caution');
    assert.match(assigned.assignees.message, /octocat/);
  });

  test('언급만 한 PR과 닫힌 PR은 막지 않고 읽어 보게 한다', () => {
    const result = judge({
      pullRequests: [pull('merged', { isFix: false }), pull('closed', { number: 9 })],
    });
    assert.equal(result.level, 'ok');
    assert.deepEqual(result.pullRequests.links.map((link) => link.label), ['#9 수정', '#7 수정']);
  });

  test('PR을 받지 않거나 협력자만 열 수 있으면 알린다', () => {
    const closed = judge({ repository: { acceptsPullRequests: false } });
    assert.equal(closed.submission.level, 'blocked');
    const limited = judge({ repository: { isPullRequestLimited: true } });
    assert.equal(limited.level, 'caution');
    assert.match(limited.submission.message, /협력자만/);
  });

  test('AI 사용 규칙은 원문과 함께 알린다', () => {
    const prohibited = judge({ policy: { level: 'prohibited', quote: 'No AI.' } });
    assert.equal(prohibited.level, 'caution');
    assert.equal(prohibited.aiPolicy.quote, 'No AI.');
    const conditional = judge({ policy: { level: 'conditional', summary: 'PR에 밝히세요.' } });
    assert.equal(conditional.aiPolicy.message, 'PR에 밝히세요.');
    // 확인하지 못한 것을 규칙이 없다고 알리지 않는다.
    assert.equal(judge({ policy: { level: 'unknown' } }).level, 'caution');
  });
});
