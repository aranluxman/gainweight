import { useRef, useState, type ReactNode } from 'react';
import { Beef, CalendarDays, Download, Egg, Flame, Leaf, Lightbulb, ListChecks, Moon, Pencil, Pill, Plus, RotateCcw, Scale, Smartphone, Sun, Target, Trash2, Truck, Upload, UserRound } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CHECKLIST, FOOD_TIPS, SUPPLEMENT_TIPS, WHY_THIS_WORKS, type Tip } from '../lib/seed';
import { badges, levelFor, totalXp, type Badge } from '../lib/game';
import { macroGoals } from '../lib/logic';
import { exportJSON, importJSON } from '../lib/storage';
import { formatShort, todayKey } from '../lib/dates';
import { uid } from '../lib/id';
import type { DateKey, Food, Settings, ThemeMode } from '../lib/types';
import { BadgeGlyph } from '../components/BadgeGlyph';
import { Sheet } from '../components/Sheet';
import { Bar, Card, Field, GroupLabel, PageHeader, PrimaryButton, Ring, Row, SecondaryButton, Segmented, Toggle, inputClass } from '../components/ui';

type Editable = 'calorieGoal' | 'proteinGoal' | 'eggGoalWeek' | 'eggGoalDay' | 'startWeight' | 'weeklyGainGoal';
const GOALS: Record<Editable, { label: string; unit: string; min: number; max: number; step: number; hint: string }> = {
  calorieGoal: { label: 'Calories a day', unit: 'cal', min: 1800, max: 5000, step: 50, hint: 'Aim for 300 to 500 above what keeps your weight the same.' },
  proteinGoal: { label: 'Protein a day', unit: 'g', min: 100, max: 120, step: 5, hint: 'Your range is 100 to 120 g. More doesn’t build more.' },
  eggGoalWeek: { label: 'Eggs a week', unit: 'eggs', min: 1, max: 28, step: 1, hint: '3 a day, with one day of 2, is 20.' },
  eggGoalDay: { label: 'Eggs a day', unit: 'eggs', min: 1, max: 4, step: 1, hint: 'Shown on the Home egg counter.' },
  startWeight: { label: 'Start weight', unit: 'lb', min: 50, max: 400, step: 0.1, hint: 'Where the goal line on your chart begins.' },
  weeklyGainGoal: { label: 'Gain per week', unit: 'lb', min: 0.25, max: 1, step: 0.05, hint: '0.5 lb a week is the healthy speed.' },
};
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Profile({ today }: { today: DateKey }) {
  const { data, updateSettings, replaceAll, reset } = useStore();
  const toast = useToast();
  const s = data.settings;
  const file = useRef<HTMLInputElement>(null);
  const [goal, setGoal] = useState<Editable | null>(null);
  const [sheet, setSheet] = useState<'name' | 'date' | 'checklist' | 'veg' | 'foods' | 'tips' | 'supplements' | 'badges' | 'reset' | null>(null);
  const level = levelFor(totalXp(data));
  const all = badges(data);
  const earned = all.filter((b) => b.earned);
  // Earned ones first, then whatever you're closest to.
  const shelf = [...earned.reverse(), ...all.filter((b) => !b.earned).sort((a, b) => b.value / b.target - a.value / a.target)].slice(0, 6);
  const macros = macroGoals(s);
  const close = () => setSheet(null);

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJSON(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `gaintrack-backup-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ message: 'Backup downloaded' });
  };
  const restore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const before = data;
    try {
      replaceAll(importJSON(await f.text()));
      toast({ message: 'Backup restored', action: { label: 'Undo', onClick: () => replaceAll(before) } });
    } catch (err) {
      toast({ message: err instanceof Error ? err.message : 'That file didn’t work' });
    }
  };

  return (
    <div>
      <PageHeader title="Profile" />
      <Card className="flex items-center gap-4 p-4">
        <Ring value={level.pct} size={72} stroke={5} color="var(--color-orange)">
          <span className="grid size-[54px] place-items-center rounded-full bg-solid text-[20px] font-bold text-on-solid">{s.name.slice(0, 1).toUpperCase()}</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[21px] font-bold tracking-[-0.02em]">{s.name}</p>
          <p className="num text-[15px] text-muted">Level {level.level} · {level.title}</p>
          <p className="num text-[14px] text-muted">{level.into} of {level.need} XP</p>
        </div>
      </Card>

      <div className="mt-7 mb-2 flex items-center justify-between px-1">
        <h2 className="text-[15px] font-medium text-muted">Badges</h2>
        <button onClick={() => setSheet('badges')} className="press -my-2 h-11 text-[15px] font-medium text-muted">{earned.length} of {all.length}, see all</button>
      </div>
      <Card className="grid grid-cols-3 gap-y-5 px-3 py-5">
        {shelf.map((b) => <Medal key={b.id} b={b} />)}
      </Card>

      <GroupLabel>Goals</GroupLabel>
      <Group>
        <Row icon={Target} label="Calories a day" value={s.calorieGoal.toLocaleString('en-CA')} onClick={() => setGoal('calorieGoal')} />
        <Row icon={Beef} label="Protein a day" value={`${s.proteinGoal} g`} onClick={() => setGoal('proteinGoal')} />
        <Row icon={Flame} label="Carbs and fat" value={`${macros.carbs} g, ${macros.fat} g`} />
        <Row icon={Egg} label="Eggs a week" value={s.eggGoalWeek} onClick={() => setGoal('eggGoalWeek')} />
        <Row icon={Egg} label="Eggs a day" value={s.eggGoalDay} onClick={() => setGoal('eggGoalDay')} />
        <Row icon={Scale} label="Gain per week" value={`${s.weeklyGainGoal} lb`} onClick={() => setGoal('weeklyGainGoal')} />
      </Group>

      <GroupLabel>My plan</GroupLabel>
      <Group>
        <Row icon={Leaf} label="Veggie days" value={s.vegDays.length ? s.vegDays.map((d) => WEEK[d]).join(', ') : 'None'} onClick={() => setSheet('veg')} />
        <Row icon={ListChecks} label="Daily boxes" value={CHECKLIST.filter((c) => s.checklist[c.id]).length} onClick={() => setSheet('checklist')} />
        <Row icon={Pencil} label="My foods" value={data.foods.length} onClick={() => setSheet('foods')} />
      </Group>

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
          {s.theme === 'auto' ? 'Follows your phone, dark at night.' : s.theme === 'light' ? 'Always light.' : 'Always dark.'}
        </p>
      </Card>

      <GroupLabel>Account</GroupLabel>
      <Group>
        <Row icon={UserRound} label="Name" value={s.name} onClick={() => setSheet('name')} />
        <Row icon={Scale} label="Start weight" value={`${s.startWeight} lb`} onClick={() => setGoal('startWeight')} />
        <Row icon={CalendarDays} label="Start date" value={formatShort(s.startDate)} onClick={() => setSheet('date')} />
        <Row icon={Download} label="Export a backup" onClick={download} />
        <Row icon={Upload} label="Restore a backup" onClick={() => file.current?.click()} />
        <Row icon={RotateCcw} label="Reset everything" danger onClick={() => setSheet('reset')} />
      </Group>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={restore} />
      <p className="mt-4 px-1 text-[14px] leading-relaxed text-muted">
        Everything is saved on this phone only, so export a backup now and then. Photos and sentences you give the AI go to OpenAI to be read, and the app doesn’t keep them. Food data: USDA FoodData Central.
      </p>

      <GoalSheet field={goal} onClose={() => setGoal(null)} />
      <Sheet open={sheet === 'name'} onClose={close} title="Name">
        <form onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('name')).trim(); if (v) updateSettings({ name: v.slice(0, 30) }); close(); }} className="space-y-4">
          <Field label="What should the app call you?"><input name="name" defaultValue={s.name} maxLength={30} required className={inputClass} /></Field>
          <PrimaryButton type="submit">Save</PrimaryButton>
        </form>
      </Sheet>
      <Sheet open={sheet === 'date'} onClose={close} title="Start date">
        <form onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('date')); if (v) updateSettings({ startDate: v }); close(); }} className="space-y-4">
          <Field label="When did you start?"><input name="date" type="date" defaultValue={s.startDate} max={today} required className={inputClass} /></Field>
          <PrimaryButton type="submit">Save</PrimaryButton>
        </form>
      </Sheet>
      <Sheet open={sheet === 'checklist'} onClose={close} title="Daily boxes">
        <p className="mb-3 text-[15px] leading-relaxed text-muted">Your streak needs breakfast, snack, lunch, smoothie and dinner. The others are extra XP.</p>
        <div className="divide-y divide-line">
          {CHECKLIST.map((c) => <Switch key={c.id} label={c.label} on={s.checklist[c.id]} set={(v) => updateSettings({ checklist: { ...s.checklist, [c.id]: v } })} />)}
        </div>
      </Sheet>
      <Sheet open={sheet === 'veg'} onClose={close} title="Veggie days">
        <p className="mb-4 text-[15px] leading-relaxed text-muted">On these days the app hides meat and fish from foods, recipes and challenges.</p>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEK.map((d, i) => {
            const on = s.vegDays.includes(i);
            return (
              <button key={d} aria-pressed={on} onClick={() => updateSettings({ vegDays: on ? s.vegDays.filter((x) => x !== i) : [...s.vegDays, i].sort() })} className={`press h-14 rounded-[16px] text-[14px] font-semibold ${on ? 'bg-accent text-accent-ink' : 'bg-fill'}`}>{d}</button>
            );
          })}
        </div>
        <div className="mt-4"><Switch label="Eggs are okay on veggie days" on={s.vegEggs} set={(vegEggs) => updateSettings({ vegEggs })} /></div>
      </Sheet>
      <Sheet open={sheet === 'foods'} onClose={close} title="My foods"><MyFoods /></Sheet>
      <Sheet open={sheet === 'tips'} onClose={close} title="Food tips">
        <div className="rounded-[24px] bg-accent-soft p-5">
          <Truck size={26} className="text-accent-text" />
          <p className="title mt-3 text-[24px] font-bold">No truck, no building.</p>
          <p className="mt-2 text-[15px] leading-relaxed">{WHY_THIS_WORKS.body}</p>
        </div>
        <TipList tips={FOOD_TIPS} />
      </Sheet>
      <Sheet open={sheet === 'supplements'} onClose={close} title="Supplements">
        <TipList tips={SUPPLEMENT_TIPS} />
        <p className="pt-3 text-[14px] leading-relaxed text-muted">General guidance, not medical advice. Check with your parents or a doctor before big changes to how you eat.</p>
      </Sheet>
      <Sheet open={sheet === 'badges'} onClose={close} title="Badges" tall>
        <div className="grid grid-cols-3 gap-y-6 pt-2 pb-4">{all.map((b) => <Medal key={b.id} b={b} full />)}</div>
      </Sheet>
      <Sheet open={sheet === 'reset'} onClose={close} title="Delete everything?">
        <p className="text-[16px] leading-relaxed text-muted">Your streak, food, weigh-ins, badges and own recipes will be gone for good. Export a backup first if you might want them.</p>
        <button onClick={() => { reset(); close(); toast({ message: 'Everything reset' }); }} className="press mt-5 h-14 w-full rounded-full bg-danger-soft text-[17px] font-semibold text-danger">Delete everything</button>
        <SecondaryButton className="mt-2.5 w-full" onClick={close}>Keep my data</SecondaryButton>
      </Sheet>
    </div>
  );
}

const Group = ({ children }: { children: ReactNode }) => <Card className="divide-y divide-line overflow-hidden">{children}</Card>;

function Switch({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div className="flex min-h-[56px] items-center gap-3">
      <span className="flex-1 text-[16px]">{label}</span>
      <Toggle label={label} checked={on} onChange={set} />
    </div>
  );
}

function Medal({ b, full }: { b: Badge; full?: boolean }) {
  return (
    <div className="flex flex-col items-center px-1 text-center">
      <span className={`grid size-[60px] place-items-center rounded-full ${b.earned ? 'bg-orange-soft text-orange' : 'bg-fill text-faint'}`}><BadgeGlyph icon={b.icon} size={26} /></span>
      <span className={`mt-2 text-[14px] leading-tight font-semibold ${b.earned ? '' : 'text-muted'}`}>{b.name}</span>
      {full && <span className="mt-1 text-[13px] leading-snug text-muted">{b.how}</span>}
      {b.earned ? (
        <span className="mt-1 text-[13px] text-accent-text">Earned</span>
      ) : (
        <>
          <Bar value={b.value / b.target} color="var(--color-orange)" className="mt-2 !h-1 w-12" />
          <span className="num mt-1 text-[13px] text-muted">{b.value} of {b.target}</span>
        </>
      )}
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

function GoalSheet({ field, onClose }: { field: Editable | null; onClose: () => void }) {
  const { data, updateSettings } = useStore();
  // Keep the last field while the sheet slides away.
  const last = useRef<Editable>('calorieGoal');
  if (field) last.current = field;
  const key = last.current;
  const g = GOALS[key];
  return (
    <Sheet open={field !== null} onClose={onClose} title={g.label}>
      <form
        key={key + String(field !== null)}
        onSubmit={(e) => {
          e.preventDefault();
          const v = Number(new FormData(e.currentTarget).get('v'));
          updateSettings({ [key]: Math.min(g.max, Math.max(g.min, Math.round(v * 100) / 100)) } as Partial<Settings>);
          onClose();
        }}
        className="space-y-4"
      >
        <Field label={`${g.label} (${g.unit})`} hint={g.hint}>
          <input name="v" type="number" inputMode="decimal" defaultValue={data.settings[key]} min={g.min} max={g.max} step={g.step < 1 ? 'any' : 1} required className={`${inputClass} num h-[76px] text-center !text-[36px] font-bold`} />
        </Field>
        <PrimaryButton type="submit">Save</PrimaryButton>
      </form>
    </Sheet>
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
