import { useRef, useState } from 'react';
import { ChevronRight, Download, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CHECKLIST } from '../lib/seed';
import { exportJSON, importJSON } from '../lib/storage';
import { uid } from '../lib/id';
import { todayKey } from '../lib/dates';
import type { Food, Settings as S } from '../lib/types';
import { Sheet } from '../components/Sheet';
import { Field, PrimaryButton, SecondaryButton, inputClass } from '../components/ui';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings, replaceAll, reset } = useStore();
  const toast = useToast();
  const s = data.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [foodsOpen, setFoodsOpen] = useState(false);

  const num = (key: keyof S, min: number, max: number, decimals = 0) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (e.target.value === '' || !Number.isFinite(v)) return;
    const f = 10 ** decimals;
    updateSettings({ [key]: Math.min(max, Math.max(min, Math.round(v * f) / f)) } as Partial<S>);
  };

  const download = () => {
    const blob = new Blob([exportJSON(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gaintrack-backup-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast({ message: 'Backup downloaded' });
  };

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const next = importJSON(await file.text());
      replaceAll(next);
      toast({ message: 'Backup restored' });
    } catch (err) {
      toast({ message: err instanceof Error ? err.message : 'Import failed' });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        setConfirmReset(false);
        onClose();
      }}
      title="Settings"
    >
      <div className="space-y-6 pt-1">
        <section className="space-y-4">
          <Group>Goals</Group>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Your name">
              <input key={`n${s.name}`} defaultValue={s.name} onBlur={(e) => updateSettings({ name: e.target.value.trim() || 'Aran' })} className={inputClass} />
            </Field>
            <Field label="Start date">
              <input type="date" value={s.startDate} max={todayKey()} onChange={(e) => e.target.value && updateSettings({ startDate: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Start weight (lb)">
              <input key={`w${s.startWeight}`} defaultValue={s.startWeight} onBlur={num('startWeight', 50, 400, 1)} type="number" inputMode="decimal" step="0.1" className={`${inputClass} num`} />
            </Field>
            <Field label="Gain goal (lb/week)">
              <input key={`g${s.weeklyGainGoal}`} defaultValue={s.weeklyGainGoal} onBlur={num('weeklyGainGoal', 0.1, 2, 2)} type="number" inputMode="decimal" step="0.05" className={`${inputClass} num`} />
            </Field>
            <Field label="Calories / day" hint="Maintenance + 300–500">
              <input key={`c${s.calorieGoal}`} defaultValue={s.calorieGoal} onBlur={num('calorieGoal', 1200, 6000)} type="number" inputMode="numeric" step="50" className={`${inputClass} num`} />
            </Field>
            <Field label="Protein g / day" hint="100 to 120">
              <input key={`p${s.proteinGoal}`} defaultValue={s.proteinGoal} onBlur={num('proteinGoal', 100, 120)} type="number" inputMode="numeric" min="100" max="120" className={`${inputClass} num`} />
            </Field>
            <Field label="Eggs / week">
              <input key={`e${s.eggGoalWeek}`} defaultValue={s.eggGoalWeek} onBlur={num('eggGoalWeek', 1, 50)} type="number" inputMode="numeric" className={`${inputClass} num`} />
            </Field>
            <Field label="Eggs / day">
              <input key={`d${s.eggGoalDay}`} defaultValue={s.eggGoalDay} onBlur={num('eggGoalDay', 1, 10)} type="number" inputMode="numeric" className={`${inputClass} num`} />
            </Field>
          </div>
        </section>

        <section>
          <Group>Checklist on Today</Group>
          <p className="mb-2 text-[13px] text-muted">A day counts for your streak when every meal box that’s on here is ticked, plus the smoothie.</p>
          <div className="divide-y divide-line overflow-hidden rounded-2xl bg-white/[0.04]">
            {CHECKLIST.map((c) => (
              <label key={c.id} className="flex min-h-[52px] items-center gap-3 px-4">
                <span className="flex-1 text-[15px]">{c.label}</span>
                <Toggle
                  checked={s.checklist[c.id]}
                  onChange={(v) => updateSettings({ checklist: { ...s.checklist, [c.id]: v } })}
                />
              </label>
            ))}
          </div>
        </section>

        <section>
          <Group>Food list</Group>
          <button
            onClick={() => setFoodsOpen(true)}
            className="press flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-white/[0.04] px-4 text-left"
          >
            <span className="flex-1 text-[15px]">Edit quick add foods</span>
            <span className="num text-[14px] text-muted">{data.foods.length}</span>
            <ChevronRight size={18} className="text-faint" />
          </button>
        </section>

        <section className="space-y-2.5">
          <Group>Your data</Group>
          <p className="text-[13px] text-muted">Everything is saved on this phone only. Export a backup now and then.</p>
          <div className="grid grid-cols-2 gap-2.5">
            <SecondaryButton onClick={download}>
              <Download size={17} /> Export
            </SecondaryButton>
            <SecondaryButton onClick={() => fileRef.current?.click()}>
              <Upload size={17} /> Import
            </SecondaryButton>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onImport} />
          {confirmReset ? (
            <div className="rounded-2xl bg-danger/10 p-4 ring-1 ring-danger/30">
              <p className="text-[15px] font-semibold text-danger">Delete everything?</p>
              <p className="mt-1 text-[13px] text-muted">All checklists, food logs, weigh-ins and your recipes will be gone. This can’t be undone.</p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <SecondaryButton onClick={() => setConfirmReset(false)}>Cancel</SecondaryButton>
                <button
                  onClick={() => {
                    reset();
                    setConfirmReset(false);
                    toast({ message: 'Everything reset' });
                  }}
                  className="press h-12 rounded-2xl bg-danger text-[15px] font-bold text-[#3b0a0a]"
                >
                  Reset all
                </button>
              </div>
            </div>
          ) : (
            <SecondaryButton danger className="w-full" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={17} /> Reset everything
            </SecondaryButton>
          )}
        </section>
        <p className="pb-2 text-center text-[12px] text-faint">GainTrack v1 · works offline</p>
      </div>
      <FoodsSheet open={foodsOpen} onClose={() => setFoodsOpen(false)} />
    </Sheet>
  );
}

function Group({ children }: { children: string }) {
  return <h3 className="mb-2 text-[13px] font-semibold tracking-[0.06em] text-muted uppercase">{children}</h3>;
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-accent' : 'bg-white/15'}`}
    >
      <span
        className="absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-md transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
        style={{ transform: checked ? 'translateX(20px)' : 'none' }}
      />
    </button>
  );
}

function FoodsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, saveFood, deleteFood } = useStore();
  const [edit, setEdit] = useState<Food | null>(null);

  const startNew = () => setEdit({ id: uid(), name: '', calories: 0, protein: 0 });

  return (
    <Sheet open={open} onClose={() => { setEdit(null); onClose(); }} title="Quick add foods">
      {edit ? (
        <form
          className="space-y-4 pt-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (!edit.name.trim()) return;
            saveFood({ ...edit, name: edit.name.trim() });
            setEdit(null);
          }}
        >
          <Field label="Name">
            <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className={inputClass} required autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories">
              <input value={edit.calories} onChange={(e) => setEdit({ ...edit, calories: Math.max(0, Math.round(Number(e.target.value) || 0)) })} type="number" inputMode="numeric" min="0" className={`${inputClass} num`} />
            </Field>
            <Field label="Protein (g)">
              <input value={edit.protein} onChange={(e) => setEdit({ ...edit, protein: Math.max(0, Number(e.target.value) || 0) })} type="number" inputMode="decimal" min="0" step="0.1" className={`${inputClass} num`} />
            </Field>
          </div>
          <PrimaryButton type="submit">Save food</PrimaryButton>
          <SecondaryButton className="w-full" onClick={() => setEdit(null)}>Cancel</SecondaryButton>
        </form>
      ) : (
        <>
          <SecondaryButton className="mb-3 w-full" onClick={startNew}>
            <Plus size={18} /> New food
          </SecondaryButton>
          <ul className="divide-y divide-line">
            {data.foods.map((f) => (
              <li key={f.id} className="flex items-center gap-2 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{f.name}</span>
                  <span className="num text-[12px] text-muted">{f.calories} cal · {f.protein} g</span>
                </span>
                <button onClick={() => setEdit(f)} aria-label={`Edit ${f.name}`} className="press grid size-9 place-items-center rounded-full text-muted active:bg-white/5">
                  <Pencil size={16} />
                </button>
                <button onClick={() => deleteFood(f.id)} aria-label={`Delete ${f.name}`} className="press grid size-9 place-items-center rounded-full text-faint active:text-danger">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
