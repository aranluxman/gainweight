import { ArrowDown, ArrowUp, Check, Plus } from 'lucide-react';
import { useStore } from '../state/store';
import type { DateKey } from '../lib/types';
import { MAX_TRACKERS, trackerDay, trackerInfo, TRACKERS, weightProgress } from '../lib/trackers';
import { Sheet } from './Sheet';
import { Bar, Card } from './ui';

const fmt = (n: number) => n.toLocaleString('en-CA', { maximumFractionDigits: 1 });

/** Today's standing on the goals you picked. */
export function GoalBars({ date }: { date: DateKey }) {
  const { data } = useStore();
  const { settings: s } = data;
  const list = s.trackers.filter(trackerInfo);
  return (
    <Card className="divide-y divide-line px-5">
      {list.map((id) => {
        const w = id === 'weight' ? weightProgress(s, data.weighIns) : null;
        const d = w ? null : trackerDay(id, data.days[date], s);
        const hit = w ? w.hit : d!.hit;
        return (
          <div key={id} className="py-4">
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <span className="flex items-center gap-1.5 text-[16px] font-semibold">
                {trackerInfo(id)!.name} {hit && <Check size={16} strokeWidth={3} className="text-accent-text" aria-label="Done" />}
              </span>
              <span className="num text-[15px] text-muted">{w ? w.text : <><b className="font-semibold text-ink">{fmt(Math.round(d!.value * 10) / 10)}</b> of {fmt(d!.goal)} {d!.unit}</>}</span>
            </div>
            <Bar value={w ? w.pct : d!.value / d!.goal} color={hit ? undefined : 'var(--color-orange)'} />
          </div>
        );
      })}
      {!list.length && <p className="py-6 text-center text-[15px] text-muted">No goals picked yet. Tap Customize to add some.</p>}
    </Card>
  );
}

/** Pick which goals to follow, and their order. */
export function CustomizeGoals({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings } = useStore();
  const picked = data.settings.trackers.filter(trackerInfo);
  const set = (trackers: string[]) => updateSettings({ trackers });
  const move = (i: number, d: -1 | 1) => {
    const next = [...picked];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    set(next);
  };
  const full = picked.length >= MAX_TRACKERS;
  return (
    <Sheet open={open} onClose={onClose} title="Your goals" tall>
      <p className="text-[15px] leading-relaxed text-muted">Pick up to {MAX_TRACKERS}. They show on Home and Progress.</p>
      {picked.length > 0 && (
        <>
          <h3 className="mt-5 text-[15px] font-medium text-muted">Following</h3>
          <ul className="divide-y divide-line">
            {picked.map((id, i) => (
              <li key={id} className="flex min-h-[64px] items-center gap-1">
                <span className="min-w-0 flex-1 text-[17px] font-semibold">{trackerInfo(id)!.name}</span>
                <button onClick={() => move(i, -1)} disabled={!i} aria-label={`Move ${trackerInfo(id)!.name} up`} className="press grid size-11 place-items-center rounded-full text-muted disabled:opacity-25"><ArrowUp size={19} /></button>
                <button onClick={() => move(i, 1)} disabled={i === picked.length - 1} aria-label={`Move ${trackerInfo(id)!.name} down`} className="press grid size-11 place-items-center rounded-full text-muted disabled:opacity-25"><ArrowDown size={19} /></button>
                <button onClick={() => set(picked.filter((x) => x !== id))} aria-label={`Stop following ${trackerInfo(id)!.name}`} className="press grid size-11 place-items-center"><span className="grid size-7 place-items-center rounded-full bg-accent text-accent-ink"><Check size={16} strokeWidth={3.2} /></span></button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mt-6 text-[15px] font-medium text-muted">{full ? 'Take one off to add another' : 'Add a goal'}</h3>
      <ul className="divide-y divide-line">
        {TRACKERS.filter((t) => !picked.includes(t.id)).map((t) => (
          <li key={t.id}>
            <button onClick={() => set([...picked, t.id])} disabled={full} className="flex min-h-[68px] w-full items-center gap-3 py-2.5 text-left disabled:opacity-40">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{t.name}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-muted">{t.hint}</span>
              </span>
              <span className="mr-2 grid size-7 shrink-0 place-items-center rounded-full bg-fill"><Plus size={16} strokeWidth={2.6} /></span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
