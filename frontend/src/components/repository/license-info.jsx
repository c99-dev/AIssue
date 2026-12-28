import { Badge } from '../ui/badge';

const SECTIONS = [
  { key: 'permissions', title: '허용 사항', variant: 'success' },
  { key: 'conditions', title: '조건', variant: 'warning' },
  { key: 'limitations', title: '제한 사항', variant: 'danger' },
];

export default function LicenseInfo({ license, fileUrl }) {
  if (!license) {
    return (
      <p className="text-sm text-muted-foreground">
        {fileUrl
          ? '라이선스 종류를 확인하지 못했습니다. '
          : '라이선스 파일이 없습니다. 사용하기 전에 저작권자에게 확인하세요.'}
        {fileUrl && <LicenseLink href={fileUrl} />}
      </p>
    );
  }

  return (
    <div className="space-y-3 rounded-md border bg-muted/30 p-3 text-xs">
      <Badge variant="info" className="whitespace-normal">
        {license.name}
      </Badge>
      <p className="text-muted-foreground">{license.descriptionSummaryHtml}</p>
      {SECTIONS.filter(({ key }) => license[key].length > 0).map(
        ({ key, title, variant }) => (
          <div key={key}>
            <h4 className="mb-1 font-medium">{title}</h4>
            <div className="flex flex-wrap gap-1">
              {license[key].map((item) => (
                <Badge key={item} variant={variant}>
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        ),
      )}
      {fileUrl && <LicenseLink href={fileUrl} />}
    </div>
  );
}

function LicenseLink({ href }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-link hover:underline"
    >
      라이선스 원문 보기
    </a>
  );
}
