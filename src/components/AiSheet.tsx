import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Dumbbell, KeyRound, LoaderCircle, Search, TriangleAlert, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { MEALS, mealForHour } from '../lib/seed';
import { aiError, AiError, askAi, shrinkPhoto, type AiActivity, type AiFood } from '../lib/ai';
import { caloriesBurned, weightSeries } from '../lib/logic';
import { tidy } from '../lib/nutrients';
import { appCode } from '../lib/storage';
import { formatShort } from '../lib/dates';
import type { DateKey, FoodEntry, MealId } from '../lib/types';
import { MealIcon } from './FoodIcon';
import { Sheet } from './Sheet';
import { Stepper } from './AddFoodSheet';
import { Chip, Field, IconTile, inputClass, PrimaryButton, SecondaryButton } from './ui';

export interface AiInput {
  text?: string;
  file?: File;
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
type Stage = { at: 'working' } | { at: 'code'; wrong: boolean } | { at: 'error'; code: string } | { at: 'review' };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Photo or sentence in, list to check out, then one tap adds it all. */
export function AiSheet({ open, input, date, today, meal: presetMeal, onClose, onDone, onLogFood }: Props) {
  const { data, addFood, addActivity } = useStore();
  const toast = useToast();
  const [stage, setStage] = useState<Stage>({ at: 'working' });
  const [photo, setPhoto] = useState<string>();
  const [foods, setFoods] = useState<Food[]>([]);
  const [moves, setMoves] = useState<(AiActivity & { key: number })[]>([]);
  const [meal, setMeal] = useState<MealId>(presetMeal ?? mealForHour(new Date().getHours()));
  const [fix, setFix] = useState('');
  const image = useRef<string | undefined>(undefined);
  const call = useRef<AbortController | null>(null);

  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring the picked meal into view without moving the page.
    const el = chips.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && chips.current) chips.current.scrollLeft = el.offsetLeft - 60;
  }, [stage, meal]);

  const run = async (correction = '') => {
    call.current?.abort();
    const me = (call.current = new AbortController());
    setStage({ at: 'working' });
    try {
      if (input.file && !image.current) {
        image.current = await shrinkPhoto(input.file);
        if (me.signal.aborted) return;
        setPhoto(image.current);
      }
      if (!appCode.get()) return setStage({ at: 'code', wrong: false });
      const text = [input.text, correction && `Correction: ${correction}`].filter(Boolean).join('\n');
      const res = await askAi({ image: image.current, text }, me.signal);
      if (me.signal.aborted) return;
      setFoods(res.foods.map((f, key) => ({ ...f, key, qty: 1 })));
      setMoves(res.activities.map((a, key) => ({ ...a, key })));
      const said = res.foods.find((f) => f.meal)?.meal;
      if (said && !presetMeal) setMeal(said);
      setFix('');
      setStage({ at: 'review' });
    } catch (err) {
      if (me.signal.aborted) return;
      const code = err instanceof AiError ? err.code : 'ai';
      setStage(code === 'code' ? { at: 'code', wrong: true } : { at: 'error', code });
    }
  };
  useEffect(() => {
    if (!open) return;
    void run();
    return () => call.current?.abort();
    // One request per opening: App gives every new photo or sentence its own sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const weight = weightSeries(data.settings, data.weighIns).at(-1)!.weight;
  const burn = (a: AiActivity) => caloriesBurned(a.met, a.minutes, weight);
  const eaten = foods.reduce((n, f) => n + Math.round(f.calories * f.qty), 0);
  const count = foods.length + moves.length;
  // If you named several meals in one sentence, each food keeps its own.
  const several = new Set(foods.map((f) => f.meal).filter(Boolean)).size > 1;

  const add = () => {
    const undos = [
      ...foods.map(({ key: _k, qty: q, meal: own, ...f }) => {
        const entry: Omit<FoodEntry, 'id'> = {
          name: f.name,
          meal: several ? (own ?? meal) : meal,
          portion: [q === 1 ? '' : `${q} ×`, f.portion].filter(Boolean).join(' ') || undefined,
          calories: Math.round(f.calories * q),
          protein: r1(f.protein * q),
          carbs: r1(f.carbs * q),
          fat: r1(f.fat * q),
          micros: f.micros.map((v) => tidy(v * q)),
          eggs: f.eggs ? Math.round(f.eggs * q) || undefined : undefined,
        };
        return addFood(date, entry);
      }),
      ...moves.map((a) => addActivity(date, { name: a.name, minutes: a.minutes, calories: burn(a) })),
    ];
    const burnt = moves.reduce((n, a) => n + burn(a), 0);
    toast({
      message: [foods.length && `${eaten.toLocaleString('en-CA')} cal added`, moves.length && `goal up ${burnt}`].filter(Boolean).join(', '),
      action: { label: 'Undo', onClick: () => undos.reverse().forEach((u) => u()) },
      duration: 5000,
    });
    onDone();
  };

  const title = stage.at === 'review' ? 'Check it' : stage.at === 'code' ? 'Unlock the AI' : stage.at === 'error' ? 'Hmm' : 'Working it out';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={date === today ? title : `${title}: ${formatShort(date)}`}
      tall
      footer={
        stage.at === 'review' && count > 0 ? (
          <PrimaryButton onClick={add}>
            {foods.length ? `Add ${eaten.toLocaleString('en-CA')} calories` : `Add ${moves.length === 1 ? 'workout' : 'workouts'}`}
          </PrimaryButton>
        ) : undefined
      }
    >
      {photo && <img src={photo} alt="Your food" className={`w-full rounded-[24px] object-cover ${stage.at === 'review' ? 'h-40' : 'h-64'}`} />}
      {input.text && !photo && <p className="rounded-[20px] bg-soft px-4 py-3 text-[16px] leading-snug">{input.text}</p>}

      {stage.at === 'working' && (
        <div className="py-12 text-center" role="status">
          <LoaderCircle size={34} className="mx-auto animate-spin text-orange" />
          <p className="mt-4 text-[17px] font-semibold">{input.file ? 'Looking at your food' : 'Reading what you wrote'}</p>
          <p className="mt-1 text-[15px] text-muted">Usually a few seconds.</p>
        </div>
      )}

      {stage.at === 'code' && (
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get('code')).trim();
            if (!code) return;
            appCode.set(code);
            void run();
          }}
        >
          <p className="flex gap-3 text-[15px] leading-relaxed text-muted">
            <KeyRound size={20} className="mt-0.5 shrink-0" />
            Type the APP_CODE you set in Cloudflare. You only do this once on this phone. It stops strangers from spending your OpenAI credit.
          </p>
          <Field label="App code">
            <input name="code" type="password" autoComplete="off" autoCapitalize="none" required className={inputClass} aria-invalid={stage.wrong} />
          </Field>
          {stage.wrong && <p role="alert" className="text-[15px] font-medium text-danger">That code didn’t match. Try again.</p>}
          <PrimaryButton type="submit">Unlock</PrimaryButton>
          <SecondaryButton className="w-full" onClick={onLogFood}><Search size={18} /> Log food instead</SecondaryButton>
        </form>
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
          {foods.length > 0 && !several && (
            <div ref={chips} role="group" aria-label="Meal" className="no-scrollbar relative -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
              {MEALS.map((m) => <Chip key={m.id} active={meal === m.id} onClick={() => setMeal(m.id)}>{m.short}</Chip>)}
            </div>
          )}
          <ul className="mt-2 divide-y divide-line">
            {foods.map((f) => (
              <li key={f.key} className="py-4">
                <div className="flex items-start gap-3">
                  <MealIcon meal={several ? (f.meal ?? meal) : meal} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] leading-snug font-semibold">{f.name}</p>
                    <p className="num mt-0.5 text-[14px] text-muted">
                      {[f.portion, `${Math.round(f.protein * f.qty)} g protein`, several && MEALS.find((m) => m.id === (f.meal ?? meal))!.short].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <button onClick={() => setFoods((l) => l.filter((x) => x.key !== f.key))} aria-label={`Remove ${f.name}`} className="press -mt-1.5 -mr-2 grid size-11 place-items-center rounded-full text-faint"><X size={18} /></button>
                </div>
                <div className="mt-2 flex items-center justify-between pl-14">
                  <p className="num text-[17px] font-semibold">{Math.round(f.calories * f.qty)} cal</p>
                  <Stepper value={f.qty} label={f.name} onStep={(d) => setFoods((l) => l.map((x) => (x.key === f.key ? { ...x, qty: Math.min(10, Math.max(0.5, x.qty + d * 0.5)) } : x)))} />
                </div>
              </li>
            ))}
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
          <form className="mt-2" onSubmit={(e) => { e.preventDefault(); if (fix.trim()) void run(fix.trim()); }}>
            <SendBox value={fix} onChange={setFix} label="Fix it in words" placeholder="Not right? Say it: that’s paneer" send="Fix it" />
          </form>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">AI estimates. Good enough to track with, not exact.</p>
        </div>
      )}
    </Sheet>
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
