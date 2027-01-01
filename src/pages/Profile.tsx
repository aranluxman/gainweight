import { useState, type ReactNode } from 'react';
import { Beef, Camera, CloudCheck, CloudUpload, Download, Flame, Globe, Leaf, Lightbulb, LoaderCircle, LogOut, Moon, Pencil, Pill, Plus, Ruler, Scale, SlidersHorizontal, Smartphone, Sun, Target, Trash2, UserRound } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { FOOD_TIPS, SUPPLEMENT_TIPS, type Tip } from '../lib/seed';
import { gainStats, macroGoals } from '../lib/logic';
import { ageNow, calorieFloor, feetInches, GOAL_LABEL, goalProblem, planFor, safeGoal, toCm } from '../lib/plan';
import { shrinkPhoto, aiError } from '../lib/ai';
import { deletePhotos } from '../lib/cloud';
import { exportJSON } from '../lib/storage';
import { todayKey } from '../lib/dates';
import { uid } from '../lib/id';
import type { DateKey, DietKind, Food, Goal, Settings, ThemeMode } from '../lib/types';
import { BackgroundSheet } from '../components/Background';
import { CustomizeGoals } from '../components/Goals';
import { Avatar, usePicker } from '../components/Photo';
import { Sheet } from '../components/Sheet';
import { Card, Field, GroupLabel, PageHeader, PrimaryButton, Row, SecondaryButton, Segmented, Toggle, inputClass } from '../components/ui';
import { DayPicker, HeightText, Option, Options, TeenNote, WEEK } from './Onboarding';

type SheetId = 'about' | 'goal' | 'calories' | 'protein' | 'trackers' | 'diet' | 'background' | 'foods' | 'tips' | 'supplements' | 'signout' | 'delete';

