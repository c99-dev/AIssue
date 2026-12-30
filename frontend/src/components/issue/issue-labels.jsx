import { Badge } from '../ui/badge';

export function IssueStateBadge({ state }) {
  return state === 'open' ? (
    <Badge variant="success">열림</Badge>
  ) : (
    <Badge variant="secondary">닫힘</Badge>
  );
}

export function IssueLabels({ labels }) {
  if (labels.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {labels.map(({ name, color }) => (
        <Badge
          key={name}
          // 라벨 색은 저장소가 정한다. 바탕과 비슷한 색도 보이도록 글자색을 섞는다.
          style={{
            backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)`,
            borderColor: `color-mix(in oklab, ${color} 65%, currentColor)`,
          }}
        >
          {name}
        </Badge>
      ))}
    </div>
  );
}
