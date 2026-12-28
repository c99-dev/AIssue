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
          style={{ backgroundColor: `${color}20`, borderColor: color }}
        >
          {name}
        </Badge>
      ))}
    </div>
  );
}
