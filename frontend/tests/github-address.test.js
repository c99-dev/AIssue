import { expect, it } from 'vitest';
import { toPagePath } from '../src/lib/github-address';

it('이슈 주소는 이슈 화면으로, 저장소 주소는 저장소 화면으로 바꾼다', () => {
  const issue = '/repositories/pallets/click/issues/7';
  for (const address of [
    'https://github.com/pallets/click/issues/7',
    ' github.com/pallets/click/issues/7/ ',
    'https://www.github.com/pallets/click/issues/7?x=1#issuecomment-1',
  ]) {
    expect(toPagePath(address)).toBe(issue);
  }
  for (const address of [
    'https://github.com/pallets/click',
    'https://github.com/pallets/click.git',
    'https://github.com/pallets/click/issues',
  ]) {
    expect(toPagePath(address)).toBe('/repositories/pallets/click');
  }
  expect(toPagePath('https://github.com/mrdoob/three.js')).toBe(
    '/repositories/mrdoob/three.js',
  );
});

it('저장소나 이슈가 아닌 주소는 거부한다', () => {
  for (const address of [
    '',
    'pallets/click',
    'https://github.com/pallets',
    'https://github.com/pallets/click/pull/7',
    'https://github.com/pallets/click/issues/new',
    'https://github.com.evil.test/pallets/click',
    'https://gitlab.com/pallets/click',
  ]) {
    expect(toPagePath(address), address).toBeNull();
  }
});
