import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useStore } from '../state/store';
import { METRICS, trend } from '../lib/trends';
import { formatLong, formatShort, fromKey } from '../lib/dates';
import type { DateKey } from '../lib/types';
import { Card, Chip, Segmented } from './ui';

const fmt = (n: number) => n.toLocaleString('en-CA', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 });
const FULL: Record<string, string> = { training: 'Training time', burned: 'Calories burned' };
type Range = '7' | '30';

/** One chart for every number: pick what to look at, then slide over the days. */
export function Trends({ today }: { today: DateKey }) {
  const { data } = useStore();
  const [id, setId] = useState('calories');
  const [range, setRange] = useState<Range>('7');
  const [at, setAt] = useState<number | null>(null);
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chips.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && chips.current) chips.current.scrollTo({ left: el.offsetLeft - 60, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [id]);

  const n = Number(range);
  const t = trend(id, data, today, n);
  const top = Math.max(1, ...t.days.map((d) => Math.max(d.value, d.goal ?? 0))) * 1.06;
  const name = FULL[id] ?? METRICS.find((m) => m.id === id)!.name;
  const day = at === null ? null : t.days[at];
  const best = t.days.reduce((a, b) => (b.value > a.value ? b : a));
  const unit = t.unit;

  const slide = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))));
  };

  return (
    <section aria-label="Trends">
      <div ref={chips} role="group" aria-label="What to look at" className="no-scrollbar relative -mx-5 flex gap-2 overflow-x-auto px-5 pb-3 md:mx-0 md:rounded-l-full md:px-0">
        {METRICS.map((m) => <Chip key={m.id} active={m.id === id} onClick={() => { setId(m.id); setAt(null); }}>{m.name}</Chip>)}
      </div>
      <Card className="p-5">
        <Segmented<Range> label="How far back" value={range} onChange={(r) => { setRange(r); setAt(null); }} options={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }]} />
        <div className="mt-5 flex items-end justify-between gap-3" aria-live="polite">
          <div className="min-w-0">
            <p className="text-[15px] text-muted">{day ? formatLong(day.date) : `${name}, ${t.sum ? 'total' : 'daily average'}`}</p>
            <p className="num title mt-1.5 text-[34px] font-bold">
              {day ? (day.logged ? fmt(day.value) : 'Nothing logged') : t.figure === null ? 'No data yet' : fmt(t.figure)}
              {(day ? day.logged : t.figure !== null) && <span className="text-[17px] font-semibold text-muted"> {unit}</span>}
            </p>
          </div>
          {t.days[0].goal !== null && <p className="num shrink-0 pb-0.5 text-[15px] text-muted">Goal <b className="font-semibold text-ink">{fmt((day ?? t.days[n - 1]).goal!)}</b></p>}
        </div>

        <div
          onPointerDown={slide}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons > 0) && slide(e)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setAt(null)}
          className="mt-4 flex h-40 touch-pan-y items-end border-b border-line"
          role="img"
          aria-label={`${name}: ${t.days.map((d) => `${formatShort(d.date)} ${d.logged ? `${fmt(d.value)} ${unit}` : 'nothing logged'}`).join(', ')}`}
        >
          {t.days.map((d, i) => (
            <span key={i} className="relative h-full flex-1">
              <span
                className={`absolute inset-x-0 bottom-0 mx-auto rounded-t-[4px] ${at !== null && at !== i ? 'opacity-45' : ''}`}
                style={{
                  width: n === 7 ? 24 : 'calc(100% - 2px)',
                  height: d.value > 0 ? `max(3px, ${(d.value / top) * 100}%)` : 0,
                  background: d.hit || d.goal === null ? 'var(--color-accent)' : 'var(--color-orange)',
                  transition: 'height 500ms var(--ease-out-quint), opacity 150ms',
                }}
              />
              {d.goal !== null && <span className="absolute inset-x-0 border-t-2 border-ink/40" style={{ bottom: `${(d.goal / top) * 100}%` }} />}
            </span>
          ))}
        </div>
        <div className="num mt-1.5 flex text-[12px] text-muted" aria-hidden>
          {n === 7
            ? t.days.map((d) => <span key={d.date} className={`flex-1 text-center ${d.date === today ? 'font-bold text-ink' : 'font-medium'}`}>{fromKey(d.date).toLocaleDateString('en-CA', { weekday: 'short' }).replace('.', '')}</span>)
            : <><span>{formatShort(t.days[0].date)}</span><span className="flex-1 text-center">{formatShort(t.days[15].date)}</span><span className="font-bold text-ink">Today</span></>}
        </div>
        {t.days[0].goal !== null && (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            <Key className="bg-accent">Goal met</Key>
            <Key className="bg-orange">Not met</Key>
            <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-ink/40" /> Goal{id === 'calories' ? ', higher after training' : ''}</span>
          </div>
        )}

        <dl className="mt-5 grid grid-cols-3 gap-2">
          <Fact label={t.sum ? 'Days trained' : 'Goal met'} value={t.counted ? (t.sum ? String(t.hits) : `${t.hits} of ${t.counted}`) : '–'} />
          <Fact label={n === 7 ? 'Vs prior 7' : 'Vs prior 30'} value={t.change === null ? '–' : `${t.change > 0 ? '+' : t.change < 0 ? '−' : ''}${fmt(Math.abs(t.change))}`} />
          <Fact label="Highest day" value={best.value ? fmt(best.value) : '–'} />
        </dl>
      </Card>
    </section>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return <span className="flex items-center gap-1.5"><span className={`size-3 rounded-[4px] ${className}`} /> {children}</span>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-soft px-3 py-3 max-[359px]:px-2">
      <dd className="num text-[18px] leading-none font-bold">{value}</dd>
      <dt className="mt-1.5 text-[13px] whitespace-nowrap text-muted max-[359px]:text-[11px]">{label}</dt>
    </div>
  );
}
