import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import InlineCode from '../src/components/inline-code';

afterEach(cleanup);

it('백틱으로 감싼 글만 코드로 표시한다', () => {
  const { container } = render(
    <InlineCode>{'`a_b` drops when using `c`'}</InlineCode>,
  );

  expect(container.textContent).toBe('a_b drops when using c');
  expect(
    [...container.querySelectorAll('code')].map((code) => code.textContent),
  ).toEqual(['a_b', 'c']);
});

it('짝이 맞지 않는 백틱은 그대로 둔다', () => {
  const { container } = render(<InlineCode>{'it`s <b>'}</InlineCode>);

  expect(container.innerHTML).toBe('it`s &lt;b&gt;');
});
