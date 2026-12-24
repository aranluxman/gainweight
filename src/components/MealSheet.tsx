import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, ImagePlus, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { MEALS } from '../lib/seed';
import { dayTotals } from '../lib/logic';
import { maxDiet } from '../lib/diet';
import { formatLong } from '../lib/dates';
import { mealInsight, type Effect } from '../lib/insight';
import { MICROS, microGoals, tidy } from '../lib/nutrients';
import { aiError, askMeal, codeOf, shrinkPhoto, type AiFood } from '../lib/ai';
import { loadChat, saveChat, type ChatMessage } from '../lib/cloud';
import { uid } from '../lib/id';
import type { DateKey, DayLog, FoodEntry, MealId } from '../lib/types';
import { SendBox } from './AiSheet';
import { Macros } from './AddFoodSheet';
import { MealIcon } from './FoodIcon';
import { Photo, usePicker } from './Photo';
import { Sheet } from './Sheet';
import { PrimaryButton, SecondaryButton } from './ui';

/** Every photo on a meal: the ones food was scanned from, plus any added by hand. */
export const mealPhotos = (day: DayLog | undefined, meal: MealId): string[] => [
  ...new Set([...(day?.food ?? []).flatMap((f) => (f.meal === meal && f.photo ? [f.photo] : [])), ...(day?.photos?.[meal] ?? [])]),
];

const ASK = ['What will this do in my body?', 'How will I feel after?', 'What should I add next time?'];

type Msg = ChatMessage & { foods?: AiFood[] };

interface Props {
  open: boolean;
  date: DateKey;
  today: DateKey;
  meal: MealId;
  onClose: () => void;
  onAdd: () => void;
}

