import { useState, type FormEvent } from 'react';
import { Dumbbell, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { LIFTS, readResult, results, showChange, showResult, type LiftId, type Strength } from '../lib/strength';
import { formatFull, formatShort } from '../lib/dates';
import { timeBetween } from '../lib/looks';
import type { DateKey } from '../lib/types';
import { Sheet } from './Sheet';
import { Card, Chevron, Collapse, Field, inputClass, PrimaryButton, SecondaryButton, SectionTitle } from './ui';

/** Then vs now: the first result next to the newest, and every one in between. */
export function StrengthCard({ today }: { today: DateKey }) {
  const { data } = useStore();
  const [open, setOpen] = useState<LiftId | null>(null);
  const [sheet, setSheet] = useState(false);
  const rows = LIFTS.map((l) => ({ ...l, list: results(data.days, l.id) }));
  return (
    <>
      <SectionTitle right={<span className="text-[15px] text-muted">Then vs now</span>}>Strength</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {rows.map((r) => <LiftRow key={r.id} {...r} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} />)}
      </Card>
      <SecondaryButton className="mt-3 w-full" onClick={() => setSheet(true)}><Dumbbell size={18} /> Log a strength test</SecondaryButton>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Strength test">{sheet && <StrengthForm today={today} onDone={() => setSheet(false)} />}</Sheet>
    </>
  );
}

function LiftRow({ id, name, list, open, onToggle }: { id: LiftId; name: string; list: ReturnType<typeof results>; open: boolean; onToggle: () => void }) {
  const { removeStrength } = useStore();
  const toast = useToast();
  const [first, last] = [list[0], list.at(-1)];
  if (!first || !last)
    return (
      <div className="flex min-h-[68px] items-center justify-between gap-3 px-4">
        <p className="text-[16px] font-semibold">{name}</p>
        <p className="text-[14px] text-muted">No results yet</p>
      </div>
    );
  const change = last.value - first.value;
  const drop = (date: DateKey) => {
    const undo = removeStrength(date, id);
    toast({ message: `${name} on ${formatShort(date)} removed`, action: { label: 'Undo', onClick: undo } });
  };
  return (
    <div>
      <button onClick={onToggle} aria-expanded={open} aria-controls={`lift-${id}`} className="flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left active:bg-fill">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold">{name}</span>
          <span className="num block text-[14px] text-muted">{list.length > 1 ? <><span className={change > 0 ? 'font-semibold text-accent-text' : ''}>{showChange(id, change)}</span> in {timeBetween(first.date, last.date)}</> : formatFull(first.date)}</span>
        </span>
        <span className="num shrink-0 text-[20px] font-bold">
          {list.length > 1 && <span className="font-medium text-muted">{showResult(id, first.value)} <span aria-label="to">→</span> </span>}
          {showResult(id, last.value)}
        </span>
        <Chevron open={open} />
      </button>
      <Collapse open={open} id={`lift-${id}`}>
        <ul className="mx-4 mb-4 divide-y divide-line rounded-[18px] bg-soft pr-1 pl-3.5">
          {[...list].reverse().map((r) => (
            <li key={r.date} className="flex h-12 items-center gap-2">
              <span className="num flex-1 text-[15px]">{formatFull(r.date)}</span>
              <span className="num text-[15px] font-semibold">{showResult(id, r.value)}</span>
              <button onClick={() => drop(r.date)} aria-label={`Delete ${name} from ${formatFull(r.date)}`} className="press grid size-11 place-items-center rounded-full text-faint active:text-danger"><X size={16} /></button>
            </li>
          ))}
        </ul>
      </Collapse>
    </div>
  );
}

function StrengthForm({ today, onDone }: { today: DateKey; onDone: () => void }) {
  const { data, logStrength } = useStore();
  const toast = useToast();
  const [date, setDate] = useState(today);
  const [typed, setTyped] = useState({ pushups: '', pullups: '', min: '', sec: '' });
  const [error, setError] = useState('');
  const set = (k: keyof typeof typed) => (e: { target: { value: string } }) => { setTyped({ ...typed, [k]: e.target.value }); setError(''); };
  const last = (id: LiftId) => { const r = results(data.days, id).at(-1); return r ? `Last: ${showResult(id, r.value)}` : undefined; };

  const save = (e: FormEvent) => {
    e.preventDefault();
    const out: Strength = {};
    for (const [id, a, b] of [['pushups', typed.pushups, ''], ['pullups', typed.pullups, ''], ['plank', typed.sec, typed.min]] as [LiftId, string, string][]) {
      if (!a && !b) continue;
      const value = readResult(id, a, b);
      if (value === null) return setError(`Check the number for ${LIFTS.find((l) => l.id === id)!.name.toLowerCase()}. Whole numbers only.`);
      out[id] = value;
    }
    if (!Object.keys(out).length) return setError('Fill in at least one.');
    if (date > today) return setError('That date hasn’t happened yet.');
    logStrength(date, out);
    toast({ message: 'Strength test logged' });
    onDone();
  };
  const num = (k: keyof typeof typed, label: string) => <input value={typed[k]} onChange={set(k)} aria-label={label} type="number" inputMode="numeric" min="0" step="1" placeholder="0" className={`${inputClass} num text-center text-[22px] font-bold`} />;
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <p className="text-[14px] leading-relaxed text-muted">The most you can do in one go with good form. Skip any you didn’t do.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Push-ups" hint={last('pushups')}>{num('pushups', 'Push-ups')}</Field>
        <Field label="Pull-ups" hint={last('pullups')}>{num('pullups', 'Pull-ups')}</Field>
      </div>
      <div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Plank, minutes">{num('min', 'Plank minutes')}</Field>
          <Field label="Seconds">{num('sec', 'Plank seconds')}</Field>
        </div>
        {last('plank') && <p className="mt-1 text-[13px] text-faint">{last('plank')}</p>}
      </div>
      <Field label="Date"><input type="date" value={date} min="2000-01-01" max={today} onChange={(e) => setDate(e.target.value || today)} className={inputClass} required /></Field>
      {error && <p role="alert" className="text-[15px] text-danger">{error}</p>}
      <PrimaryButton type="submit">Save</PrimaryButton>
    </form>
  );
}
