import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Activity, AppData, ChecklistId, DateKey, DayLog, Food, FoodEntry, FridgeItem, PrepState, Recipe, Settings } from '../lib/types';
import { loadData, resetData, saveData } from '../lib/storage';
import { addEntry, emptyDay, removeEntry } from '../lib/logic';
import { fillMicros, type FoodDb } from '../lib/foods';
import { uid } from '../lib/id';

interface Store {
  data: AppData;
  toggleCheck: (date: DateKey, id: ChecklistId) => boolean;
  changeEggs: (date: DateKey, delta: number) => void;
  /** Logs food, moves the egg counter and ticks the meal if it's a real one. Returns an undo. */
  addFood: (date: DateKey, entry: Omit<FoodEntry, 'id'>) => () => void;
  /** Removes a logged food. Returns an undo. */
  removeFood: (date: DateKey, id: string) => () => void;
  /** Logs training, which raises that day's calorie goal. Returns an undo. */
  addActivity: (date: DateKey, a: Omit<Activity, 'id'>) => () => void;
  removeActivity: (date: DateKey, id: string) => () => void;
  toggleStar: (name: string) => void;
  fillVitamins: (db: FoodDb) => void;
  addWeighIn: (date: DateKey, weight: number) => void;
  removeWeighIn: (id: string) => void;
  saveRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  saveFood: (food: Food) => void;
  deleteFood: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setChallenge: (date: DateKey, id: string | undefined) => void;
  swapChallenge: (date: DateKey) => void;
  updatePrep: (fn: (p: PrepState) => PrepState) => void;
  /** Eat one prepped portion: logs it, ticks the meal and takes one out of the fridge. Returns an undo. */
  eatPortion: (date: DateKey, item: FridgeItem) => () => void;
  markBadges: (ids: string[]) => void;
  replaceAll: (data: AppData) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadData);
  // Mirror for synchronous reads inside actions (e.g. return the new toggle state).
  const ref = useRef(data);
  ref.current = data;

  useEffect(() => {
    saveData(data);
  }, [data]);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((d) => {
      const next = fn(d);
      ref.current = next;
      return next;
    });
  }, []);

  const updateDay = useCallback(
    (date: DateKey, fn: (day: DayLog) => DayLog) =>
      update((d) => ({ ...d, days: { ...d.days, [date]: fn(d.days[date] ?? emptyDay()) } })),
    [update],
  );

  const store = useMemo<Store>(
    () => ({
      data,
      toggleCheck: (date, id) => {
        const next = !(ref.current.days[date]?.checks[id] ?? false);
        updateDay(date, (day) => ({ ...day, checks: { ...day.checks, [id]: next } }));
        return next;
      },
      changeEggs: (date, delta) =>
        updateDay(date, (day) => ({ ...day, eggs: Math.max(0, Math.min(30, day.eggs + delta)) })),
      addFood: (date, entry) => {
        const id = uid();
        const ticked = ref.current.days[date]?.checks[entry.meal] ?? false;
        updateDay(date, (day) => addEntry(day, { ...entry, id }));
        return () =>
          updateDay(date, (day) => {
            const next = removeEntry(day, id);
            return { ...next, checks: { ...next.checks, [entry.meal]: ticked } };
          });
      },
      removeFood: (date, id) => {
        const before = ref.current.days[date];
        const entry = before?.food.find((e) => e.id === id);
        updateDay(date, (day) => removeEntry(day, id));
        return () => {
          if (entry) updateDay(date, (day) => ({ ...day, food: [...day.food, entry], eggs: Math.min(30, day.eggs + (entry.eggs ?? 0)) }));
        };
      },
      addActivity: (date, a) => {
        const id = uid();
        updateDay(date, (day) => ({ ...day, activities: [...(day.activities ?? []), { ...a, id }] }));
        return () => updateDay(date, (day) => ({ ...day, activities: day.activities?.filter((x) => x.id !== id) }));
      },
      removeActivity: (date, id) => {
        const gone = ref.current.days[date]?.activities?.find((x) => x.id === id);
        updateDay(date, (day) => ({ ...day, activities: day.activities?.filter((x) => x.id !== id) }));
        return () => {
          if (gone) updateDay(date, (day) => ({ ...day, activities: [...(day.activities ?? []), gone] }));
        };
      },
      toggleStar: (name) =>
        update((d) => {
          const { starred } = d.settings;
          return { ...d, settings: { ...d.settings, starred: starred.includes(name) ? starred.filter((x) => x !== name) : [...starred, name] } };
        }),
      fillVitamins: (db) => update((d) => ({ ...d, days: fillMicros(d.days, db), microsFilled: true })),
      addWeighIn: (date, weight) =>
        update((d) => ({
          ...d,
          // One weigh-in per date: a second entry on the same day replaces the first.
          weighIns: [...d.weighIns.filter((w) => w.date !== date), { id: uid(), date, weight }],
        })),
      removeWeighIn: (id) => update((d) => ({ ...d, weighIns: d.weighIns.filter((w) => w.id !== id) })),
      saveRecipe: (recipe) =>
        update((d) => {
          const exists = d.recipes.some((r) => r.id === recipe.id);
          return {
            ...d,
            recipes: exists ? d.recipes.map((r) => (r.id === recipe.id ? recipe : r)) : [...d.recipes, recipe],
          };
        }),
      deleteRecipe: (id) => update((d) => ({ ...d, recipes: d.recipes.filter((r) => r.id !== id) })),
      saveFood: (food) =>
        update((d) => {
          const exists = d.foods.some((f) => f.id === food.id);
          return { ...d, foods: exists ? d.foods.map((f) => (f.id === food.id ? food : f)) : [...d.foods, food] };
        }),
      deleteFood: (id) => update((d) => ({ ...d, foods: d.foods.filter((f) => f.id !== id) })),
      updateSettings: (patch) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      setChallenge: (date, id) => updateDay(date, (day) => ({ ...day, challenge: id })),
      swapChallenge: (date) => updateDay(date, (day) => ({ ...day, challenge: undefined, swaps: (day.swaps ?? 0) + 1 })),
      updatePrep: (fn) => update((d) => ({ ...d, prep: fn(d.prep) })),
      eatPortion: (date, item) => {
        const { meal, name, calories, protein, carbs, fat, eggs, micros } = item;
        const id = uid();
        const ticked = ref.current.days[date]?.checks[meal] ?? false;
        const stock = (sign: 1 | -1) => (d: AppData) => ({
          ...d,
          prep: { ...d.prep, fridge: d.prep.fridge.map((f) => (f.id === item.id ? { ...f, left: Math.max(0, f.left + sign) } : f)) },
        });
        update(stock(-1));
        updateDay(date, (day) => {
          const next = addEntry(day, { id, meal, name, calories, protein, carbs, fat, eggs, micros, portion: 'Meal prep' });
          return meal === 'breakfast' || meal === 'lunch' || meal === 'smoothie' ? { ...next, checks: { ...next.checks, [meal]: true } } : next;
        });
        return () => {
          update(stock(1));
          updateDay(date, (day) => {
            const next = removeEntry(day, id);
            return { ...next, checks: { ...next.checks, [meal]: ticked } };
          });
        };
      },
      markBadges: (ids) => update((d) => ({ ...d, badges: [...new Set([...d.badges, ...ids])] })),
      replaceAll: (next) => update(() => next),
      reset: () => update(() => resetData()),
    }),
    [data, update, updateDay],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
