import { Badge } from '../ui/badge';

const SECTIONS = [
  { key: 'permissions', title: '허용 사항', variant: 'success' },
  { key: 'conditions', title: '조건', variant: 'warning' },
  { key: 'limitations', title: '제한 사항', variant: 'danger' },
];

export default function LicenseInfo({ license }) {
  if (!license) {
    return (
      <p className="text-sm text-muted-foreground">
        라이선스를 확인하지 못했습니다. 코드를 쓰기 전에 저장소에서 확인하세요.
      </p>
    );
  }

  return (
    <div className="space-y-3 text-xs">
      <Badge variant="info" className="whitespace-normal">
        {license.name}
      </Badge>
      <p className="text-muted-foreground">{license.descriptionSummaryHtml}</p>
      {SECTIONS.filter(({ key }) => license[key].length > 0).map(
        ({ key, title, variant }) => (
          <div key={key}>
            <h3 className="mb-1 font-medium">{title}</h3>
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
    </div>
  );
}
