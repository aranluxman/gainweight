import { Fragment, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { ArrowUp, Camera, CircleQuestionMark, Dumbbell, Images, LoaderCircle, Search, TriangleAlert, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { mealNow, MEALS } from '../lib/seed';
import { aiError, askAi, codeOf, MAX_PHOTOS, shrinkPhoto, type AiActivity, type AiFood } from '../lib/ai';
import { caloriesBurned, weightSeries } from '../lib/logic';
import { groupParts } from '../lib/dishes';
import { tidy } from '../lib/nutrients';
import { formatShort } from '../lib/dates';
import type { DateKey, FoodEntry, MealId } from '../lib/types';
import { MealIcon } from './FoodIcon';
import { Sheet } from './Sheet';
import { Stepper } from './AddFoodSheet';
import { Chevron, Chip, Collapse, IconTile, inputClass, PrimaryButton, SecondaryButton } from './ui';

export interface AiInput {
  text?: string;
  files?: File[];
}
interface Props {
  open: boolean;
  input: AiInput;
  date: DateKey;
  today: DateKey;
  meal?: MealId;
  onClose: () => void;
  /** Everything was added. */
  onDone: () => void;
  onLogFood: () => void;
}

type Food = AiFood & { key: number; qty: number };
type Stage = { at: 'photos' } | { at: 'working' } | { at: 'error'; code: string } | { at: 'review' };

/** What's on the screen, in words, so the AI changes only what you asked for. */
const listText = (foods: Food[], moves: AiActivity[]) =>
  [
    ...foods.map((f) => `- ${f.name}${f.dish && f.dish !== f.name ? ` (part of ${f.dish})` : ''}, ${[f.qty === 1 ? '' : `${f.qty} x`, f.portion].filter(Boolean).join(' ')}: ${Math.round(f.calories * f.qty)} kcal, protein ${r1(f.protein * f.qty)} g, carbs ${r1(f.carbs * f.qty)} g, fat ${r1(f.fat * f.qty)} g${f.meal ? `, ${f.meal}` : ''}`),
    ...moves.map((a) => `- Exercise: ${a.name}, ${a.minutes} minutes, ${a.met} MET`),
  ].join('\n').slice(0, 3900) || 'Empty.';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Photos or a sentence in, list to check out, then one tap adds it all. */
export function AiSheet({ open, input, date, today, meal: presetMeal, onClose, onDone, onLogFood }: Props) {
  const { data, addFood, addActivity, addPhoto, addMealPhoto, removeMealPhoto } = useStore();
  const toast = useToast();
  const [stage, setStage] = useState<Stage>({ at: input.files ? 'photos' : 'working' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [foods, setFoods] = useState<Food[]>([]);
  const [moves, setMoves] = useState<(AiActivity & { key: number })[]>([]);
  const [meal, setMeal] = useState<MealId>(presetMeal ?? mealNow());
  const [fix, setFix] = useState('');
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const call = useRef<AbortController | null>(null);

  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring the picked meal into view without moving the page.
    const el = chips.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && chips.current) chips.current.scrollLeft = el.offsetLeft - 60;
  }, [stage, meal]);

  /** Reads the photos or the sentence. With a correction, it changes the list that's already there. */
  const run = async (correction = '') => {
    call.current?.abort();
    const me = (call.current = new AbortController());
    setStage({ at: 'working' });
    try {
      const res = await askAi(correction ? { images: photos, text: correction, current: listText(foods, moves) } : { images: photos, text: input.text ?? '' }, me.signal);
      if (me.signal.aborted) return;
      setFoods(res.foods.map((f, key) => ({ ...f, key, qty: 1 })));
      setMoves(res.activities.map((a, key) => ({ ...a, key })));
      const said = res.foods.find((f) => f.meal)?.meal;
      if (said && !presetMeal) setMeal(said);
      setFix('');
      setStage({ at: 'review' });
    } catch (err) {
      if (me.signal.aborted) return;
      if (correction) {
        // Keep the list. A failed fix shouldn't cost you the scan.
        setFix(correction);
        setStage({ at: 'review' });
        toast({ message: aiError(codeOf(err)).join('. '), duration: 5000 });
      } else setStage({ at: 'error', code: codeOf(err) });
    }
  };
  /** Shrinks new photos and puts them next to the ones already there. */
  const take = async (files: File[]) => {
    const room = MAX_PHOTOS - photos.length;
    setLoading(true);
    const done = await Promise.all(files.slice(0, room).map((f) => shrinkPhoto(f).catch(() => null)));
    const good = done.filter((p) => p !== null);
    setPhotos((l) => [...new Set([...l, ...good])].slice(0, MAX_PHOTOS));
    setLoading(false);
    if (good.length < done.length) toast({ message: aiError('photo').join('. ') });
    else if (files.length > room) toast({ message: `Only ${MAX_PHOTOS} photos fit in one scan` });
  };
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // so the same photo can be picked twice
    if (files.length) void take(files);
  };
  const taken = useRef(false);
  useEffect(() => {
    if (!open) return;
    if (input.files) {
      if (!taken.current) void take(input.files);
      taken.current = true;
      return () => call.current?.abort();
    }
    void run();
    return () => call.current?.abort();
    // One request per opening: App gives every new photo or sentence its own sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const weight = weightSeries(data.settings, data.weighIns).at(-1)!.weight;
  const burn = (a: AiActivity) => caloriesBurned(a.met, a.minutes, weight);
  const eaten = foods.reduce((n, f) => n + Math.round(f.calories * f.qty), 0);
  const count = foods.length + moves.length;
  const unsure = foods.filter((f) => f.options);
  /** They told us which one it is. */
  const settle = (key: number, pick: AiFood) =>
    setFoods((l) => l.map((x) => (x.key === key ? { ...x, ...pick, eggs: pick.eggs, dish: x.dish && l.some((o) => o.key !== key && o.dish === x.dish) ? x.dish : pick.name, meal: x.meal, options: undefined } : x)));
  // If you named several meals in one sentence, each food keeps its own.
  const several = new Set(foods.map((f) => f.meal).filter(Boolean)).size > 1;

  const add = () => {
    const [saved, ...others] = foods.length ? photos.map((p) => addPhoto('meals', p)) : [];
    // The first photo goes on the food itself. The others belong to the meal, next to it.
    const home = several ? (foods[0].meal ?? meal) : meal;
    others.forEach((p) => addMealPhoto(date, home, p));
    const undos = [
      ...foods.map(({ key: _k, qty: q, meal: own, dish, options: _o, ...f }) => {
        const entry: Omit<FoodEntry, 'id'> = {
          name: f.name,
          ...(dish && (saved || dish !== f.name) ? { dish } : {}),
          meal: several ? (own ?? meal) : meal,
          portion: [q === 1 ? '' : `${q} ×`, f.portion].filter(Boolean).join(' ') || undefined,
          calories: Math.round(f.calories * q),
          protein: r1(f.protein * q),
          carbs: r1(f.carbs * q),
          fat: r1(f.fat * q),
          micros: f.micros.map((v) => tidy(v * q)),
          eggs: f.eggs ? Math.round(f.eggs * q) || undefined : undefined,
          ...(saved ? { photo: saved } : {}),
        };
        return addFood(date, entry);
      }),
      ...moves.map((a) => addActivity(date, { name: a.name, minutes: a.minutes, calories: burn(a) })),
    ];
    const burnt = moves.reduce((n, a) => n + burn(a), 0);
    toast({
      message: [foods.length && `${eaten.toLocaleString('en-CA')} cal added`, moves.length && `goal up ${burnt}`].filter(Boolean).join(', '),
      action: { label: 'Undo', onClick: () => [...undos.reverse(), ...others.map((p) => () => removeMealPhoto(date, home, p))].forEach((u) => u()) },
      duration: 5000,
    });
    onDone();
  };

  const one = (f: Food, name: string, part = false) => (
    <li key={f.key} className={part ? 'py-3' : 'py-4'}>
      <div className="flex items-start gap-3">
        {!part && <MealIcon meal={several ? (f.meal ?? meal) : meal} />}
        <div className="min-w-0 flex-1">
          <p className={`leading-snug font-semibold ${part ? 'text-[15px]' : 'text-[16px]'}`}>{name}</p>
          <p className="num mt-0.5 text-[14px] text-muted">
            {[f.portion, `${Math.round(f.protein * f.qty)} g protein`, !part && several && MEALS.find((m) => m.id === (f.meal ?? meal))!.short].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button onClick={() => setFoods((l) => l.filter((x) => x.key !== f.key))} aria-label={`Remove ${name}`} className="press -mt-1.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-faint"><X size={18} /></button>
      </div>
      <div className={`mt-2 flex items-center justify-between ${part ? '' : 'pl-14'}`}>
        <p className="num text-[17px] font-semibold">{Math.round(f.calories * f.qty)} cal</p>
        <Stepper value={f.qty} label={name} onStep={(d) => setFoods((l) => l.map((x) => (x.key === f.key ? { ...x, qty: Math.min(10, Math.max(0.5, x.qty + d * 0.5)) } : x)))} />
      </div>
    </li>
  );

  const title = stage.at === 'photos' ? (photos.length > 1 ? 'Your photos' : 'Your photo') : stage.at === 'review' ? 'Check it' : stage.at === 'error' ? 'Hmm' : 'Working it out';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={date === today ? title : `${title}: ${formatShort(date)}`}
      tall
      footer={
        stage.at === 'review' && count > 0 ? (
          <PrimaryButton onClick={add} disabled={unsure.length > 0}>
            {unsure.length ? `Answer ${unsure.length === 1 ? 'the question' : `${unsure.length} questions`} above first` : foods.length ? `Add ${eaten.toLocaleString('en-CA')} calories` : `Add ${moves.length === 1 ? 'workout' : 'workouts'}`}
          </PrimaryButton>
        ) : stage.at === 'photos' ? (
          <PrimaryButton onClick={() => void run()} disabled={loading || !photos.length}>{photos.length > 1 ? `Scan ${photos.length} photos` : 'Scan photo'}</PrimaryButton>
        ) : undefined
      }
    >
      {(photos.length > 0 || loading) && (
        <div className={`flex gap-2 ${stage.at === 'review' ? 'h-40' : 'h-64'}`}>
          {photos.map((p, i) => (
            <figure key={p} className="relative min-w-0 flex-1 overflow-hidden rounded-[24px]">
              <img src={p} alt={photos.length > 1 ? `Your food, photo ${i + 1}` : 'Your food'} className="size-full object-cover" />
              {stage.at === 'photos' && (
                <button onClick={() => setPhotos((l) => l.filter((x) => x !== p))} aria-label={`Remove photo ${i + 1}`} className="press absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-black/55 text-white"><X size={18} /></button>
              )}
            </figure>
          ))}
          {loading && <span role="status" aria-label="Opening your photos" className="grid min-w-0 flex-1 animate-pulse place-items-center rounded-[24px] bg-track" />}
        </div>
      )}
      {stage.at === 'photos' && (
        <div className="mt-4">
          <input ref={camera} data-testid="more-camera" type="file" accept="image/*" capture="environment" hidden onChange={pick} />
          <input ref={library} data-testid="more-library" type="file" accept="image/*" multiple hidden onChange={pick} />
          {photos.length < MAX_PHOTOS ? (
            <>
              <p className="mb-4 text-[15px] leading-relaxed text-muted">{photos.length ? 'Another angle, the label or the inside of a sandwich helps the AI get it right.' : 'Add a photo of what you ate.'} Up to {MAX_PHOTOS} photos.</p>
              <div className="grid grid-cols-2 gap-2.5">
                <SecondaryButton onClick={() => camera.current?.click()}><Camera size={18} /> {photos.length ? 'Take another' : 'Take a photo'}</SecondaryButton>
                <SecondaryButton onClick={() => library.current?.click()}><Images size={18} /> From library</SecondaryButton>
              </div>
            </>
          ) : (
            <p className="text-center text-[15px] text-muted">That’s the most one scan can take.</p>
          )}
        </div>
      )}
      {input.text && <p className="rounded-[20px] bg-soft px-4 py-3 text-[16px] leading-snug">{input.text}</p>}

      {stage.at === 'working' && (
        <div className="py-12 text-center" role="status">
          <LoaderCircle size={34} className="mx-auto animate-spin text-orange" />
          <p className="mt-4 text-[17px] font-semibold">{photos.length ? 'Looking at your food' : 'Reading what you wrote'}</p>
          <p className="mt-1 text-[15px] text-muted">Usually a few seconds.</p>
        </div>
      )}

      {stage.at === 'error' && (
        <div className="py-8 text-center" role="alert">
          <TriangleAlert size={32} className="mx-auto text-orange" />
          <p className="mt-3 text-[19px] font-bold">{aiError(stage.code)[0]}</p>
          <p className="mx-auto mt-1.5 max-w-[300px] text-[15px] leading-relaxed text-muted">{aiError(stage.code)[1]}</p>
          <PrimaryButton className="mt-6" onClick={() => void run()}>Try again</PrimaryButton>
          <SecondaryButton className="mt-2.5 w-full" onClick={onLogFood}><Search size={18} /> Log food instead</SecondaryButton>
        </div>
      )}

      {stage.at === 'review' && (
        <div className="fade-up">
          {!count && <p className="py-8 text-center text-[16px] text-muted">Couldn’t find any food or exercise there. Say what it was below.</p>}
          {unsure.map((f) => <WhichOne key={f.key} food={f} onPick={(o) => settle(f.key, o)} onOther={(name) => void run(`The "${f.name}" is really ${name}.`)} />)}
          {foods.length > 0 && !several && (
            <div ref={chips} role="group" aria-label="Meal" className="no-scrollbar relative -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
              {MEALS.map((m) => <Chip key={m.id} active={meal === m.id} onClick={() => setMeal(m.id)}>{m.short}</Chip>)}
            </div>
          )}
          <ul className="mt-2 divide-y divide-line">
            {MEALS.flatMap((m) => groupParts(foods.filter((f) => (several ? (f.meal ?? meal) : meal) === m.id)).map((g) => ({ ...g, key: `${m.id} ${g.key}`, at: m.id }))).map((g) =>
              g.parts.length === 1 ? (
                <Fragment key={g.key}>{one(g.parts[0], g.name)}</Fragment>
              ) : (
                <Whole key={g.key} name={g.name} parts={g.parts} meal={g.at} onRemove={() => setFoods((l) => l.filter((x) => !g.parts.some((p) => p.key === x.key)))}>
                  {g.parts.map((f) => one(f, f.name, true))}
                </Whole>
              ),
            )}
            {moves.map((a) => (
              <li key={a.key} className="flex items-center gap-3 py-4">
                <IconTile color="#3f9d6b" size={44}><Dumbbell size={21} /></IconTile>
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] leading-snug font-semibold">{a.name}</p>
                  <p className="num mt-0.5 text-[14px] text-muted">{a.minutes} min · about {burn(a)} cal burned, so eat that much more</p>
                </div>
                <button onClick={() => setMoves((l) => l.filter((x) => x.key !== a.key))} aria-label={`Remove ${a.name}`} className="press -mr-2 grid size-11 place-items-center rounded-full text-faint"><X size={18} /></button>
              </li>
            ))}
          </ul>
          <form className="mt-2" aria-label="Fix it by typing" onSubmit={(e) => { e.preventDefault(); if (fix.trim()) void run(fix.trim()); }}>
            <p className="mb-2 px-1 text-[16px] font-semibold">Not right? Tell the AI</p>
            <SendBox value={fix} onChange={setFix} label="Say what to change" placeholder="Only 1 meatball, no rice" send="Fix it" />
          </form>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">AI estimates. Good enough to track with, not exact.</p>
        </div>
      )}
    </Sheet>
  );
}

/** The AI couldn't tell two foods apart, so it asks. */
function WhichOne({ food, onPick, onOther }: { food: Food; onPick: (f: AiFood) => void; onOther: (name: string) => void }) {
  const [other, setOther] = useState(false);
  const [name, setName] = useState('');
  return (
    <section aria-label="Which one is it?" className="fade-up mt-4 rounded-[24px] bg-orange-soft p-4">
      <p className="flex items-center gap-2 text-[17px] font-semibold"><CircleQuestionMark size={20} className="shrink-0 text-orange-text" /> Which one is it?</p>
      <p className="mt-1 text-[14px] leading-snug text-muted">The AI couldn’t recognize {food.dish && food.dish !== food.name ? `one part of your ${food.dish.toLowerCase()}` : 'this one'} for sure.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {food.options!.map((o) => (
          <button key={o.name} type="button" onClick={() => onPick(o)} className="press flex min-h-16 flex-col items-start justify-center rounded-[18px] border border-line bg-card px-4 py-2.5 text-left">
            <span className="text-[16px] leading-snug font-semibold">{o.name}</span>
            <span className="num text-[13px] text-muted">{o.calories} cal</span>
          </button>
        ))}
      </div>
      {other ? (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onOther(name.trim()); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={80} aria-label="What is it?" placeholder="Type what it is" className={`${inputClass} min-w-0 flex-1 !bg-card`} />
          <button type="submit" disabled={!name.trim()} aria-label="That’s what it is" className="press grid size-[50px] shrink-0 place-items-center rounded-full bg-solid text-on-solid disabled:opacity-30"><ArrowUp size={20} strokeWidth={2.4} /></button>
        </form>
      ) : (
        <button type="button" onClick={() => setOther(true)} className="press mt-2 h-12 w-full rounded-[18px] border border-line bg-card text-[16px] font-semibold">Other</button>
      )}
    </section>
  );
}

/** A dish with several parts: one row, and its parts underneath when you tap it. */
function Whole({ name, parts, meal, onRemove, children }: { name: string; parts: Food[]; meal: MealId; onRemove: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <div className="flex items-center">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-[76px] min-w-0 flex-1 items-center gap-3 py-3 text-left active:opacity-60">
          <MealIcon meal={meal} />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] leading-snug font-semibold">{name}</span>
            <span className="num mt-0.5 block text-[14px] text-muted">{parts.length} items · {Math.round(parts.reduce((n, f) => n + f.protein * f.qty, 0))} g protein</span>
          </span>
          <span className="num text-[17px] font-semibold">{parts.reduce((n, f) => n + Math.round(f.calories * f.qty), 0).toLocaleString('en-CA')} cal</span>
          <Chevron open={open} />
        </button>
        <button onClick={onRemove} aria-label={`Remove ${name}`} className="press -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-faint"><X size={18} /></button>
      </div>
      <Collapse open={open}><ul className="mb-4 divide-y divide-line rounded-[20px] bg-soft px-4">{children}</ul></Collapse>
    </li>
  );
}

/** One-line box with a round send button. Put it inside a form. */
export function SendBox({ value, onChange, label, placeholder, send }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; send: string }) {
  return (
    <div className="flex items-end gap-2 rounded-[28px] border border-line bg-soft py-1.5 pr-1.5 pl-4 focus-within:border-ink/40">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        rows={1}
        maxLength={600}
        enterKeyHint="send"
        aria-label={label}
        placeholder={placeholder}
        className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-snug outline-none placeholder:text-faint"
      />
      <button type="submit" aria-label={send} disabled={!value.trim()} className="press grid size-11 shrink-0 place-items-center rounded-full bg-solid text-on-solid disabled:opacity-30">
        <ArrowUp size={20} strokeWidth={2.4} />
      </button>
    </div>
  );
}
