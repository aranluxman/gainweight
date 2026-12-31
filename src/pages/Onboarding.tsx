import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, ChevronLeft, HeartHandshake, Scale, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import type { User } from '../state/auth';
import type { DietKind, Gender, Goal, Settings } from '../lib/types';
import { defaultSettings, HEARD_FROM } from '../lib/seed';
import { defaultTrackers } from '../lib/trackers';
import { feetInches, goalProblem, MIN_AGE, planFor, safeGoal, toCm } from '../lib/plan';
import { deleteAccount, supabase } from '../lib/cloud';
import { BackgroundPicker } from '../components/Background';
import { Bar, inputClass, PrimaryButton, SecondaryButton, Segmented, Toggle } from '../components/ui';

export const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STEPS = ['name', 'gender', 'age', 'height', 'weight', 'goal', 'target', 'diet', 'background', 'heard', 'plan'] as const;
type Step = (typeof STEPS)[number];

const GOALS: [Goal, string, string, LucideIcon][] = [
  ['lose', 'Lose weight', 'Slow and steady, without skipping meals', TrendingDown],
  ['gain', 'Gain weight', 'Build up with enough food and protein', TrendingUp],
  ['maintain', 'Maintain weight', 'Stay where you are and eat better', Scale],
];
const DIETS: [DietKind, string, string][] = [
  ['none', 'I eat everything', 'Meat, fish, eggs and dairy'],
  ['vegetarian', 'Vegetarian', 'No meat or fish'],
  ['vegan', 'Vegan', 'Nothing from animals'],
];

