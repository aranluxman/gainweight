import { useMemo, useState } from 'react';
import { CalendarClock, Check, ChevronRight, Scale, SlidersHorizontal, TrendingDown, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { bestStreak, computeStreak, consistencyGrid, daysSinceWeighIn, gainStats, goalWeightAt, round1, twoWeekChange, weightSeries } from '../lib/logic';
import { ageNow, GOAL_LABEL, safeGoal } from '../lib/plan';
import { trackerInfo, trackerWeek, weightNote, weightProgress } from '../lib/trackers';
import { CustomizeGoals } from '../components/Goals';
import { Trends } from '../components/Trends';
import { useProgressPhotos } from '../components/Looks';
import { StrengthCard } from '../components/StrengthCard';
import { addDays, daysBetween, formatShort } from '../lib/dates';
import type { DateKey } from '../lib/types';
import { Bar, Card, Field, IconTile, PageHeader, PrimaryButton, ProfileLink, SecondaryButton, SectionTitle, inputClass } from '../components/ui';
import { Sheet } from '../components/Sheet';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function Progress({ today }: { today: DateKey }) {
  const { data, addWeighIn, removeWeighIn } = useStore();
  const toast = useToast();
  const { settings, weighIns } = data;
  const [sheet, setSheet] = useState(false);
  const [allWeighIns, setAllWeighIns] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');

  const photos = useProgressPhotos(today);
  const stats = gainStats(settings, weighIns);
  const goal = safeGoal(settings.goal, ageNow(settings, today));
  const note = weightNote(settings, twoWeekChange(settings, weighIns));
  const toGoal = weightProgress(settings, weighIns);
  // Moving the right way is green. Which way that is depends on the goal.
  const good = goal === 'maintain' ? toGoal.hit : goal === 'gain' ? stats.gained > 0 : stats.gained < 0;
  const sinceWeighIn = daysSinceWeighIn(settings, weighIns, today);
  const weighedToday = weighIns.some((w) => w.date === today);
  const grid = consistencyGrid(data, today, 4);
  const streak = computeStreak(data.days, today);
  const best = Math.max(streak, bestStreak(data.days));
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
    if (!Number.isFinite(w) || w < 50 || w > 700) return;
    addWeighIn(date, round1(w));
    setSheet(false);
    const diff = round1(w - stats.current);
    toast({ message: `Logged ${round1(w)} lb${weighIns.length ? ` (${diff >= 0 ? '+' : ''}${diff})` : ''}` });
  };

  const sorted = [...weighIns].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div>
      <PageHeader title="Progress" right={<ProfileLink />} />

      {sinceWeighIn >= 7 && !weighedToday && (
        <button onClick={openSheet} className="card press mb-4 flex w-full items-center gap-3.5 p-4 text-left">
          <IconTile color="#6593dd" size={44}>
            <CalendarClock size={21} />
          </IconTile>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold">Time for a weigh-in</span>
            <span className="block text-[14px] text-muted">
              {weighIns.length ? `Last one was ${sinceWeighIn} days ago.` : 'Log your first one.'} Before eating, same as always.
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-faint" />
        </button>
      )}

      {photos.reminder}

      <div className="two md:grid-rows-[auto_1fr]">
      <div>
      <Trends today={today} />
      {photos.section}
      <StrengthCard today={today} />

      <SectionTitle right={<span className="text-[15px] text-muted">This week</span>}>Your goals</SectionTitle>
      <div className="space-y-3">
        {settings.trackers.filter((id) => id !== 'weight' && trackerInfo(id)).map((id) => <WeekGoal key={id} id={id} today={today} />)}
      </div>
      <SecondaryButton className="mt-3 w-full" onClick={() => setCustomize(true)}><SlidersHorizontal size={18} /> Customize goals</SecondaryButton>
      <CustomizeGoals open={customize} onClose={() => setCustomize(false)} />

      </div>

      <div className="side md:row-span-2 md:row-start-1">
      <SectionTitle>Weight</SectionTitle>
      {note && (
        <div className="mb-3 flex items-start gap-3.5 rounded-[26px] bg-orange-soft p-4">
          <IconTile color="#f97316" size={44}>
            <TrendingDown size={21} />
          </IconTile>
          <div>
            <p className="text-[16px] font-semibold text-orange-text">{note.title}</p>
            <p className="mt-0.5 text-[14px] leading-relaxed text-orange-text">
              {note.body}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Start" value={settings.startWeight.toFixed(1)} />
        <Stat label="Now" value={stats.current.toFixed(1)} />
        <Stat
          label="Change"
          value={`${stats.gained > 0 ? '+' : ''}${stats.gained.toFixed(1)}`}
          tone={!weighIns.length || !stats.gained ? undefined : good ? 'green' : 'orange'}
        />
      </div>

      <Card className="mt-3 p-5">
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <p className="text-[16px] font-semibold">{GOAL_LABEL[goal]}{goal !== 'maintain' && <span className="num font-medium text-muted"> to {settings.goalWeight} lb</span>}</p>
          <p className="num text-[15px] text-muted">{toGoal.text}</p>
        </div>
        <Bar value={toGoal.pct} color={toGoal.hit || good ? undefined : 'var(--color-orange)'} />
      </Card>

      <Card className="mt-3 p-4 pb-3">
        <div className="flex items-baseline justify-between">
          <p className="text-[15px] font-semibold text-muted">Weight in pounds</p>
          <p className="num text-[14px] text-faint">Plan today {goalNow.toFixed(1)}</p>
        </div>
        <div className="-mx-2 mt-2 h-52">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid stroke="var(--color-line)" vertical={false} />
              <XAxis
                type="number"
                dataKey="x"
                domain={[0, chart.maxX]}
                ticks={Array.from({ length: Math.floor(chart.maxX / 7) + 1 }, (_, i) => i * 7).filter(
                  (_, i, a) => a.length <= 7 || i % Math.ceil(a.length / 6) === 0,
                )}
                tickFormatter={(x: number) => `W${Math.round(x / 7)}`}
                tick={{ fill: 'var(--color-faint)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[yMin, yTicks[yTicks.length - 1]]}
                ticks={yTicks}
                tick={{ fill: 'var(--color-faint)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={44}
              />
              <Tooltip
                cursor={{ stroke: 'var(--color-fill-2)' }}
                contentStyle={{ background: 'var(--color-card)', color: 'var(--color-ink)', border: '1px solid var(--color-line)', borderRadius: 16, fontSize: 14 }}
                labelFormatter={(x) => formatShort(addDays(settings.startDate, Number(x)))}
                formatter={(v, name) => [`${Number(v).toFixed(1)} lb`, name === 'goal' ? 'Plan' : 'Weight']}
              />
              <Line data={chart.goal} dataKey="goal" stroke="var(--color-faint)" strokeWidth={2} strokeDasharray="5 6" dot={false} isAnimationActive={false} />
              <Line
                data={chart.actual}
                dataKey="weight"
                stroke="var(--color-accent)"
                strokeWidth={3}
                dot={{ r: 3, fill: 'var(--color-accent)', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                animationDuration={700}
              />
              {lastPoint && <ReferenceDot x={lastPoint.x} y={lastPoint.weight} r={6} fill="var(--color-accent)" stroke="var(--color-card)" strokeWidth={3} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="num mt-1 text-[14px] text-muted">
          {stats.avgPerWeek === null ? (
            'Average shows after your first full week'
          ) : (
            <>
              Avg{' '}
              <span className={`font-semibold ${good ? 'text-accent-text' : 'text-ink'}`}>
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

      {sorted.length > 0 && (
        <>
          <SectionTitle>Weigh-ins</SectionTitle>
          <Card className="divide-y divide-line overflow-hidden">
            {(allWeighIns ? sorted : sorted.slice(0, 4)).map((w, i) => {
              const prev = sorted[i + 1]?.weight ?? settings.startWeight;
              const diff = round1(w.weight - prev);
              return (
                <div key={w.id} className="flex items-center gap-3 py-3 pr-2 pl-4">
                  <span className="flex-1 text-[15px] font-medium">{formatShort(w.date)}</span>
                  <span className={`num text-[14px] font-semibold text-muted`}>
                    {diff > 0 ? '+' : ''}
                    {diff.toFixed(1)}
                  </span>
                  <span className="num w-16 text-right text-[16px] font-bold">{w.weight.toFixed(1)}</span>
                  <button
                    onClick={() => removeWeighIn(w.id)}
                    aria-label={`Delete weigh-in ${formatShort(w.date)}`}
                    className="press grid size-11 place-items-center rounded-full text-faint active:text-danger"
                  >
                    <X size={16} />
                  </button>
                </div>
              );
            })}
            {sorted.length > 4 && <button onClick={() => setAllWeighIns(!allWeighIns)} aria-expanded={allWeighIns} className="h-14 w-full text-[15px] font-semibold text-muted active:bg-fill">{allWeighIns ? 'Show fewer' : `Show all ${sorted.length}`}</button>}
          </Card>
        </>
      )}

      </div>

      <div className="md:col-start-1">
      <SectionTitle right={<span className="num text-[15px] text-muted">Best streak {best} {best === 1 ? 'day' : 'days'}</span>}>Consistency</SectionTitle>
      <Card className="p-5">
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
                  className={`aspect-square rounded-[13px] ${
                    c.state === 'done'
                      ? 'bg-accent'
                      : c.state === 'today'
                        ? 'bg-orange-soft ring-2 ring-orange ring-inset'
                        : c.state === 'missed'
                          ? 'bg-track'
                          : 'border border-dashed border-line'
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
          <Legend className="bg-accent" label="All meals done" />
          <Legend className="bg-orange-soft ring-2 ring-orange ring-inset" label="Today" />
          <Legend className="bg-track" label="Not finished" />
        </div>
      </Card>
      </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Weekly weigh-in">
        <form onSubmit={save} className="space-y-4 pt-1">
          <p className="text-[14px] leading-relaxed text-muted">In the morning, after the bathroom, before you eat. Same day every week.</p>
          <Field label="Weight (lb)">
            <input
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              type="number"
              inputMode="decimal"
              step="0.1"
              min="50"
              max="700"
              className={`${inputClass} num h-16 text-center text-[32px] font-bold`}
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

/** One goal over the week: days hit, and a bar for each day. */
function WeekGoal({ id, today }: { id: string; today: DateKey }) {
  const { data } = useStore();
  const { days, hits } = trackerWeek(id, data, today);
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[16px] font-semibold">{trackerInfo(id)!.name}</p>
        <p className="num text-[15px] text-muted"><b className="font-semibold text-ink">{hits}</b> of 7 days</p>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-2">
        {days.map((d, i) => (
          <div key={d.date} role="img" aria-label={`${formatShort(d.date)}: ${d.future ? 'not yet' : `${d.value} of ${d.goal} ${d.unit}`}`}>
            <div className={`relative h-20 overflow-hidden rounded-[12px] ${d.future ? 'border border-dashed border-line' : 'bg-track'}`}>
              <div className="absolute inset-x-0 bottom-0 rounded-[12px]" style={{ height: `${Math.min(1, d.value / d.goal) * 100}%`, background: d.hit ? 'var(--color-accent)' : 'var(--color-orange)', transition: 'height 600ms var(--ease-out-quint)' }} />
              {d.hit && <Check size={16} strokeWidth={3.4} className="absolute bottom-2 left-1/2 -translate-x-1/2 text-accent-ink" />}
            </div>
            <span className={`mt-1.5 block text-center text-[12px] ${d.date === today ? 'font-bold' : 'font-medium text-muted'}`}>{DAY_LETTERS[i]}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'green' | 'orange' }) {
  return (
    <Card className="px-3.5 py-3">
      <p className="text-[14px] font-medium text-muted">{label}</p>
      <p className={`num mt-0.5 text-[26px] leading-tight font-bold max-[359px]:text-[20px] ${tone === 'green' ? 'text-accent-text' : tone === 'orange' ? 'text-orange-text' : ''}`}>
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
