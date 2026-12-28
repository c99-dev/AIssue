import { useState } from 'react';
import { formatWon, WON_PER_USD } from '../../lib/format';

const DAY_MS = 24 * 60 * 60 * 1000;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

// 호출이 없던 날도 0원으로 채워 날짜 간격을 지킨다. 서버처럼 한국 날짜를 쓴다.
function fillDays(byDay, days) {
  const costs = new Map(byDay.map(({ date, costUsd }) => [date, costUsd]));
  return Array.from({ length: days }, (_, index) => {
    const time = Date.now() + KOREA_OFFSET_MS - (days - 1 - index) * DAY_MS;
    const date = new Date(time).toISOString().slice(0, 10);
    return { date, costUsd: costs.get(date) ?? 0 };
  });
}

// 눈금이 1, 2, 5로 떨어지는 가장 가까운 큰 값
function roundUp(won) {
  const unit = 10 ** Math.floor(Math.log10(Math.max(won, 1)));
  return [1, 2, 5, 10].map((step) => step * unit).find((step) => step >= won);
}

const shortDate = (date) =>
  `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

export default function DailyCostChart({ byDay, days }) {
  const [active, setActive] = useState(null);
  const points = fillDays(byDay, days);
  const max = roundUp(Math.max(...points.map((p) => p.costUsd * WON_PER_USD)));
  const ticks = [max, max / 2, 0];
  const labels = [points[0], points[Math.floor((days - 1) / 2)], points.at(-1)];

  return (
    <figure>
      <div className="flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="-my-2">
              ₩{tick.toLocaleString('ko-KR')}
            </span>
          ))}
        </div>
        <div
          className="relative h-40 min-w-0 flex-1"
          onMouseLeave={() => setActive(null)}
        >
          <div className="absolute inset-0 flex flex-col justify-between">
            {ticks.map((tick) => (
              <div key={tick} className="border-t" />
            ))}
          </div>
          <div className="absolute inset-0 flex">
            {points.map(({ date, costUsd }, index) => (
              <div
                key={date}
                className="flex h-full min-w-0 flex-1 items-end justify-center px-px hover:bg-muted/60"
                onMouseEnter={() => setActive(index)}
                onClick={() => setActive(index)}
              >
                <div
                  className="w-full max-w-6 rounded-t bg-violet-600 dark:bg-violet-500"
                  style={{ height: `${(costUsd * WON_PER_USD * 100) / max}%` }}
                />
              </div>
            ))}
          </div>
          {active !== null && (
            <p
              className="pointer-events-none absolute -top-2 rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md"
              // 양 끝에서도 화면 밖으로 나가지 않게 위치만큼 왼쪽으로 당긴다.
              style={{
                left: `${((active + 0.5) / days) * 100}%`,
                transform: `translateX(-${(active / (days - 1)) * 100}%)`,
              }}
            >
              {shortDate(points[active].date)}{' '}
              <strong>{formatWon(points[active].costUsd)}</strong>
            </p>
          )}
          <div className="absolute inset-x-0 top-full flex justify-between pt-2 text-xs text-muted-foreground">
            {labels.map(({ date }) => (
              <span key={date}>{shortDate(date)}</span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-10 text-sm">
        <summary className="cursor-pointer text-muted-foreground">
          표로 보기
        </summary>
        <ul className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2">
          {points
            .filter(({ costUsd }) => costUsd > 0)
            .map(({ date, costUsd }) => (
              <li key={date} className="flex justify-between tabular-nums">
                <span>{date}</span>
                <span>{formatWon(costUsd)}</span>
              </li>
            ))}
        </ul>
      </details>
    </figure>
  );
}
