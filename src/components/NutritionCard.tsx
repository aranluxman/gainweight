import { useState } from 'react';
import { useFold } from '../state/useFold';
import { Check } from 'lucide-react';
import { macroSplit, MICROS, microTotals, sourcesText, tidy } from '../lib/nutrients';
import { dayTotals } from '../lib/logic';
import type { DayLog, Diet } from '../lib/types';
import { Card, Chevron, Collapse, Num, Ring } from './ui';

const SLICES = [
  ['Protein', 'var(--color-protein)'],
  ['Carbs', 'var(--color-carbs)'],
  ['Fat', 'var(--color-fat)'],
] as const;

/** Where the calories came from. */
export function NutritionCard({ day }: { day: DayLog | undefined }) {
  const t = dayTotals(day);
  const split = macroSplit(t);
  const grams = [t.protein, t.carbs, t.fat];
  return (
    <Card className="flex items-center gap-4 p-5">
      <Pie split={split}>
        <span className="num text-[24px] leading-none font-bold tracking-[-0.03em]"><Num value={Math.round(t.calories)} /></span>
        <span className="mt-1 text-[13px] text-muted">calories</span>
      </Pie>
      <dl className="min-w-0 flex-1 space-y-2.5">
        {SLICES.map(([name, color], i) => (
          <div key={name} className="flex items-center gap-2 text-[15px] whitespace-nowrap">
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: color }} />
            <dt className="flex-1 text-muted">{name}</dt>
            <dd className="num font-semibold">{Math.round(grams[i])} g</dd>
            <dd className="num w-9 text-right text-muted">{split[i]}%</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/** How full each vitamin is. Folded away it still says how you're doing. */
export function VitaminsCard({ day, maxDiet, goals }: { day: DayLog | undefined; maxDiet: Diet; goals: number[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [open, toggle] = useFold('vitamins', false);
  const food = day?.food ?? [];
  const { totals, unknown } = microTotals(food);
  const pct = MICROS.map((_, i) => totals[i] / goals[i]);
  const hit = pct.filter((p) => p >= 1).length;
  const lowest = pct.indexOf(Math.min(...pct));
  // Until you tap one, explain the one you're lowest on.
  const empty = !food.length;
  const at = picked ?? lowest;
  const m = MICROS[at];

  return (
    <Card className="overflow-hidden">
      <button onClick={toggle} aria-expanded={open} aria-controls="vitamins" className="flex min-h-[72px] w-full items-center gap-3 px-5 py-3.5 text-left active:bg-fill">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold">Vitamins and minerals</span>
          <span className="num mt-0.5 block text-[14px] text-muted">{empty ? 'Log some food to fill these up' : `${hit} of ${MICROS.length} full${hit < MICROS.length ? `, lowest is ${MICROS[lowest].name}` : ''}`}</span>
        </span>
        <Chevron open={open} />
      </button>
      <Collapse open={open} id="vitamins">
      <div className="px-5 pb-5">
      <div className="grid grid-cols-4 gap-x-1 gap-y-2" role="group" aria-label="Vitamins and minerals">
        {MICROS.map((x, i) => (
          <button
            key={x.id}
            onClick={() => setPicked(i)}
            aria-pressed={i === at && (!empty || picked !== null)}
            aria-label={`${x.name}, ${Math.round(pct[i] * 100)}% of the day`}
            className={`press flex min-w-0 flex-col items-center rounded-[18px] pt-2.5 pb-2 ${i === at && (!empty || picked !== null) ? 'bg-fill' : ''}`}
          >
            <Ring value={pct[i]} size={54} stroke={5.5}>
              {pct[i] >= 1 ? <Check size={20} strokeWidth={3} className="text-accent-text" /> : <span className="num text-[13px] font-semibold">{Math.floor(pct[i] * 100)}%</span>}
            </Ring>
            <span className="mt-1.5 text-[12px] leading-tight font-medium tracking-[-0.01em] whitespace-nowrap">{x.name}</span>
          </button>
        ))}
      </div>
      <p className="num mt-4 text-[15px] leading-relaxed text-muted" aria-live="polite">
        {empty && picked === null ? (
          'Log some food and watch these fill up.'
        ) : (
          <>
            <b className="font-semibold text-ink">{m.name}: {tidy(totals[at]).toLocaleString('en-CA')} of {goals[at].toLocaleString('en-CA')} {m.unit}.</b>{' '}
            {m.does}. {pct[at] >= 1 ? 'Full for today.' : `Get more from ${sourcesText(m.from, maxDiet)}.`}
          </>
        )}
      </p>
      {unknown > 0 && (
        <p className="num mt-1.5 text-[14px] leading-relaxed text-muted">
          {unknown} {unknown === 1 ? 'food has' : 'foods have'} no vitamin numbers, so the real total is higher.
        </p>
      )}
      </div>
      </Collapse>
    </Card>
  );
}

function Pie({ split, children }: { split: number[]; children: React.ReactNode }) {
  const size = 128;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const several = split.filter(Boolean).length > 1;
  let start = 0;
  return (
    <div className="relative grid size-[116px] shrink-0 place-items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" role="img" aria-label={split.some(Boolean) ? `Calories: ${split[0]}% protein, ${split[1]}% carbs, ${split[2]}% fat` : 'No food logged yet'}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-track)" strokeWidth={stroke} opacity={split.some(Boolean) ? 0 : 1} />
        {split.map((p, i) => {
          const from = start;
          start += p;
          // A 2px gap keeps neighbouring slices apart.
          const len = Math.max(0, (p / 100) * c - (several ? 2 : 0));
          return (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={SLICES[i][1]}
              strokeWidth={stroke}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={(-from / 100) * c}
              style={{ transition: 'stroke-dasharray 700ms var(--ease-out-quint), stroke-dashoffset 700ms var(--ease-out-quint)' }}
            />
          );
        })}
      </svg>
      <div className="flex flex-col items-center">{children}</div>
    </div>
  );
}