export function Profile({ today }: { today: DateKey }) {
  const { data, user, sync, updateSettings, addPhoto, signOut } = useStore();
  const toast = useToast();
  const s = data.settings;
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [leaving, setLeaving] = useState(false);
  const close = () => setSheet(null);
  const age = ageNow(s, today);
  const goal = safeGoal(s.goal, age);
  const macros = macroGoals(s);

  const picker = usePicker(async (file) => {
    try {
      const old = s.avatar;
      updateSettings({ avatar: addPhoto('avatar', await shrinkPhoto(file, 512, true)) });
      toast({ message: 'Looking good' });
      if (old) deletePhotos([old]).catch(() => {});
    } catch {
      toast({ message: aiError('photo')[0] });
    }
  });

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJSON(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelframe-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ message: 'Your data is downloaded' });
  };

  const leave = async () => {
    setLeaving(true);
    // Only stops to ask if something hasn't reached the account yet.
    if (!(await signOut())) setSheet('signout');
    setLeaving(false);
  };

  return (
    <div>
      {picker.field}
      <PageHeader title="Profile" right={<a href="#home" className="press flex h-11 items-center rounded-full bg-card px-5 text-[16px] font-semibold shadow-[0_1px_4px_rgb(0_0_0/0.06)]">Done</a>} />
      <Card className="flex items-center gap-4 p-4">
        <button onClick={picker.open} aria-label="Change your photo" className="press relative shrink-0 rounded-full">
          <Avatar path={s.avatar} name={s.name} size={76} />
          <span aria-hidden className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border-2 border-card bg-solid text-on-solid"><Camera size={15} /></span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[21px] font-bold tracking-[-0.02em]">{s.name}</p>
          <p className="truncate text-[15px] text-muted">{user.email}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[14px] text-muted" role="status">
            {sync === 'saved' ? <><CloudCheck size={16} className="text-accent-text" /> Saved to your account</> : sync === 'saving' ? <><LoaderCircle size={16} className="animate-spin" /> Saving</> : <><CloudUpload size={16} className="text-orange" /> Saves when you’re online</>}
          </p>
        </div>
      </Card>

      <div className="md:grid md:grid-cols-2 md:gap-x-7">
      <div>
      <GroupLabel>Your plan</GroupLabel>
      <Group>
        <Row icon={Target} label="Main goal" value={goal === 'maintain' ? (s.goal === 'lose' ? 'Balanced eating' : 'Maintain') : `${goal === 'gain' ? 'Gain to' : 'Lose to'} ${s.goalWeight} lb`} onClick={() => setSheet('goal')} />
        <Row icon={Flame} label="Calories a day" value={s.calorieGoal.toLocaleString('en-CA')} onClick={() => setSheet('calories')} />
        <Row icon={Beef} label="Protein a day" value={`${s.proteinGoal} g`} onClick={() => setSheet('protein')} />
        <Row icon={Scale} label="Carbs and fat" value={`${macros.carbs} g, ${macros.fat} g`} />
        <Row icon={SlidersHorizontal} label="Goals I follow" value={s.trackers.length} onClick={() => setSheet('trackers')} />
      </Group>

      <GroupLabel>About you</GroupLabel>
      <Group>
        <Row icon={UserRound} label="Name and age" value={`${s.name.length > 12 ? `${s.name.slice(0, 11)}…` : s.name}, ${age}`} onClick={() => setSheet('about')} />
        <Row icon={Ruler} label="Height" value={<HeightText cm={s.heightCm} />} onClick={() => setSheet('about')} />
        <Row icon={Leaf} label="How you eat" value={s.diet === 'none' ? 'Everything' : `${s.diet === 'vegan' ? 'Vegan' : 'Vegetarian'}${s.vegDays.length === 7 ? '' : `, ${s.vegDays.length > 3 ? `${s.vegDays.length} days` : s.vegDays.map((d) => WEEK[d]).join(', ')}`}`} onClick={() => setSheet('diet')} />
        <Row icon={Globe} label="Background" value={(s.background?.length ?? 0) > 1 ? `${s.background![0]} +${s.background!.length - 1}` : s.background?.[0] ?? 'Not set'} onClick={() => setSheet('background')} />
        <Row icon={Pencil} label="My foods" value={data.foods.length} onClick={() => setSheet('foods')} />
      </Group>

      </div>
      <div>
      <GroupLabel>Learn</GroupLabel>
      <Group>
        <Row icon={Lightbulb} label="Food tips" onClick={() => setSheet('tips')} />
        <Row icon={Pill} label="Supplements" onClick={() => setSheet('supplements')} />
      </Group>

      <GroupLabel>Look</GroupLabel>
      <Card className="p-3">
        <Segmented<ThemeMode> label="Theme" value={s.theme} onChange={(theme) => updateSettings({ theme })} options={[{ id: 'auto', label: 'Auto' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} />
        <p className="flex items-center gap-2 px-2 pt-3 pb-1 text-[14px] text-muted">
          {s.theme === 'auto' ? <Smartphone size={16} /> : s.theme === 'light' ? <Sun size={16} /> : <Moon size={16} />}
          {s.theme === 'auto' ? 'Follows your device, dark at night.' : s.theme === 'light' ? 'Always light.' : 'Always dark.'}
        </p>
      </Card>

      <GroupLabel>Account</GroupLabel>
      <Group>
        <Row icon={Download} label="Download my data" onClick={download} />
        <Row icon={LogOut} label={leaving ? 'Signing out…' : 'Sign out'} onClick={leaving ? undefined : leave} />
        <Row icon={Trash2} label="Delete my account" danger onClick={() => setSheet('delete')} />
      </Group>
      <p className="mt-4 px-1 text-[14px] leading-relaxed text-muted">
        Only you can see what you log and your photos. Progress photos stay on the device you added them on: they’re never uploaded, and the AI never sees them. When you use the AI, the photo, text or food summary goes to OpenAI with your age, gender, goal, diet and background, never your name or email. Recipe links are opened by our server. Food data: USDA FoodData Central, plus our own estimates for home cooking it doesn’t cover.
      </p>
      </div>
      </div>

      <Sheet open={sheet === 'about'} onClose={close} title="About you"><AboutForm onDone={close} /></Sheet>
      <Sheet open={sheet === 'goal'} onClose={close} title="Main goal"><GoalForm onDone={close} /></Sheet>
      <Sheet open={sheet === 'calories'} onClose={close} title="Calories a day"><NumberForm field="calorieGoal" onDone={close} /></Sheet>
      <Sheet open={sheet === 'protein'} onClose={close} title="Protein a day"><NumberForm field="proteinGoal" onDone={close} /></Sheet>
      <CustomizeGoals open={sheet === 'trackers'} onClose={close} />
      <Sheet open={sheet === 'diet'} onClose={close} title="How you eat">
        <Options label="Diet">
          {([['none', 'I eat everything'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']] as [DietKind, string][]).map(([id, title]) => (
            <Option key={id} small on={s.diet === id} title={title} onPick={() => updateSettings({ diet: id, vegDays: id === 'none' ? [] : s.vegDays.length ? s.vegDays : [0, 1, 2, 3, 4, 5, 6] })} />
          ))}
        </Options>
        {s.diet !== 'none' && (
          <div className="mt-6">
            <p className="mb-2.5 text-[16px] font-semibold">On which days?</p>
            <DayPicker days={s.vegDays} onChange={(vegDays) => updateSettings({ vegDays })} />
            {s.diet === 'vegetarian' && <div className="mt-3"><Switch label="I eat eggs on those days" on={s.vegEggs} set={(vegEggs) => updateSettings({ vegEggs })} /></div>}
          </div>
        )}
      </Sheet>
      <BackgroundSheet open={sheet === 'background'} onClose={close} />
      <Sheet open={sheet === 'foods'} onClose={close} title="My foods"><MyFoods /></Sheet>
      <Sheet open={sheet === 'tips'} onClose={close} title="Food tips"><TipList tips={FOOD_TIPS.filter((t) => !t.goal || t.goal === goal)} /></Sheet>
      <Sheet open={sheet === 'supplements'} onClose={close} title="Supplements">
        <TipList tips={SUPPLEMENT_TIPS} />
        <p className="pt-3 text-[14px] leading-relaxed text-muted">General guidance, not medical advice. Check with a doctor, and your parents if you’re under 18, before big changes to how you eat.</p>
      </Sheet>
      <Sheet open={sheet === 'signout'} onClose={close} title="Not everything is saved">
        <p className="text-[16px] leading-relaxed text-muted">Some of what you logged hasn’t reached your account yet. Connect to the internet first, or you’ll lose it.</p>
        <PrimaryButton className="mt-5" onClick={() => { close(); void leave(); }}>Try again</PrimaryButton>
        <SecondaryButton danger className="mt-2.5 w-full" onClick={() => void signOut(true)}>Sign out and lose it</SecondaryButton>
      </Sheet>
      <Sheet open={sheet === 'delete'} onClose={close} title="Delete your account?"><DeleteAccount onKeep={close} /></Sheet>
    </div>
  );
}

const Group = ({ children }: { children: ReactNode }) => <Card className="divide-y divide-line overflow-hidden">{children}</Card>;

function DeleteAccount({ onKeep }: { onKeep: () => void }) {
  const { deleteAccount } = useStore();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const sure = typed.trim().toLowerCase() === 'delete';
  const go = async () => {
    setBusy(true);
    setError(false);
    try {
      await deleteAccount();
    } catch {
      setError(true);
      setBusy(false);
    }
  };
  return (
    <>
      <p className="mb-5 text-[16px] leading-relaxed text-muted">Your food log, photos, weigh-ins, strength results, recipes and chats will be gone for good, and so will the progress photos on this device. Download your data and save copies of your progress photos first if you might want them.</p>
      <Field label="Type DELETE to confirm"><input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoCorrect="off" className={inputClass} /></Field>
      {error && <p role="alert" className="mt-3 text-[15px] text-danger">That didn’t work. Check your internet and try again.</p>}
      <button onClick={go} disabled={!sure || busy} className="press mt-5 h-14 w-full rounded-full bg-danger-soft text-[17px] font-semibold text-danger disabled:opacity-40">{busy ? 'Deleting…' : 'Delete everything'}</button>
      <SecondaryButton className="mt-2.5 w-full" onClick={onKeep}>Keep my account</SecondaryButton>
    </>
  );
}

/** Works out new targets from what changed, keeping everything else. */
function useReplan() {
  const { data, updateSettings } = useStore();
  const toast = useToast();
  return (patch: Partial<Settings>, weight = gainStats(data.settings, data.weighIns).current) => {
    const s = { ...data.settings, ...patch };
    const plan = planFor({ gender: s.gender, age: ageNow(s), heightCm: s.heightCm, weight, goal: s.goal });
    const before = data.settings;
    updateSettings({ ...patch, ...plan });
    toast({ message: `New plan: ${plan.calorieGoal.toLocaleString('en-CA')} calories a day`, action: { label: 'Undo', onClick: () => updateSettings(before) } });
  };
}

function AboutForm({ onDone }: { onDone: () => void }) {
  const { data, updateSettings } = useStore();
  const replan = useReplan();
  const s = data.settings;
  const h = feetInches(s.heightCm);
  const [error, setError] = useState('');
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim().slice(0, 30);
    const age = Number(f.get('age'));
    const feet = Number(f.get('ft'));
    const inches = Number(f.get('in') || 0);
    const gender = String(f.get('gender')) as Settings['gender'];
    // Untouched feet and inches keep the exact centimetres.
    const heightCm = feet === h.ft && inches === h.in ? s.heightCm : toCm(feet, inches);
    if (!name) return setError('Enter a name.');
    if (!Number.isInteger(age) || age < 13 || age > 100) return setError('Age has to be between 13 and 100.');
    if (heightCm < 100 || heightCm > 250 || inches > 11) return setError('That height doesn’t look right.');
    const body = { gender, heightCm, ...(age === ageNow(s) ? {} : { age, ageOn: todayKey() }) };
    if (gender !== s.gender || heightCm !== s.heightCm || age !== ageNow(s)) replan({ name, ...body });
    else updateSettings({ name });
    onDone();
  };
  return (
    <form onSubmit={save} noValidate className="space-y-4 pt-1">
      <Field label="Name"><input name="name" defaultValue={s.name} maxLength={30} autoComplete="given-name" className={inputClass} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Age"><input name="age" type="number" inputMode="numeric" defaultValue={ageNow(s)} className={`${inputClass} num`} /></Field>
        <Field label="Feet"><input name="ft" type="number" inputMode="numeric" defaultValue={h.ft} className={`${inputClass} num`} /></Field>
        <Field label="Inches"><input name="in" type="number" inputMode="numeric" defaultValue={h.in} className={`${inputClass} num`} /></Field>
      </div>
      <Field label="Gender">
        <select name="gender" defaultValue={s.gender} className={`${inputClass} h-[50px]`}><option value="male">Male</option><option value="female">Female</option></select>
      </Field>
      {error && <p role="alert" className="text-[15px] text-danger">{error}</p>}
      <PrimaryButton type="submit">Save</PrimaryButton>
    </form>
  );
}

function GoalForm({ onDone }: { onDone: () => void }) {
  const { data } = useStore();
  const replan = useReplan();
  const s = data.settings;
  const age = ageNow(s);
  const weight = gainStats(s, data.weighIns).current;
  const [goal, setGoal] = useState<Goal>(s.goal);
  const [target, setTarget] = useState(String(s.goalWeight));
  const [error, setError] = useState('');
  const steady = safeGoal(goal, age) === 'maintain';
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const goalWeight = steady ? weight : Math.round(Number(target) * 10) / 10;
    const problem = goalProblem({ goal, age, heightCm: s.heightCm, weight, goalWeight });
    if (problem) return setError(problem);
    // A new goal starts from today, so the chart and bar measure the right thing.
    replan({ goal, goalWeight, startWeight: weight, startDate: todayKey() }, weight);
    onDone();
  };
  return (
    <form onSubmit={save} noValidate className="pt-1">
      <Options label="Main goal">
        {(['lose', 'gain', 'maintain'] as const).map((g) => <Option key={g} small on={goal === g} title={GOAL_LABEL[g]} onPick={() => { setGoal(g); setError(''); }} />)}
      </Options>
      {age < 18 && goal === 'lose' && <TeenNote />}
      {!steady && (
        <div className="mt-5"><Field label="Goal weight (lb)" hint={`You’re at ${weight} lb now.`}><input value={target} onChange={(e) => setTarget(e.target.value)} type="number" inputMode="decimal" step="any" className={`${inputClass} num h-16 !text-[26px] font-bold`} /></Field></div>
      )}
      {error && <p role="alert" className="mt-3 text-[15px] text-danger">{error}</p>}
      <p className="mt-4 text-[14px] leading-relaxed text-muted">Saving works out new calories and protein, and starts your weight progress from today.</p>
      <PrimaryButton type="submit" className="mt-4">Save goal</PrimaryButton>
    </form>
  );
}

