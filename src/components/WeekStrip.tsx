import { useEffect, useRef } from 'react';
import type { DateKey, DayLog, Settings } from '../lib/types';
import { addDays, formatLong, fromKey } from '../lib/dates';
import { dayGoal, dayProgress, dayTotals } from '../lib/logic';
import { isVegDay } from '../lib/diet';
import { arc } from './ui';

const DAYS_BACK = 34;

/** Scrollable day picker. Each ring is how much of that day's calorie goal was eaten, the same number as the big ring below it. */
export function WeekStrip({ today, date, days, settings, onPick }: { today: DateKey; date: DateKey; days: Record<DateKey, DayLog>; settings: Settings; onPick: (d: DateKey) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Start with today second from the right, like a calendar you've caught up on.
    const el = box.current;
    if (!el) return;
    // Runs once right away, and again when an iPad turns or a window changes size.
    const watch = new ResizeObserver(() => (el.scrollLeft = el.scrollWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [today]);
  const keys = Array.from({ length: DAYS_BACK + 2 }, (_, i) => addDays(today, i - DAYS_BACK));
  return (
    <div ref={box} className="no-scrollbar relative -mx-3 flex overflow-x-auto" role="group" aria-label="Pick a day">
      {keys.map((k) => {
        const d = fromKey(k);
        const future = k > today;
        const on = k === date;
        const pct = future ? 0 : dayProgress(settings, days[k]);
        const eaten = Math.round(dayTotals(days[k]).calories).toLocaleString('en-CA');
        const c = 2 * Math.PI * 15.5;
        const veg = isVegDay(settings, k);
        return (
          <button
            key={k}
            disabled={future}
            onClick={() => onPick(k)}
            aria-pressed={on}
            aria-label={`${formatLong(k)}, ${eaten} of ${dayGoal(settings, days[k]).toLocaleString('en-CA')} calories${veg ? ', veggie day' : ''}`}
            className={`press flex w-[14.2857%] shrink-0 flex-col items-center gap-2 rounded-[20px] pt-2.5 pb-2 ${on ? 'bg-thumb shadow-[0_1px_4px_rgb(0_0_0/0.07)]' : ''} ${future ? 'opacity-40' : ''}`}
          >
            <span className={`text-[13px] ${on ? 'font-semibold' : 'font-medium text-muted'}`}>{d.toLocaleDateString('en-CA', { weekday: 'short' }).replace('.', '')}</span>
            <span className="relative grid size-9 place-items-center">
              <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="18" cy="18" r="15.5" fill={pct === 1 ? 'var(--color-accent)' : 'none'} stroke={pct ? 'var(--color-track)' : 'var(--color-faint)'} strokeOpacity={pct ? 1 : 0.55} strokeWidth="2" strokeDasharray={!pct && !future && !on ? '3.2 3.3' : undefined} />
                {pct > 0 && <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-accent)" strokeWidth="2.6" strokeLinecap="round" {...arc(pct, c, 2.6)} style={{ transition: 'stroke-dasharray 600ms var(--ease-out-quint)' }} />}
              </svg>
              <span className={`num relative text-[15px] font-semibold ${pct === 1 ? 'text-accent-ink' : ''}`}>{d.getDate()}</span>
            </span>
            <span aria-hidden className={`-mt-1 h-1 w-1 rounded-full ${veg ? 'bg-accent' : ''}`} />
          </button>
        );
      })}
    </div>
  );
}
