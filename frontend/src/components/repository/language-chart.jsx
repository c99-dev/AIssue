import { getLanguageColor } from '../../lib/language';

export default function LanguageChart({ languages }) {
  if (languages.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">언어 정보가 없습니다.</p>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className="flex h-2 overflow-hidden rounded-full bg-muted"
        aria-hidden="true"
      >
        {languages.map(({ name, percentage }) => (
          <div
            key={name}
            style={{
              backgroundColor: getLanguageColor(name),
              width: `${percentage}%`,
            }}
          />
        ))}
      </div>
      <ul className="space-y-1 text-sm">
        {languages.map(({ name, percentage }) => (
          <li key={name} className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: getLanguageColor(name) }}
            />
            <span className="flex-1">{name}</span>
            <span className="text-muted-foreground">
              {percentage.toFixed(1)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