function NumberForm({ field, onDone }: { field: 'calorieGoal' | 'proteinGoal'; onDone: () => void }) {
  const { data, updateSettings } = useStore();
  const s = data.settings;
  const age = ageNow(s);
  const weight = gainStats(s, data.weighIns).current;
  const floor = calorieFloor({ gender: s.gender, age, heightCm: s.heightCm, weight });
  const [min, max, unit, hint] =
    field === 'calorieGoal'
      ? [floor, 5000, 'cal', age < 18 ? `You’re still growing, so ${floor.toLocaleString('en-CA')} is the lowest we’ll go.` : `${floor.toLocaleString('en-CA')} is the lowest we’ll go. Eating less than that needs a doctor.`] as const
      : [40, 200, 'g', 'About 1.2 g for every kg you weigh, or 1.6 g if you’re gaining, losing or training hard.'] as const;
  const [value, setValue] = useState(String(s[field]));
  const [error, setError] = useState('');
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Math.round(Number(value));
    if (!(v >= min && v <= max)) return setError(`Pick a number from ${min.toLocaleString('en-CA')} to ${max.toLocaleString('en-CA')}.`);
    updateSettings({ [field]: v });
    onDone();
  };
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <Field label={unit === 'g' ? 'Grams' : 'Calories'} hint={hint}>
        <input value={value} onChange={(e) => setValue(e.target.value)} type="number" inputMode="numeric" className={`${inputClass} num h-[76px] text-center !text-[36px] font-bold`} />
      </Field>
      {error && <p role="alert" className="text-[15px] text-danger">{error}</p>}
      <PrimaryButton type="submit">Save</PrimaryButton>
    </form>
  );
}