/** One question a screen, then the plan it adds up to. */
export function Onboarding({ user, onFinish }: { user: User; onFinish: (s: Settings) => Promise<void> }) {
  const [step, setStep] = useState<Step>('name');
  const [name, setName] = useState(user.firstName.slice(0, 30));
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState('');
  const [unit, setUnit] = useState<'ft' | 'cm'>('ft');
  const [ft, setFt] = useState('');
  const [inch, setInch] = useState('');
  const [cm, setCm] = useState('');
  const [weight, setWeight] = useState('');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [target, setTarget] = useState('');
  const [diet, setDiet] = useState<DietKind>('none');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [eggs, setEggs] = useState(true);
  const [background, setBackground] = useState<string[]>([]);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);

  const years = Number(age);
  const heightCm = unit === 'cm' ? Number(cm) : ft === '' ? 0 : toCm(Number(ft), Number(inch || 0));
  const pounds = Math.round(Number(weight) * 10) / 10;
  const teenLose = goal === 'lose' && years < 18;
  const needsTarget = !!goal && safeGoal(goal, years) !== 'maintain';
  const steps = STEPS.filter((s) => s !== 'target' || needsTarget);
  const at = steps.indexOf(step);
  const goalWeight = needsTarget ? Math.round(Number(target) * 10) / 10 : pounds;
  const plan = gender && goal ? planFor({ gender, age: years, heightCm, weight: pounds, goal }) : null;

  useEffect(() => {
    // Screen readers start at the new question.
    if (step !== 'name') top.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  // The note matters, so bring it into view when it shows up below the fold.
  useEffect(() => {
    if (teenLose && step === 'goal') window.scrollTo({ top: document.body.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [teenLose, step]);

  const problem = (): string => {
    switch (step) {
      case 'name': return name.trim() ? '' : 'What should we call you?';
      case 'gender': return gender ? '' : 'Pick one so we can work out your targets.';
      case 'age': return Number.isInteger(years) && years >= 1 && years <= 100 ? '' : 'Enter your age in years.';
      case 'height': return heightCm >= 100 && heightCm <= 250 && Number(inch || 0) < 12 ? '' : 'That height doesn’t look right.';
      case 'weight': return pounds >= 50 && pounds <= 700 ? '' : 'Enter your weight in pounds.';
      case 'goal': return goal ? '' : 'Pick the one that fits best.';
      case 'target': return goalProblem({ goal: goal!, age: years, heightCm, weight: pounds, goalWeight }) ?? '';
      case 'diet': return diet === 'none' || days.length ? '' : 'Pick at least one day.';
      default: return '';
    }
  };

  const next = async (e: FormEvent) => {
    e.preventDefault();
    const p = problem();
    setError(p);
    if (p || busy) return;
    if (step !== 'plan') return setStep(steps[at + 1]);
    const base = defaultSettings();
    const g = safeGoal(goal!, years);
    setBusy(true);
    try {
      await onFinish({
        ...base,
        ...plan!,
        name: name.trim(),
        gender: gender!,
        age: years,
        heightCm,
        startWeight: pounds,
        goalWeight,
        goal: goal!,
        diet,
        vegDays: diet === 'none' ? [] : days,
        vegEggs: eggs,
        heardFrom: heard,
        // Empty means they skipped it, so Home doesn't ask again.
        background,
        trackers: defaultTrackers(g),
      });
    } catch {
      setError('Couldn’t save that. Check your internet and try again.');
      setBusy(false);
    }
  };

  if (step !== 'name' && step !== 'gender' && step !== 'age' && years < MIN_AGE) return <TooYoung userId={user.id} onBack={() => setStep('age')} />;

  const titles: Record<Step, [string, string]> = {
    name: ['What should we call you?', 'A first name or nickname is fine.'],
    gender: ['Are you male or female?', 'Vitamin and calorie needs are different.'],
    age: ['How old are you?', 'What your body needs changes with age.'],
    height: ['How tall are you?', 'Used to work out your daily calories.'],
    weight: ['What do you weigh now?', 'A rough number is fine. Only you can see it.'],
    goal: ['What’s your main goal?', 'You can change this any time.'],
    target: ['What’s your goal weight?', goal === 'lose' ? 'Up to a pound a week is a healthy pace.' : 'About half a pound a week is a healthy pace.'],
    diet: ['How do you eat?', 'We hide foods that don’t fit.'],
    background: ['What’s your background?', 'So the AI knows the food you eat at home. Skip it if you like.'],
    heard: ['How did you hear about us?', 'It helps us find more people like you.'],
    plan: [`Here’s your plan, ${name.trim()}`, 'You can fine-tune all of it in Profile.'],
  };

  return (
    <>
      <div className="sky" aria-hidden />
      <form noValidate onSubmit={next} className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6" style={{ paddingTop: 'calc(var(--safe-t) + 12px)' }}>
        <div className="flex h-11 items-center gap-3">
          <button type="button" onClick={() => { setError(''); setStep(steps[at - 1]); }} disabled={!at} aria-label="Back" className="press -ml-3 grid size-11 place-items-center rounded-full disabled:invisible"><ChevronLeft size={24} /></button>
          <div className="flex-1" role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={at + 1}><Bar value={(at + 1) / steps.length} /></div>
          <span className="num w-10 text-right text-[14px] text-muted">{at + 1}/{steps.length}</span>
        </div>

        <div key={step} className="fade-up flex-1 pt-8 pb-6">
          <h1 ref={top} tabIndex={-1} className="title text-[32px] leading-[1.1] font-bold text-balance outline-none">{titles[step][0]}</h1>
          <p className="mt-2.5 text-[16px] leading-snug text-muted">{titles[step][1]}</p>
          <div className="mt-8">
            {step === 'name' && <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" maxLength={30} autoComplete="given-name" autoFocus className={`${inputClass} h-16 !text-[22px] font-semibold`} />}
            {step === 'gender' && (
              <Options label="Gender">
                {(['male', 'female'] as const).map((g) => <Option key={g} on={gender === g} onPick={() => setGender(g)} title={g === 'male' ? 'Male' : 'Female'} />)}
              </Options>
            )}
            {step === 'age' && <Big value={age} onChange={setAge} label="Age" unit="years" />}
            {step === 'height' && (
              <>
                <Segmented label="Unit" value={unit} onChange={setUnit} options={[{ id: 'ft', label: 'Feet' }, { id: 'cm', label: 'Centimetres' }]} />
                <div className="mt-4 flex gap-3">
                  {unit === 'ft' ? (
                    <>
                      <Big value={ft} onChange={setFt} label="Feet" unit="ft" />
                      <Big value={inch} onChange={setInch} label="Inches" unit="in" focus={false} />
                    </>
                  ) : <Big value={cm} onChange={setCm} label="Centimetres" unit="cm" />}
                </div>
              </>
            )}
            {step === 'weight' && <Big value={weight} onChange={setWeight} label="Weight in pounds" unit="lb" decimal />}
            {step === 'goal' && (
              <>
                <Options label="Main goal">
                  {GOALS.map(([id, title, sub, Icon]) => <Option key={id} on={goal === id} onPick={() => setGoal(id)} title={title} sub={sub} icon={Icon} />)}
                </Options>
                {teenLose && <TeenNote />}
              </>
            )}
            {step === 'target' && <Big value={target} onChange={setTarget} label="Goal weight in pounds" unit="lb" decimal />}
            {step === 'diet' && (
              <>
                <Options label="Diet">
                  {DIETS.map(([id, title, sub]) => <Option key={id} on={diet === id} onPick={() => setDiet(id)} title={title} sub={sub} />)}
                </Options>
                {diet !== 'none' && (
                  <div className="fade-up mt-6">
                    <p className="mb-2.5 text-[16px] font-semibold">On which days?</p>
                    <DayPicker days={days} onChange={setDays} />
                    {diet === 'vegetarian' && (
                      <div className="mt-3 flex min-h-14 items-center gap-3">
                        <span className="flex-1 text-[16px]">I eat eggs on those days</span>
                        <Toggle label="I eat eggs on those days" checked={eggs} onChange={setEggs} />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
            {step === 'background' && <BackgroundPicker value={background} onChange={setBackground} />}
            {step === 'heard' && (
              <Options label="How you heard about us">
                {HEARD_FROM.map((h) => <Option key={h} on={heard === h} onPick={() => setHeard(h)} title={h} small />)}
              </Options>
            )}
            {step === 'plan' && plan && (
              <>
                <dl className="card divide-y divide-line px-5">
                  <Line k="Calories a day" v={plan.calorieGoal.toLocaleString('en-CA')} />
                  <Line k="Protein a day" v={`${plan.proteinGoal} g`} />
                  <Line k="Pace" v={plan.weeklyGoal ? `${plan.weeklyGoal > 0 ? '+' : ''}${plan.weeklyGoal} lb a week` : 'Hold steady'} />
                  {needsTarget && <Line k="Goal weight" v={`${goalWeight} lb`} />}
                </dl>
                {teenLose && <TeenNote />}
                <p className="mt-4 text-[14px] leading-relaxed text-muted">These are estimates from standard health formulas, not medical advice. If you have a health condition or have struggled with eating, talk to a doctor before you follow a plan.</p>
              </>
            )}
          </div>
        </div>

        {error && <p role="alert" className="mb-3 rounded-2xl bg-danger-soft px-4 py-3 text-[15px] leading-snug text-danger">{error}</p>}
        {/* Stays in reach on small phones, where the answers can be taller than the screen. */}
        <div className="edge-fade sticky bottom-0 -mx-6 px-6 pt-4" style={{ paddingBottom: 'calc(var(--safe-b) + 20px)' }}>
        <PrimaryButton type="submit" disabled={busy}>{step === 'plan' ? (busy ? 'Setting up…' : 'Start tracking') : (step === 'heard' && !heard) || (step === 'background' && !background.length) ? 'Skip' : 'Continue'}</PrimaryButton>
        </div>
      </form>
    </>
  );
}

export function TeenNote() {
  return (
    <p className="fade-up mt-4 flex gap-3 rounded-[20px] bg-orange-soft p-4 text-[15px] leading-relaxed text-orange-text" role="status">
      <HeartHandshake size={20} className="mt-0.5 shrink-0" />
      <span>You’re still growing, so cutting calories can hurt your bones, height and energy. We’ll give you a balanced plan with enough food instead. If your weight worries you, talk to a parent or doctor.</span>
    </p>
  );
}

function TooYoung({ userId, onBack }: { userId: string; onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const leave = async () => {
    setBusy(true);
    try {
      await deleteAccount(userId);
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center px-6 text-center">
      <h1 className="title text-[30px] font-bold">Come back when you’re {MIN_AGE}</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted">FuelFrame AI is for people {MIN_AGE} and older. We’ll delete the account you just made, so we don’t keep your email.</p>
      {error && <p role="alert" className="mt-4 text-[15px] text-danger">That didn’t work. Check your internet and try again.</p>}
      <PrimaryButton className="mt-7" onClick={leave} disabled={busy}>Delete my account</PrimaryButton>
      <SecondaryButton className="mt-2.5 w-full" onClick={onBack}>I typed the wrong age</SecondaryButton>
    </main>
  );
}

export function DayPicker({ days, onChange }: { days: number[]; onChange: (d: number[]) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Days">
      {WEEK.map((d, i) => {
        const on = days.includes(i);
        return (
          <button key={d} type="button" aria-pressed={on} onClick={() => onChange(on ? days.filter((x) => x !== i) : [...days, i].sort())} className={`press h-14 rounded-[16px] text-[14px] font-semibold ${on ? 'bg-accent text-accent-ink' : 'bg-fill'}`}>{d}</button>
        );
      })}
    </div>
  );
}

export function Options({ label, children }: { label: string; children: ReactNode }) {
  return <div role="radiogroup" aria-label={label} className="space-y-2.5">{children}</div>;
}
export function Option({ on, onPick, title, sub, icon: Icon, small }: { on: boolean; onPick: () => void; title: string; sub?: string; icon?: LucideIcon; small?: boolean }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className={`press flex w-full items-center gap-4 rounded-[22px] border bg-card px-5 text-left ${small ? 'min-h-14' : 'min-h-[76px] py-3'} ${on ? 'border-ink ring-1 ring-ink' : 'border-line'}`}>
      {Icon && <Icon size={24} className="shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{title}</span>
        {sub && <span className="mt-0.5 block text-[14px] leading-snug text-muted">{sub}</span>}
      </span>
      <span className={`grid size-6 shrink-0 place-items-center rounded-full ${on ? 'bg-solid text-on-solid' : 'border-2 border-fill-2'}`}>{on && <Check size={14} strokeWidth={3.2} />}</span>
    </button>
  );
}

function Big({ value, onChange, label, unit, decimal, focus = true }: { value: string; onChange: (v: string) => void; label: string; unit: string; decimal?: boolean; focus?: boolean }) {
  return (
    <span className="flex h-20 min-w-0 flex-1 items-center gap-2 rounded-[22px] border border-line bg-card px-5 focus-within:border-ink/40">
      <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} type="number" inputMode={decimal ? 'decimal' : 'numeric'} step="any" autoFocus={focus} className="num min-w-0 flex-1 bg-transparent !text-[34px] font-bold outline-none" />
      <span className="text-[17px] font-medium text-muted">{unit}</span>
    </span>
  );
}

const Line = ({ k, v }: { k: string; v: string }) => (
  <div className="flex min-h-[60px] items-center justify-between gap-3">
    <dt className="text-[16px] text-muted">{k}</dt>
    <dd className="num text-[20px] font-bold">{v}</dd>
  </div>
);

/** Used in Profile too. */
export function HeightText({ cm }: { cm: number }) {
  const { ft, in: i } = feetInches(cm);
  return <>{ft}′{i}″</>;
}
