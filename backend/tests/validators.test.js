import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePaging, parseRepositoryUrl } from '../utils/validators.js';

test('GitHub 저장소 주소에서 소유자와 이름을 꺼낸다', () => {
  for (const url of [
    'https://github.com/pallets/flask',
    'https://github.com/pallets/flask/',
    ' https://github.com/pallets/flask.git ',
  ]) {
    assert.deepEqual(parseRepositoryUrl(url), { owner: 'pallets', name: 'flask' });
  }
});

test('GitHub 저장소가 아닌 주소는 거부한다', () => {
  for (const url of [
    undefined,
    '',
    'pallets/flask',
    'http://github.com/pallets/flask',
    'https://github.com.evil.test/pallets/flask',
    'https://github.com/pallets',
    'https://github.com/pallets/..',
    'https://github.com/pallets/flask/issues',
    'https://github.com/pallets/flask?x=1',
  ]) {
    assert.throws(() => parseRepositoryUrl(url), { status: 400 }, String(url));
  }
});

test('잘못된 페이지 값은 거부한다', () => {
  assert.deepEqual(parsePaging({}), { limit: 20, offset: 0 });
  for (const query of [{ limit: '0' }, { limit: '1000' }, { limit: 'x' }, { offset: '-1' }]) {
    assert.throws(() => parsePaging(query), { status: 400 });
  }
});
