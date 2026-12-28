import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import MarkdownRenderer from '../src/components/markdown-renderer';

afterEach(cleanup);

it('이슈 본문의 위험한 HTML을 지운다', () => {
  const { container } = render(
    <MarkdownRenderer>
      {[
        '<iframe srcdoc="<script>parent.hacked = true</script>"></iframe>',
        '<img src="x" onerror="window.hacked = true">',
        '<a href="javascript:window.hacked = true">링크</a>',
        '<script>window.hacked = true</script>',
        '<details><summary>자세히</summary>내용</details>',
      ].join('\n\n')}
    </MarkdownRenderer>,
  );

  expect(container.querySelector('iframe, script')).toBeNull();
  expect(container.querySelector('[onerror]')).toBeNull();
  expect(screen.getByText('링크').getAttribute('href')).toBeNull();
  // GitHub에서 자주 쓰는 안전한 태그는 남긴다.
  expect(container.querySelector('details')).not.toBeNull();
});

it('코드 블록에 언어와 강조 색상을 표시한다', () => {
  const { container } = render(
    <MarkdownRenderer>
      {'```python\ndef run():\n    pass\n```'}
    </MarkdownRenderer>,
  );

  expect(screen.getByText('python')).toBeTruthy();
  expect(container.querySelector('.hljs-keyword')).not.toBeNull();
  expect(container.querySelector('pre').textContent).toContain('def run():');
});
