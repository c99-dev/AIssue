// 첫 화면에 보여 주는 실제 결과. 2026년 12월 31일에 AIssue로 분석한 내용을 그대로 옮겼다.
const GITHUB = 'https://github.com/python-pillow/Pillow';

const toSource = (path) => ({
  label: path,
  url: `${GITHUB}/blob/main/${path}`,
});

export const EXAMPLE_ISSUE = {
  repository: 'python-pillow/Pillow',
  number: 11055,
  title:
    'Exif data that is only in the GPS or Exif IFD is not saved in PNG and AVIF images',
  url: `${GITHUB}/issues/11055`,
  contribution: {
    level: 'caution',
    checks: [
      { kind: 'state', level: 'ok', message: '열려 있습니다.', links: [] },
      {
        kind: 'pullRequests',
        level: 'caution',
        message:
          '이 이슈를 언급한 PR이 열려 있습니다. 같은 문제를 고치는지 먼저 확인하세요.',
        links: [
          {
            label: '#11058 Save Exif data that is only in the Exif or GPS IFD',
            url: `${GITHUB}/pull/11058`,
          },
        ],
      },
      {
        kind: 'assignees',
        level: 'ok',
        message: '담당자가 없습니다.',
        links: [],
      },
      {
        kind: 'submission',
        level: 'ok',
        message: '누구나 PR을 열 수 있습니다.',
        links: [],
      },
      {
        kind: 'aiPolicy',
        level: 'caution',
        message:
          'AI 도구를 사용해 만든 코드인 경우, 풀 리퀘스트 템플릿을 통해 사용한 AI 도구, LLM 및 버전, 프롬프트 등의 사용 사실을 공개해야 합니다.',
        links: [toSource('.github/PULL_REQUEST_TEMPLATE.md')],
      },
    ],
  },
  steps: [
    {
      type: 'search',
      target:
        'Exif data that is only in the GPS or Exif IFD is not saved in PNG and AVIF images',
    },
    { type: 'search', target: 'exif=' },
    { type: 'search', target: 'if exif :=' },
    { type: 'search', target: 'save(' },
    { type: 'read', target: 'src/PIL/Image.py:4200-4240' },
    { type: 'search', target: 'def __len__' },
    { type: 'check', target: 'src/PIL/Image.py' },
  ],
  cause:
    '`Image.Exif` 클래스에 명시적인 `__bool__` 메서드가 구현되어 있지 않아, Python의 기본 객체 참/거짓 판정에 따라 `len(self._data) == 0` 등에 의해 `_data`가 비어 있으면 `False`로 판단됩니다. 이로 인해 PNG 및 AVIF 저장 로직에서 Exif가 없다고 판단하여 저장을 건너뛰게 됩니다.',
  change: {
    path: 'src/PIL/Image.py',
    diff: `@@ -4476,7 +4476,10 @@
         keys = set(self._data)
         if self._info is not None:
             keys.update(self._info)
-        return len(keys)
+        return len(keys) or len(self._ifds)
+
+    def __bool__(self) -> bool:
+        return bool(len(self))
 
     def __getitem__(self, tag: int) -> Any:
         if self._info is not None and tag not in self._data and tag in self._info:`,
  },
  question: 'JPEG 저장에도 영향이 있나요? 테스트는 어디에 추가하면 될까요?',
  answer: [
    'JPEG 저장에는 이미 문제 없이 작동합니다(이슈 본문의 예시에서도 JPEG와 WEBP는 정상 저장됨).',
    '테스트는 `Tests/test_file_png.py`나 `Tests/test_file_avif.py` 또는 `Tests/test_file_tiff.py` 등의 파일에 하위 IFD만 있는 Exif 데이터가 정상적으로 저장되고 불러와지는지 확인하는 테스트 함수로 추가하면 됩니다.',
  ],
  sources: [
    toSource('Tests/test_file_png.py'),
    toSource('Tests/test_file_avif.py'),
    toSource('Tests/test_file_tiff.py'),
  ],
};

export const AVAILABLE_ISSUES = [
  {
    number: 11100,
    title:
      'getexif() is empty after copying, resizing or transposing a TIFF image',
    commentCount: 2,
    labels: [
      { name: '🤖-assisted', color: '#124234' },
      { name: 'Fix without cause', color: '#a377c3' },
    ],
  },
  {
    number: 11021,
    title: 'Check the SHA-256 of libraries downloaded for the wheel builds?',
    commentCount: 4,
    labels: [
      { name: 'Build', color: '#009800' },
      { name: 'Infrastructure', color: '#1d76db' },
      { name: '🤖-assisted', color: '#124234' },
    ],
  },
  {
    number: 10917,
    title: 'PrimeJPEG as an OpenJPEG compatible option for JPEG 2000',
    commentCount: 2,
    labels: [
      { name: 'Enhancement', color: '#84b6eb' },
      { name: 'JPEG', color: '#fbca04' },
      { name: 'Dependency', color: '#fbca04' },
    ],
  },
  {
    number: 9898,
    title: 'Kerning woes',
    commentCount: 5,
    labels: [
      { name: 'Font Rendering', color: '#e99695' },
      { name: 'PNG', color: '#c5def5' },
    ],
  },
].map((issue) => ({ ...issue, url: `${GITHUB}/issues/${issue.number}` }));
