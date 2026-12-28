import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePaging, parseRepository } from '../utils/validators.js';

test('GitHub에서 쓸 수 있는 저장소 이름만 받는다', () => {
  for (const [owner, name] of [
    ['pallets', 'flask'],
    ['c99-dev', 'AIssue.js_2'],
  ]) {
    assert.deepEqual(parseRepository({ owner, name }), { owner, name });
  }
  for (const [owner, name] of [
    ['pallets', '..'],
    ['pallets', 'flask/issues'],
    ['pallets', 'flask is:closed'],
    ['pallets', 'flask?x=1'],
    ['-pallets', 'flask'],
    ['', 'flask'],
  ]) {
    assert.throws(() => parseRepository({ owner, name }), { status: 400 }, `${owner}/${name}`);
  }
});

test('잘못된 페이지 값은 거부한다', () => {
  assert.deepEqual(parsePaging({}), { limit: 20, offset: 0 });
  for (const query of [{ limit: '0' }, { limit: '1000' }, { limit: 'x' }, { offset: '-1' }]) {
    assert.throws(() => parsePaging(query), { status: 400 });
  }
});
