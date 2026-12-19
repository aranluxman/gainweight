import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { MEALS, mealForHour } from '../lib/seed';
import { dayTotals } from '../lib/logic';
import { addDays, formatLong } from '../lib/dates';
import type { DateKey, MealId } from '../lib/types';
import { Bar, Card, PageHeader } from '../components/ui';
import { AddFoodSheet } from '../components/AddFoodSheet';

export function FoodLog({ today }: { today: DateKey }) {
  const { data, removeFood, restoreFood } = useStore();
  const toast = useToast();
  const [date, setDate] = useState(today);
  const [sheetMeal, setSheetMeal] = useState<MealId | null>(null);
  const [lastMeal, setLastMeal] = useState<MealId>('breakfast');
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const day = data.days[date];
  const totals = dayTotals(day);
  const { calorieGoal, proteinGoal } = data.settings;
  const isToday = date === today;
  const visibleMeals = MEALS.filter((m) => m.id !== 'evening' || data.settings.checklist.evening || day?.food.some((f) => f.meal === 'evening'));

  const go = (n: number) => {
    const next = addDays(date, n);
    if (next > today) return;
    setDate(next);
  };

  const openAdd = (meal: MealId) => {
    setLastMeal(meal);
    setSheetMeal(meal);
  };

  const onDelete = (id: string) => {
    const removed = removeFood(date, id);
    if (removed) toast({ message: `Removed ${removed.name}`, action: { label: 'Undo', onClick: () => restoreFood(date, removed) } });
  };

  return (
    <div
      className="pb-6"
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse') return;
        swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) go(dx < 0 ? 1 : -1);
      }}
    >
      <PageHeader
        title="Food Log"
        right={
          <button
            onClick={() => openAdd(isToday ? mealForHour(new Date().getHours()) : lastMeal)}
            className="press mb-1 flex h-10 items-center gap-1.5 rounded-full bg-accent pr-4 pl-3 text-[15px] font-bold text-accent-ink"
          >
            <Plus size={18} strokeWidth={3} /> Add
          </button>
        }
      />

      <div className="flex items-center justify-between gap-2">
        <button onClick={() => go(-1)} aria-label="Previous day" className="press grid size-11 place-items-center rounded-full bg-card text-ink">
          <ChevronLeft size={22} />
        </button>
        <div className="text-center">
          <p className="text-[17px] font-bold">{isToday ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : formatLong(date)}</p>
          {!isToday && (
            <button onClick={() => setDate(today)} className="text-[13px] font-semibold text-accent">
              Back to today
            </button>
          )}
          {isToday && <p className="text-[13px] text-muted">{formatLong(date)}</p>}
        </div>
        <button
          onClick={() => go(1)}
          disabled={isToday}
          aria-label="Next day"
          className="press grid size-11 place-items-center rounded-full bg-card text-ink disabled:opacity-30"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      <Card className="mt-4 grid grid-cols-2 gap-4 p-4">
        <div>
          <p className="text-[13px] font-medium text-muted">Calories</p>
          <p className="mt-0.5">
            <span className="num text-[26px] font-extrabold">{totals.calories.toLocaleString()}</span>
            <span className="num text-[14px] text-muted"> / {calorieGoal.toLocaleString()}</span>
          </p>
          <Bar value={totals.calories / calorieGoal} className="mt-2" />
          <p className="num mt-1.5 text-[12px] text-muted">
            {totals.calories >= calorieGoal ? 'Goal hit' : `${(calorieGoal - totals.calories).toLocaleString()} to go`}
          </p>
        </div>
        <div>
          <p className="text-[13px] font-medium text-muted">Protein</p>
          <p className="mt-0.5">
            <span className="num text-[26px] font-extrabold">{Math.round(totals.protein)} g</span>
            <span className="num text-[14px] text-muted"> / {proteinGoal}</span>
          </p>
          <Bar value={totals.protein / proteinGoal} className="mt-2" color="#60A5FA" />
          <p className="num mt-1.5 text-[12px] text-muted">
            {totals.protein >= proteinGoal ? 'Goal hit' : `${Math.round(proteinGoal - totals.protein)} g to go`}
          </p>
        </div>
      </Card>

      <div className="mt-4 space-y-3">
        {visibleMeals.map((m) => {
          const entries = day?.food.filter((f) => f.meal === m.id) ?? [];
          const cal = entries.reduce((s, e) => s + e.calories, 0);
          const pro = entries.reduce((s, e) => s + e.protein, 0);
          const isSmoothie = m.id === 'smoothie';
          return (
            <Card key={m.id} className={`overflow-hidden ${isSmoothie ? 'ring-1 ring-orange/25' : ''}`}>
              <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2">
                <div>
                  <h3 className={`text-[17px] font-bold ${isSmoothie ? 'text-orange' : ''}`}>{m.label}</h3>
                  <p className="num text-[13px] text-muted">{entries.length ? `${cal} cal · ${Math.round(pro)} g` : 'Nothing yet'}</p>
                </div>
                <button
                  onClick={() => openAdd(m.id)}
                  aria-label={`Add to ${m.label}`}
                  className="press grid size-10 place-items-center rounded-full bg-white/[0.06] text-accent active:bg-white/10"
                >
                  <Plus size={20} strokeWidth={2.75} />
                </button>
              </div>
              {entries.length > 0 && (
                <ul className="border-t border-line">
                  {entries.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-2.5 pr-2 pl-4">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{e.name}</span>
                        <span className="num block text-[12px] text-muted">
                          {e.calories} cal · {e.protein} g
                        </span>
                      </span>
                      <button
                        onClick={() => onDelete(e.id)}
                        aria-label={`Remove ${e.name}`}
                        className="press grid size-9 place-items-center rounded-full text-faint active:bg-white/5 active:text-danger"
                      >
                        <X size={17} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
      <p className="mt-4 text-center text-[12px] text-faint">Swipe left or right to change days</p>

      <AddFoodSheet open={sheetMeal !== null} onClose={() => setSheetMeal(null)} date={date} initialMeal={sheetMeal ?? lastMeal} />
    </div>
  );
}
