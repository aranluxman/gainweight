import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { MEALS } from '../lib/seed';
import { dayTotals } from '../lib/logic';
import type { Dish } from '../lib/dishes';
import { MICROS, microGoals, microTotals, tidy } from '../lib/nutrients';
import type { DateKey, FoodEntry } from '../lib/types';
import { Macros } from './AddFoodSheet';
import { MealIcon } from './FoodIcon';
import { Photo } from './Photo';
import { Chevron, Collapse } from './ui';

/** One thing you ate. Tap it for what's in it and its numbers. */
export function DishRow({ dish, date, showMeal, className = '' }: { dish: Dish; date: DateKey; showMeal?: boolean; className?: string }) {
  const { data, removeFood } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { parts, times } = dish;
  const mixed = parts.length > 1 && times === 1;
  const t = dayTotals({ checks: {}, food: parts });
  const goals = microGoals(data.settings);
  const { totals, unknown } = microTotals(parts);
  const best = totals.map((v, i) => ({ m: MICROS[i], v, pct: v / goals[i] })).filter((x) => x.pct >= 0.05).sort((a, b) => b.pct - a.pct).slice(0, 4);
  const sub = [showMeal && MEALS.find((m) => m.id === dish.meal)!.short, mixed ? `${parts.length} items` : parts.length === 1 && parts[0].portion, !showMeal && `${Math.round(t.protein)} g protein`].filter(Boolean).join(' · ');

  const remove = (list: FoodEntry[], name: string) => {
    const undos = list.map((f) => removeFood(date, f.id));
    toast({ message: `${name} removed`, action: { label: 'Undo', onClick: () => undos.forEach((u) => u()) } });
  };

  return (
    <li>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={`flex min-h-[68px] w-full items-center gap-3.5 py-2.5 text-left active:bg-fill ${className}`}>
        <Thumb photo={dish.photo} meal={dish.meal} />
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-snug font-semibold">{dish.name}{times > 1 && <span className="num font-medium text-muted"> × {times}</span>}</span>
          <span className="num mt-0.5 block text-[14px] text-muted">{sub}</span>
        </span>
        <span className="num text-[16px] font-semibold">{Math.round(t.calories).toLocaleString('en-CA')}</span>
        <Chevron open={open} />
      </button>
      <Collapse open={open}>
        <div className={`pb-3 ${className}`}>
          {parts.length > 1 && (
            <ul className="divide-y divide-line rounded-[18px] bg-soft pl-4">
              {parts.map((f) => (
                <li key={f.id} className="flex min-h-[52px] items-center gap-2 pr-1">
                  <span className="min-w-0 flex-1 py-1.5">
                    <span className="block text-[15px] leading-snug font-medium">{f.name}</span>
                    {f.portion && <span className="num block text-[13px] text-muted">{f.portion}</span>}
                  </span>
                  <span className="num text-[15px] text-muted">{Math.round(f.calories)}</span>
                  <button onClick={() => remove([f], f.name)} aria-label={`Remove ${f.name}`} className="press grid size-11 shrink-0 place-items-center rounded-full text-faint"><X size={16} /></button>
                </li>
              ))}
            </ul>
          )}
          <div className={parts.length > 1 ? '-mt-2' : '-mt-4'}><Macros n={t} /></div>
          <p className="num mt-3 text-[14px] leading-relaxed text-muted">
            {best.length ? <>Best for: {best.map((x) => `${x.m.name} ${tidy(x.v)} ${x.m.unit} (${Math.round(x.pct * 100)}% of your day)`).join(', ')}.</> : unknown ? 'No vitamin numbers for this food.' : 'Not much of any vitamin or mineral in this one.'}
          </p>
          <button onClick={() => remove(parts, dish.name)} className="press mt-1 -ml-1 flex h-11 items-center gap-2 px-1 text-[15px] font-semibold text-danger"><Trash2 size={17} /> {parts.length > 1 ? 'Remove all' : 'Remove'}</button>
        </div>
      </Collapse>
    </li>
  );
}

function Thumb({ photo, meal }: { photo?: string; meal: FoodEntry['meal'] }) {
  const icon = <MealIcon meal={meal} size={48} />;
  return photo ? <span className="block size-12 shrink-0 overflow-hidden rounded-[14px]"><Photo path={photo} alt="" className="size-full" fallback={icon} /></span> : icon;
}