function Switch({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div className="flex min-h-[56px] items-center gap-3">
      <span className="flex-1 text-[16px]">{label}</span>
      <Toggle label={label} checked={on} onChange={set} />
    </div>
  );
}

function TipList({ tips }: { tips: Tip[] }) {
  return (
    <ul className="divide-y divide-line">
      {tips.map((t) => (
        <li key={t.id} className="py-4">
          <p className="text-[17px] font-semibold">{t.title}</p>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">{t.body}</p>
        </li>
      ))}
    </ul>
  );
}

function MyFoods() {
  const { data, saveFood, deleteFood } = useStore();
  const [edit, setEdit] = useState<Food | null>(null);
  if (edit) {
    const submit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const n = (k: string) => Math.max(0, Math.round(Number(f.get(k)) * 10) / 10 || 0);
      const opt = (k: string) => (f.get(k) === '' ? undefined : n(k));
      saveFood({ id: edit.id, name: String(f.get('name')).trim(), calories: Math.round(n('calories')), protein: n('protein'), carbs: opt('carbs'), fat: opt('fat') });
      setEdit(null);
    };
    return (
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><input name="name" defaultValue={edit.name} required className={inputClass} /></Field>
        <div className="grid grid-cols-2 gap-3">
          {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <Field key={k} label={k === 'calories' ? 'Calories' : `${k[0].toUpperCase()}${k.slice(1)} (g)`}>
              <input name={k} type="number" inputMode="decimal" min={k === 'calories' ? 1 : 0} step="any" required={k === 'calories'} defaultValue={edit[k] || ''} className={`${inputClass} num`} />
            </Field>
          ))}
        </div>
        <PrimaryButton type="submit">Save food</PrimaryButton>
        <SecondaryButton className="w-full" onClick={() => setEdit(null)}>Cancel</SecondaryButton>
      </form>
    );
  }
  return (
    <>
      {!data.foods.length && <p className="pb-4 text-[15px] leading-relaxed text-muted">Foods that aren’t in the list, like home cooking, live here. Add one once and it shows up first in search.</p>}
      <ul className="divide-y divide-line">
        {data.foods.map((f) => (
          <li key={f.id} className="flex min-h-[64px] items-center gap-1">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-medium">{f.name}</span>
              <span className="num text-[14px] text-muted">{f.calories} cal · {f.protein} g protein</span>
            </span>
            <button onClick={() => setEdit(f)} aria-label={`Edit ${f.name}`} className="press grid size-11 place-items-center rounded-full text-muted"><Pencil size={17} /></button>
            <button onClick={() => deleteFood(f.id)} aria-label={`Delete ${f.name}`} className="press grid size-11 place-items-center rounded-full text-faint"><Trash2 size={17} /></button>
          </li>
        ))}
      </ul>
      <SecondaryButton className="mt-3 w-full" onClick={() => setEdit({ id: uid(), name: '', calories: 0, protein: 0 })}><Plus size={18} /> New food</SecondaryButton>
    </>
  );
}
