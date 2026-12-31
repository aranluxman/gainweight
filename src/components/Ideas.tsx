import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Clock, LoaderCircle, Plus, RefreshCw } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { askMenu, askNext, codeOf, MAX_PHOTOS, shrinkPhoto, type AiIdea } from '../lib/ai';
import { nowText } from '../lib/context';
import { mealAhead, mealNow, MEALS } from '../lib/seed';
import type { DateKey, MealId } from '../lib/types';
import { AiProblem } from './ChatParts';
import { Sheet } from './Sheet';
import { Card, SecondaryButton } from './ui';

const nameOf = (id: string) => MEALS.find((m) => m.id === id)!.short;

/** One suggestion, with a button that logs it. */
function Idea({ idea, today, meal }: { idea: AiIdea; today: DateKey; meal: MealId }) {
  const { addFood } = useStore();
  const toast = useToast();
  const [added, setAdded] = useState(false);
  const eat = () => {
    const { why: _w, tweak: _t, minutes: _m, options: _o, dish: _d, meal: _own, ...food } = idea;
    const undo = addFood(today, { ...food, meal, portion: idea.portion || undefined });
    setAdded(true);
    toast({ message: `${idea.name}: ${idea.calories} cal to ${nameOf(meal)}`, action: { label: 'Undo', onClick: () => { undo(); setAdded(false); } } });
  };
  return (
    <Card className="p-5">
      <p className="text-[19px] leading-snug font-bold tracking-[-0.02em]">{idea.name}</p>
      <p className="num mt-1 flex flex-wrap items-center gap-x-1.5 text-[14px] text-muted">
        {[idea.portion, `${idea.calories} cal`, `${Math.round(idea.protein)} g protein`].filter(Boolean).join(' · ')}
        {idea.minutes ? <span className="flex items-center gap-1">· <Clock size={13} /> {idea.minutes} min</span> : null}
      </p>
      <p className="mt-2.5 text-[16px] leading-relaxed">{idea.why}</p>
      {idea.tweak && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{idea.tweak}</p>}
      <SecondaryButton className="mt-4 w-full" onClick={added ? undefined : eat}>{added ? <><Check size={18} /> Added</> : <><Plus size={18} /> I ate this</>}</SecondaryButton>
    </Card>
  );
}

const Wait = ({ children }: { children: ReactNode }) => (
  <div className="py-14 text-center" role="status">
    <LoaderCircle size={34} className="mx-auto animate-spin text-orange" />
    <p className="mt-4 text-[17px] font-semibold">{children}</p>
    <p className="mt-1 text-[15px] text-muted">Usually a few seconds.</p>
  </div>
);
const Note = () => <p className="pt-1 text-[13px] leading-relaxed text-muted">AI estimates, not medical advice. Check labels if you have an allergy.</p>;

/** "What should I eat next?" Three ideas from what's left today. */
export function EatNext({ open, onClose, today }: { open: boolean; onClose: () => void; today: DateKey }) {
  const { data } = useStore();
  const [ideas, setIdeas] = useState<AiIdea[]>([]);
  const [error, setError] = useState('');
  const call = useRef<AbortController | null>(null);
  /** What the ideas on screen were made for. Closing and opening again doesn't use up another request. */
  const madeFor = useRef('');
  /** Set when the ideas are asked for, so logging one doesn't rename the sheet. */
  const [meal, setMeal] = useState(mealNow);
  const food = data.days[today]?.food ?? [];
  const ahead = mealAhead(mealNow(), food.map((f) => f.meal));
  const sign = `${today} ${ahead} ${food.length}`;

  const run = async () => {
    call.current?.abort();
    const me = (call.current = new AbortController());
    setIdeas([]);
    setMeal(ahead);
    setError('');
    madeFor.current = '';
    try {
      const got = await askNext(nowText(data, today, nameOf(ahead).toLowerCase()), me.signal);
      if (me.signal.aborted) return;
      madeFor.current = sign;
      setIdeas(got);
    } catch (err) {
      if (!me.signal.aborted) setError(codeOf(err));
    }
  };
  useEffect(() => {
    if (!open) return call.current?.abort();
    if (madeFor.current !== sign) void run();
    // Only when it opens. Logging one of the ideas shouldn't replace the others.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} title={`Ideas for ${nameOf(meal).toLowerCase()}`} tall>
      {error ? <AiProblem code={error} onRetry={() => void run()} /> : !ideas.length ? <Wait>Checking what you still need</Wait> : (
        <div className="fade-up space-y-3">
          {ideas.map((i, n) => <Idea key={`${n} ${i.name}`} idea={i} today={today} meal={meal} />)}
          <SecondaryButton className="w-full" onClick={() => void run()}><RefreshCw size={17} /> Three other ideas</SecondaryButton>
          <Note />
        </div>
      )}
    </Sheet>
  );
}

/** Photos of a menu in, best orders out. */
export function MenuScan({ open, onClose, files, today }: { open: boolean; onClose: () => void; files: File[]; today: DateKey }) {
  const { data } = useStore();
  const [res, setRes] = useState<{ picks: AiIdea[]; tip: string } | null>(null);
  const [error, setError] = useState('');
  const call = useRef<AbortController | null>(null);

  const run = async () => {
    call.current?.abort();
    const me = (call.current = new AbortController());
    setRes(null);
    setError('');
    try {
      // Bigger than for food, because the letters are small.
      const images = await Promise.all(files.slice(0, MAX_PHOTOS).map((f) => shrinkPhoto(f, 1400)));
      const got = await askMenu({ images, now: nowText(data, today, nameOf(mealNow()).toLowerCase()) }, me.signal);
      if (!me.signal.aborted) setRes(got);
    } catch (err) {
      if (!me.signal.aborted) setError(codeOf(err));
    }
  };
  useEffect(() => {
    if (!open) return;
    void run();
    return () => call.current?.abort();
    // App gives every new photo its own sheet, so once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} title="What to order" tall>
      {error ? <AiProblem code={error} onRetry={() => void run()} /> : !res ? <Wait>Reading the menu</Wait> : (
        <div className="fade-up space-y-3">
          {res.picks.map((i, n) => <Idea key={`${n} ${i.name}`} idea={i} today={today} meal={mealNow()} />)}
          {res.tip && <p className="rounded-[20px] bg-soft p-4 text-[15px] leading-relaxed">{res.tip}</p>}
          <Note />
        </div>
      )}
    </Sheet>
  );
}
