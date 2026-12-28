import { getLanguageColor } from '../../utils/language';

const VISIBLE_COUNT = 5;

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
        {languages.map(({ languageName, percentage }) => (
          <div
            key={languageName}
            style={{
              backgroundColor: getLanguageColor(languageName),
              width: `${percentage}%`,
            }}
          />
        ))}
      </div>
      <ul className="space-y-1 text-sm">
        {languages
          .slice(0, VISIBLE_COUNT)
          .map(({ languageName, percentage }) => (
            <li key={languageName} className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: getLanguageColor(languageName) }}
              />
              <span className="flex-1">{languageName}</span>
              <span className="text-muted-foreground">
                {percentage.toFixed(1)}%
              </span>
            </li>
          ))}
      </ul>
      {languages.length > VISIBLE_COUNT && (
        <p className="text-xs text-muted-foreground">
          외 {languages.length - VISIBLE_COUNT}개 언어
        </p>
      )}
    </div>
  );
}
