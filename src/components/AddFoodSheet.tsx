import { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Sheet } from './Sheet';
import { Field, IconTile, PrimaryButton, inputClass } from './ui';
import { RecipeIcon } from './RecipeIcon';
import { MEALS } from '../lib/seed';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { uid } from '../lib/id';
import type { DateKey, MealId } from '../lib/types';

type Mode = 'foods' | 'recipes' | 'custom';

interface Props {
  open: boolean;
  onClose: () => void;
  date: DateKey;
  initialMeal: MealId;
}

export function AddFoodSheet({ open, onClose, date, initialMeal }: Props) {
  const { data, addFood, removeFood, saveFood } = useStore();
  const toast = useToast();
  const [meal, setMeal] = useState<MealId>(initialMeal);
  const [mode, setMode] = useState<Mode>('foods');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [cal, setCal] = useState('');
  const [protein, setProtein] = useState('');
  const [remember, setRemember] = useState(true);

  useEffect(() => {
    if (open) {
      setMeal(initialMeal);
      setQuery('');
    }
  }, [open, initialMeal]);

  const q = query.trim().toLowerCase();
  const foods = useMemo(() => data.foods.filter((f) => f.name.toLowerCase().includes(q)), [data.foods, q]);
  const recipes = useMemo(() => data.recipes.filter((r) => r.name.toLowerCase().includes(q)), [data.recipes, q]);
  const mealLabel = MEALS.find((m) => m.id === meal)!.short;

  const log = (item: { name: string; calories: number; protein: number }) => {
    const entry = addFood(date, { meal, name: item.name, calories: item.calories, protein: item.protein });
    toast({
      message: `${item.name} added to ${mealLabel}`,
      action: { label: 'Undo', onClick: () => removeFood(date, entry.id) },
    });
  };

  const submitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const c = Number(cal);
    const p = Number(protein || 0);
    if (!name.trim() || !Number.isFinite(c) || c < 0 || !Number.isFinite(p) || p < 0) return;
    const item = { name: name.trim(), calories: Math.round(c), protein: Math.round(p * 10) / 10 };
    log(item);
    if (remember) saveFood({ id: uid(), ...item });
    setName('');
    setCal('');
    setProtein('');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Add food">
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {MEALS.map((m) => (
          <button
            key={m.id}
            onClick={() => setMeal(m.id)}
            className={`press shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold ${
              meal === m.id ? 'bg-accent text-accent-ink' : 'bg-white/[0.06] text-ink'
            }`}
          >
            {m.short}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-3 rounded-xl bg-white/[0.05] p-1" role="tablist">
        {(['foods', 'recipes', 'custom'] as Mode[]).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-lg py-2 text-[14px] font-semibold capitalize transition-colors ${
              mode === m ? 'bg-white/12 text-ink' : 'text-muted'
            }`}
          >
            {m === 'foods' ? 'Quick add' : m === 'recipes' ? 'Recipes' : 'Custom'}
          </button>
        ))}
      </div>

      {mode !== 'custom' && (
        <div className="relative mt-3">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'foods' ? 'Search foods' : 'Search recipes'}
            className={`${inputClass} pl-10`}
            type="search"
          />
        </div>
      )}

      {mode === 'foods' && (
        <ul className="mt-3 divide-y divide-line">
          {foods.map((f) => (
            <li key={f.id}>
              <button onClick={() => log(f)} className="press flex w-full items-center gap-3 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{f.name}</span>
                  <span className="num block text-[13px] text-muted">
                    {f.calories} cal · {f.protein} g protein
                  </span>
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
                  <Plus size={18} strokeWidth={2.75} />
                </span>
              </button>
            </li>
          ))}
          {!foods.length && <p className="py-6 text-center text-muted">No match. Try Custom.</p>}
        </ul>
      )}

      {mode === 'recipes' && (
        <ul className="mt-3 divide-y divide-line">
          {recipes.map((r) => (
            <li key={r.id}>
              <button onClick={() => log(r)} className="press flex w-full items-center gap-3 py-3 text-left">
                <IconTile color={r.color} size={40}>
                  <RecipeIcon category={r.category} size={19} />
                </IconTile>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{r.name}</span>
                  <span className="num block text-[13px] text-muted">
                    {r.calories} cal · {r.protein} g protein
                  </span>
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
                  <Plus size={18} strokeWidth={2.75} />
                </span>
              </button>
            </li>
          ))}
          {!recipes.length && <p className="py-6 text-center text-muted">No match.</p>}
        </ul>
      )}

      {mode === 'custom' && (
        <form onSubmit={submitCustom} className="mt-4 space-y-4">
          <Field label="Food name">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Butter chicken + rice" className={inputClass} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Calories">
              <input value={cal} onChange={(e) => setCal(e.target.value)} inputMode="numeric" type="number" min="0" placeholder="0" className={`${inputClass} num`} required />
            </Field>
            <Field label="Protein (g)">
              <input value={protein} onChange={(e) => setProtein(e.target.value)} inputMode="decimal" type="number" min="0" step="0.1" placeholder="0" className={`${inputClass} num`} />
            </Field>
          </div>
          <label className="flex items-center gap-3 py-1 text-[15px]">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 accent-[var(--color-accent)]" />
            Save to my quick add list
          </label>
          <PrimaryButton type="submit">Add to {mealLabel}</PrimaryButton>
        </form>
      )}
    </Sheet>
  );
}
