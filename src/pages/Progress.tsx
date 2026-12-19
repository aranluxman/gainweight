import { useMemo, useState } from 'react';
import { CalendarClock, Scale, TrendingDown, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import {
  consistencyGrid,
  daysSinceWeighIn,
  eggHistory,
  gainStats,
  goalWeightAt,
  isNotMoving,
  round1,
  weightSeries,
} from '../lib/logic';
import { addDays, daysBetween, formatShort, fromKey } from '../lib/dates';
import type { DateKey } from '../lib/types';
import { Card, Field, PageHeader, PrimaryButton, SectionLabel, inputClass } from '../components/ui';
import { Sheet } from '../components/Sheet';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function Progress({ today }: { today: DateKey }) {
  const { data, addWeighIn, removeWeighIn } = useStore();
  const toast = useToast();
  const { settings, weighIns } = data;
  const [sheet, setSheet] = useState(false);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');

  const stats = gainStats(settings, weighIns);
  const notMoving = isNotMoving(settings, weighIns);
  const sinceWeighIn = daysSinceWeighIn(settings, weighIns, today);
  const isSunday = fromKey(today).getDay() === 0;
  const weighedToday = weighIns.some((w) => w.date === today);
  const grid = consistencyGrid(data, today, 4);
  const eggs = eggHistory(data.days, today, 6);
  const goalNow = goalWeightAt(settings, today);

  const chart = useMemo(() => {
    const series = weightSeries(settings, weighIns);
    const last = series[series.length - 1].date;
    // Show at least 4 weeks of runway so the goal line has a direction from day one.
    const endKey = [last, today, addDays(settings.startDate, 28)].sort().at(-1)!;
    const toX = (k: DateKey) => daysBetween(settings.startDate, k);
    return {
      actual: series.map((p) => ({ x: toX(p.date), weight: p.weight, date: p.date })),
      goal: [
        { x: 0, goal: settings.startWeight },
        { x: toX(endKey), goal: goalWeightAt(settings, endKey) },
      ],
      maxX: toX(endKey),
    };
  }, [settings, weighIns, today]);

  const yValues = [...chart.actual.map((p) => p.weight), ...chart.goal.map((g) => g.goal)];
  const yMin = Math.floor(Math.min(...yValues) - 1);
  const yMax = Math.ceil(Math.max(...yValues) + 1);
  const yStep = Math.max(1, Math.ceil((yMax - yMin) / 4));
  const yTicks = Array.from({ length: Math.floor((yMax - yMin) / yStep) + 1 }, (_, i) => yMin + i * yStep);
  const lastPoint = chart.actual[chart.actual.length - 1];

  const openSheet = () => {
    setDate(today);
    const last = [...weighIns].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    setWeight(last ? String(last.weight) : String(settings.startWeight));
    setSheet(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weight);
    if (!Number.isFinite(w) || w < 50 || w > 400) return;
    addWeighIn(date, round1(w));
    setSheet(false);
    const diff = round1(w - stats.current);
    toast({ message: `Logged ${round1(w)} lb${weighIns.length ? ` (${diff >= 0 ? '+' : ''}${diff})` : ''}` });
  };

  const sorted = [...weighIns].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="pb-6">
      <PageHeader title="Progress" />

      {sinceWeighIn >= 7 && !weighedToday && (
        <Card className="fade-up mb-3 flex items-center gap-3 p-4 ring-1 ring-accent/25">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
            <CalendarClock size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold">{isSunday ? 'It’s weigh-in morning' : 'Time for a weigh-in'}</p>
            <p className="text-[13px] text-muted">
              {weighIns.length ? `Last one was ${sinceWeighIn} days ago.` : 'Log your first one.'} Before eating, same as always.
            </p>
          </div>
        </Card>
      )}

      {notMoving && (
        <Card className="fade-up mb-3 flex items-start gap-3 bg-orange-soft p-4 ring-1 ring-orange/30">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange/15 text-orange">
            <TrendingDown size={20} />
          </span>
          <div>
            <p className="text-[16px] font-bold text-orange">Not moving?</p>
            <p className="mt-0.5 text-[14px] leading-relaxed text-orange/85">
              Weight hasn’t gone up in 2 weeks. Add one more snack or a bigger rice portion.
            </p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Start" value={settings.startWeight.toFixed(1)} />
        <Stat label="Now" value={stats.current.toFixed(1)} />
        <Stat
          label="Gained"
          value={`${stats.gained > 0 ? '+' : ''}${stats.gained.toFixed(1)}`}
          tone={stats.gained > 0 ? 'green' : stats.gained < 0 ? 'orange' : undefined}
        />
      </div>

      <Card className="mt-3 p-4 pb-3">
        <div className="flex items-baseline justify-between">
          <p className="text-[15px] font-semibold text-muted">Weight (lb) vs goal</p>
          <p className="num text-[13px] text-faint">Goal today {goalNow.toFixed(1)}</p>
        </div>
        <div className="-mx-2 mt-2 h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid stroke="rgb(255 255 255 / 0.05)" vertical={false} />
              <XAxis
                type="number"
                dataKey="x"
                domain={[0, chart.maxX]}
                ticks={Array.from({ length: Math.floor(chart.maxX / 7) + 1 }, (_, i) => i * 7).filter(
                  (_, i, a) => a.length <= 7 || i % Math.ceil(a.length / 6) === 0,
                )}
                tickFormatter={(x: number) => `W${Math.round(x / 7)}`}
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[yMin, yTicks[yTicks.length - 1]]}
                ticks={yTicks}
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={44}
              />
              <Tooltip
                cursor={{ stroke: 'rgb(255 255 255 / 0.15)' }}
                contentStyle={{ background: '#1d2530', border: '1px solid rgb(255 255 255 / 0.08)', borderRadius: 12, fontSize: 13 }}
                labelFormatter={(x) => formatShort(addDays(settings.startDate, Number(x)))}
                formatter={(v, name) => [`${Number(v).toFixed(1)} lb`, name === 'goal' ? 'Goal' : 'Weight']}
              />
              <Line data={chart.goal} dataKey="goal" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 6" dot={false} isAnimationActive={false} />
              <Line
                data={chart.actual}
                dataKey="weight"
                stroke="#22c55e"
                strokeWidth={3}
                dot={{ r: 3, fill: '#22c55e', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                animationDuration={700}
              />
              {lastPoint && <ReferenceDot x={lastPoint.x} y={lastPoint.weight} r={6} fill="#22c55e" stroke="#0b0f14" strokeWidth={3} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="num mt-1 text-[14px] text-muted">
          {stats.avgPerWeek === null ? (
            'Average shows after your first full week'
          ) : (
            <>
              Avg{' '}
              <span className={stats.avgPerWeek >= settings.weeklyGainGoal * 0.8 ? 'font-semibold text-accent' : 'font-semibold text-ink'}>
                {stats.avgPerWeek > 0 ? '+' : ''}
                {stats.avgPerWeek.toFixed(2)} lb
              </span>{' '}
              per week · {Math.floor(stats.weeks)} {Math.floor(stats.weeks) === 1 ? 'week' : 'weeks'} tracked
            </>
          )}
        </p>
      </Card>

      <PrimaryButton className="mt-4" onClick={openSheet}>
        <Scale size={20} /> Log weekly weigh-in
      </PrimaryButton>

      <SectionLabel>Consistency</SectionLabel>
      <Card className="p-4">
        <div className="grid grid-cols-7 gap-2 pb-2">
          {DAY_LETTERS.map((d, i) => (
            <span key={i} className="text-center text-[12px] font-semibold text-faint">
              {d}
            </span>
          ))}
        </div>
        <div className="space-y-2">
          {grid.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-2">
              {week.map((c) => (
                <div
                  key={c.date}
                  title={`${formatShort(c.date)}: ${c.state}`}
                  className={`aspect-square rounded-[10px] ${
                    c.state === 'done'
                      ? 'bg-accent'
                      : c.state === 'today'
                        ? 'bg-orange/20 ring-2 ring-orange ring-inset'
                        : c.state === 'missed'
                          ? 'bg-white/10'
                          : 'bg-white/[0.03]'
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
          <Legend className="bg-accent" label="All meals + smoothie" />
          <Legend className="bg-orange/20 ring-2 ring-orange ring-inset" label="Today" />
          <Legend className="bg-white/10" label="Missed" />
        </div>
      </Card>

      <SectionLabel>Eggs per week</SectionLabel>
      <Card className="p-4">
        <div className="flex h-36 items-end gap-2.5">
          {eggs.map((w, i) => {
            const pct = Math.min(1, w.total / settings.eggGoalWeek);
            const hit = w.total >= settings.eggGoalWeek;
            const current = i === eggs.length - 1;
            return (
              <div key={w.weekOf} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className={`num text-[12px] font-bold ${hit ? 'text-accent' : 'text-muted'}`}>{w.total}</span>
                <div className="relative w-full flex-1 overflow-hidden rounded-lg bg-white/[0.05]">
                  <div
                    className={`absolute inset-x-0 bottom-0 rounded-lg ${hit ? 'bg-accent' : current ? 'bg-accent/60' : 'bg-white/25'}`}
                    style={{ height: `${pct * 100}%`, transition: 'height 600ms var(--ease-out-quint)' }}
                  />
                </div>
                <span className={`text-[11px] ${current ? 'font-semibold text-ink' : 'text-faint'}`}>
                  {current ? 'Now' : formatShort(w.weekOf).replace(/\.$/, '')}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-muted">Goal: {settings.eggGoalWeek} eggs a week (Mon to Sun)</p>
      </Card>

      {sorted.length > 0 && (
        <>
          <SectionLabel>Weigh-ins</SectionLabel>
          <Card className="divide-y divide-line overflow-hidden">
            {sorted.map((w, i) => {
              const prev = sorted[i + 1]?.weight ?? settings.startWeight;
              const diff = round1(w.weight - prev);
              return (
                <div key={w.id} className="flex items-center gap-3 py-3 pr-2 pl-4">
                  <span className="flex-1 text-[15px] font-medium">{formatShort(w.date)}</span>
                  <span className={`num text-[13px] font-semibold ${diff > 0 ? 'text-accent' : diff < 0 ? 'text-orange' : 'text-muted'}`}>
                    {diff > 0 ? '+' : ''}
                    {diff.toFixed(1)}
                  </span>
                  <span className="num w-16 text-right text-[16px] font-bold">{w.weight.toFixed(1)}</span>
                  <button
                    onClick={() => removeWeighIn(w.id)}
                    aria-label={`Delete weigh-in ${formatShort(w.date)}`}
                    className="press grid size-9 place-items-center rounded-full text-faint active:text-danger"
                  >
                    <X size={16} />
                  </button>
                </div>
              );
            })}
          </Card>
        </>
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Weekly weigh-in">
        <form onSubmit={save} className="space-y-4 pt-1">
          <p className="text-[14px] leading-relaxed text-muted">Sunday morning, after the bathroom, before you eat. Same every week.</p>
          <Field label="Weight (lb)">
            <input
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              type="number"
              inputMode="decimal"
              step="0.1"
              min="50"
              max="400"
              className={`${inputClass} num h-16 text-center text-[32px] font-extrabold`}
              autoFocus
              required
            />
          </Field>
          <Field label="Date">
            <input type="date" value={date} max={today} min={settings.startDate} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
          </Field>
          <PrimaryButton type="submit">Save weigh-in</PrimaryButton>
        </form>
      </Sheet>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'green' | 'orange' }) {
  return (
    <Card className="px-3.5 py-3">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className={`num mt-0.5 text-[26px] leading-tight font-extrabold ${tone === 'green' ? 'text-accent' : tone === 'orange' ? 'text-orange' : ''}`}>
        {value}
      </p>
    </Card>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-3 rounded-[4px] ${className}`} /> {label}
    </span>
  );
}
