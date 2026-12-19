import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, ChecklistId, DateKey, DayLog, Food, FoodEntry, Recipe, Settings } from '../lib/types';
import { loadData, resetData, saveData } from '../lib/storage';
import { emptyDay } from '../lib/logic';
import { uid } from '../lib/id';

interface Store {
  data: AppData;
  toggleCheck: (date: DateKey, id: ChecklistId) => boolean;
  changeEggs: (date: DateKey, delta: number) => void;
  addFood: (date: DateKey, entry: Omit<FoodEntry, 'id'>) => FoodEntry;
  removeFood: (date: DateKey, id: string) => FoodEntry | undefined;
  restoreFood: (date: DateKey, entry: FoodEntry) => void;
  addWeighIn: (date: DateKey, weight: number) => void;
  removeWeighIn: (id: string) => void;
  saveRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  saveFood: (food: Food) => void;
  deleteFood: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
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
        const full = { ...entry, id: uid() };
        updateDay(date, (day) => ({ ...day, food: [...day.food, full] }));
        return full;
      },
      removeFood: (date, id) => {
        const found = ref.current.days[date]?.food.find((e) => e.id === id);
        updateDay(date, (day) => ({ ...day, food: day.food.filter((e) => e.id !== id) }));
        return found;
      },
      restoreFood: (date, entry) =>
        updateDay(date, (day) => (day.food.some((e) => e.id === entry.id) ? day : { ...day, food: [...day.food, entry] })),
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