/** One meal in full: photos, what was in it, what it does for you, and a chat about it. */
export function MealSheet({ open, date, today, meal, onClose, onAdd }: Props) {
  const { data, user, addFood, addPhoto, addMealPhoto, removeMealPhoto, removeFood } = useStore();
  const toast = useToast();
  const day = data.days[date];
  const food = (day?.food ?? []).filter((f) => f.meal === meal);
  const photos = mealPhotos(day, meal);
  const label = MEALS.find((m) => m.id === meal)!.label;
  const insight = mealInsight(food, data.settings, maxDiet(data.settings, date));

  const [chat, setChat] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<{ code: string; text: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const call = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    // Old messages are a bonus: with no internet the rest of the sheet still works.
    loadChat(date, meal).then((old) => live && setChat((now) => [...old, ...now.filter((m) => !old.some((o) => o.id === m.id))]), () => {});
    return () => {
      live = false;
      call.current?.abort();
    };
  }, [open, date, meal]);

  const picker = usePicker(async (file) => {
    try {
      addMealPhoto(date, meal, addPhoto('meals', await shrinkPhoto(file)));
    } catch {
      toast({ message: aiError('photo')[0] });
    }
  });

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || waiting) return;
    const mine: Msg = { id: uid(), role: 'user', content: q };
    const history = chat.slice(-10).map((m) => ({ role: m.role, text: m.content }));
    setError(null);
    setText('');
    setWaiting(true);
    setChat((c) => [...c, mine]);
    scrollDown();
    const me = (call.current = new AbortController());
    try {
      const res = await askMeal({ meal: describeMeal(label, food), text: q, history }, me.signal);
      if (me.signal.aborted) return;
      const answer: Msg = { id: uid(), role: 'assistant', content: res.reply };
      setChat((c) => [...c, { ...answer, foods: res.foods.length ? res.foods : undefined }]);
      saveChat(user.id, date, meal, [mine, answer]).catch(() => {});
    } catch (err) {
      if (me.signal.aborted) return;
      // Put the question back, so nothing has to be typed twice.
      setChat((c) => c.filter((m) => m.id !== mine.id));
      setText(q);
      setError({ code: codeOf(err), text: q });
    } finally {
      if (call.current === me) setWaiting(false);
      scrollDown();
    }
  };
  const scrollDown = () => requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));

  const addSuggested = (msg: Msg) => {
    const undos = msg.foods!.map(({ meal: _m, ...f }) => addFood(date, { ...f, meal, portion: f.portion || undefined }));
    setChat((c) => c.map((m) => (m.id === msg.id ? { ...m, foods: undefined } : m)));
    toast({ message: `Added to ${label}`, action: { label: 'Undo', onClick: () => undos.reverse().forEach((u) => u()) } });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={label}
      tall
      footer={
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void send(text); }}>
          <SendBox value={text} onChange={setText} label="Ask about this meal" placeholder="Ask or add anything" send="Send" />
        </form>
      }
    >
      {picker.field}
      <p className="-mt-1 mb-4 text-[15px] text-muted">{date === today ? 'Today' : formatLong(date)}</p>

      {photos.length > 0 && (
        <div className="no-scrollbar -mx-5 mb-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5">
          {photos.map((p) => (
            <figure key={p} className={`relative shrink-0 snap-start overflow-hidden rounded-[24px] bg-track ${photos.length === 1 ? 'w-full' : 'w-[82%]'}`}>
              <Photo path={p} alt={`Your ${label.toLowerCase()}`} className="h-60 w-full" fallback={<span className="grid h-60 place-items-center px-6 text-center text-[15px] text-muted">This photo can’t load right now</span>} />
              <button
                onClick={() => {
                  const undo = removeMealPhoto(date, meal, p);
                  toast({ message: 'Photo removed', action: { label: 'Undo', onClick: undo } });
                }}
                aria-label="Remove photo"
                className="press absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-full bg-black/55 text-white"
              ><Trash2 size={18} /></button>
            </figure>
          ))}
        </div>
      )}

      {food.length ? (
        <>
          <Macros n={dayTotals({ checks: {}, food })} />
          <h3 className="mt-7 text-[19px] font-bold tracking-[-0.02em]">What you ate</h3>
          <ul className="mt-1 divide-y divide-line">
            {food.map((f) => (
              <FoodRow
                key={f.id}
                f={f}
                onRemove={() => {
                  const undo = removeFood(date, f.id);
                  toast({ message: `${f.name} removed`, action: { label: 'Undo', onClick: undo } });
                }}
              />
            ))}
          </ul>
        </>
      ) : (
        <p className="py-3 text-[16px] leading-relaxed text-muted">Nothing logged here yet. Add food, or just tell the chat below what you had.</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <SecondaryButton onClick={onAdd}><Plus size={18} /> Add food</SecondaryButton>
        <SecondaryButton onClick={picker.open}><ImagePlus size={18} /> Add photo</SecondaryButton>
      </div>

      {insight && (
        <>
          <h3 className="mt-8 text-[19px] font-bold tracking-[-0.02em]">What it does for you</h3>
          <ul className="mt-3 space-y-4">
            {insight.effects.map((e) => <EffectRow key={e.id} e={e} />)}
          </ul>
          <h3 className="mt-8 text-[19px] font-bold tracking-[-0.02em]">How you’ll likely feel</h3>
          <ol className="mt-3">
            {insight.feel.map((x, i) => (
              <li key={x.when} className="relative flex gap-4 pb-5 last:pb-0">
                {i < insight.feel.length - 1 && <span aria-hidden className="absolute top-4 bottom-[-4px] left-[5px] w-0.5 bg-line" />}
                <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-full bg-orange" />
                <span>
                  <span className="block text-[15px] font-semibold">{x.when}</span>
                  <span className="mt-0.5 block text-[15px] leading-relaxed text-muted">{x.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[13px] leading-relaxed text-muted">Estimates from what you logged. Everyone reacts a bit differently, and this isn’t medical advice.</p>
        </>
      )}

      <h3 className="mt-8 text-[19px] font-bold tracking-[-0.02em]">Ask about this meal</h3>
      <div className="mt-3 space-y-3" aria-live="polite">
        {!chat.length && !waiting && (
          <div className="space-y-2">
            {ASK.map((q) => (
              <button key={q} onClick={() => void send(q)} disabled={!food.length} className="press block min-h-12 w-full rounded-[18px] bg-fill px-4 py-3 text-left text-[15px] font-medium active:bg-fill-2 disabled:opacity-40">{q}</button>
            ))}
          </div>
        )}
        {chat.map((m) =>
          m.role === 'user' ? (
            <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-[22px] rounded-br-lg bg-solid px-4 py-2.5 text-[16px] leading-snug whitespace-pre-wrap text-on-solid">{m.content}</p>
          ) : (
            <div key={m.id} className="fade-up max-w-[92%]">
              <p className="rounded-[22px] rounded-bl-lg bg-fill px-4 py-3 text-[16px] leading-relaxed whitespace-pre-wrap">{m.content}</p>
              {m.foods && (
                <button onClick={() => addSuggested(m)} className="press mt-2 flex min-h-11 items-center gap-2 rounded-full bg-accent-soft px-4 py-2 text-left text-[15px] font-semibold text-accent-text">
                  <Plus size={18} strokeWidth={2.6} className="shrink-0" />
                  <span className="num">{m.foods.map((f) => f.name).join(', ')} ({m.foods.reduce((n, f) => n + f.calories, 0)} cal)</span>
                </button>
              )}
            </div>
          ),
        )}
        {waiting && <p className="flex w-fit items-center gap-2 rounded-[22px] rounded-bl-lg bg-fill px-4 py-3 text-[15px] text-muted" role="status"><LoaderCircle size={17} className="animate-spin" /> Thinking</p>}
        {error && (
          <div role="alert" className="rounded-[20px] bg-danger-soft p-4">
            <p className="text-[16px] font-semibold text-danger">{aiError(error.code)[0]}</p>
            <p className="mt-0.5 text-[15px] leading-snug text-danger">{aiError(error.code)[1]}</p>
            {error.code !== 'limit' && <PrimaryButton className="mt-3 !h-12" onClick={() => void send(error.text)}>Try again</PrimaryButton>}
          </div>
        )}
        <div ref={end} />
      </div>
    </Sheet>
  );
}

const DOT = { good: 'bg-accent', info: 'bg-fat', low: 'bg-orange' };
function EffectRow({ e }: { e: Effect }) {
  return (
    <li className="flex gap-3.5">
      <span aria-hidden className={`mt-[7px] size-2.5 shrink-0 rounded-full ${DOT[e.tone]}`} />
      <span>
        <span className="block text-[16px] font-semibold">{e.title}</span>
        <span className="mt-0.5 block text-[15px] leading-relaxed text-muted">{e.body}</span>
      </span>
    </li>
  );
}

function FoodRow({ f, onRemove }: { f: FoodEntry; onRemove: () => void }) {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const goals = microGoals(data.settings);
  const best = (f.micros ?? []).map((v, i) => ({ m: MICROS[i], v, pct: v / goals[i] })).filter((x) => x.pct >= 0.05).sort((a, b) => b.pct - a.pct).slice(0, 4);
  return (
    <li>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-[68px] w-full items-center gap-3.5 py-2.5 text-left active:opacity-60">
        <Thumb f={f} />
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-snug font-semibold">{f.name}</span>
          <span className="num mt-0.5 block text-[14px] text-muted">{f.portion ? `${f.portion} · ` : ''}{Math.round(f.protein)} g protein</span>
        </span>
        <span className="num text-[16px] font-semibold">{f.calories}</span>
        <ChevronDown size={18} className={`shrink-0 text-faint transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="fade-up pb-4">
          <Macros n={f} />
          <p className="num mt-3 text-[14px] leading-relaxed text-muted">
            {best.length ? <>Best for: {best.map((x) => `${x.m.name} ${tidy(x.v)} ${x.m.unit} (${Math.round(x.pct * 100)}% of your day)`).join(', ')}.</> : f.micros ? 'Not much of any vitamin or mineral in this one.' : 'No vitamin numbers for this food.'}
          </p>
          <button onClick={onRemove} className="press mt-1 -ml-1 flex h-11 items-center gap-2 px-1 text-[15px] font-semibold text-danger"><Trash2 size={17} /> Remove</button>
        </div>
      )}
    </li>
  );
}

export function Thumb({ f, size = 48 }: { f: FoodEntry; size?: number }) {
  const icon = <MealIcon meal={f.meal} size={size} />;
  return f.photo ? <span className="block shrink-0 overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.3 }}><Photo path={f.photo} alt="" className="size-full" fallback={icon} /></span> : icon;
}

/** The meal in text, for the AI. */
function describeMeal(label: string, food: FoodEntry[]): string {
  if (!food.length) return `${label}: nothing logged yet.`;
  const t = dayTotals({ checks: {}, food });
  return [
    `${label}, about ${t.calories} kcal in total (protein ${Math.round(t.protein)} g, carbs ${Math.round(t.carbs)} g, fat ${Math.round(t.fat)} g).`,
    ...food.map((f) => `- ${f.name}${f.portion ? `, ${f.portion}` : ''}: ${f.calories} kcal, ${Math.round(f.protein)} g protein${f.micros ? `, ${tidy(f.micros[0])} g fibre` : ''}`),
  ].join('\n').slice(0, 2400);
}
