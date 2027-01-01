import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Activity, AppData, DateKey, DayLog, Food, FoodEntry, FridgeItem, MealId, PrepState, Recipe, Settings } from '../lib/types';
import { changedKeys, clearCache, freshData, mergeRemote, readCache, writeCache } from '../lib/storage';
import { deleteAccount, pullAll, pushKeys, savePhoto, supabase, type PhotoKind } from '../lib/cloud';
import { addEntry, emptyDay, removeEntry } from '../lib/logic';
import { dropPhoto } from '../lib/dishes';
import { clearLooks } from '../lib/looks';
import type { LiftId, Strength } from '../lib/strength';
import { uid } from '../lib/id';
import { useToast } from './toast';
import type { User } from './auth';

export type SyncStatus = 'saved' | 'saving' | 'waiting';

interface Store {
  data: AppData;
  user: User;
  sync: SyncStatus;
  toggleCheck: (date: DateKey, id: MealId) => boolean;
  /** Logs food and ticks the meal if it's a real one. Returns an undo. */
  addFood: (date: DateKey, entry: Omit<FoodEntry, 'id'>) => () => void;
  /** Removes a logged food. Returns an undo. */
  removeFood: (date: DateKey, id: string) => () => void;
  /** Logs training, which raises that day's calorie goal. Returns an undo. */
  addActivity: (date: DateKey, a: Omit<Activity, 'id'>) => () => void;
  removeActivity: (date: DateKey, id: string) => () => void;
  /** One result per exercise a day: a second one replaces the first. */
  logStrength: (date: DateKey, results: Strength) => void;
  /** Returns an undo. */
  removeStrength: (date: DateKey, id: LiftId) => () => void;
  toggleStar: (name: string) => void;
  addWeighIn: (date: DateKey, weight: number) => void;
  removeWeighIn: (id: string) => void;
  saveRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  saveFood: (food: Food) => void;
  deleteFood: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  updatePrep: (fn: (p: PrepState) => PrepState) => void;
  /** Eat one prepped portion: logs it, ticks the meal and takes one out of the fridge. Returns an undo. */
  eatPortion: (date: DateKey, item: FridgeItem) => () => void;
  /** Stores a photo and returns its path at once. The upload finishes in the background. */
  addPhoto: (kind: PhotoKind, dataUrl: string) => string;
  addMealPhoto: (date: DateKey, meal: MealId, path: string) => void;
  /** Takes a photo off a meal and everything logged with it. Returns an undo. */
  removeMealPhoto: (date: DateKey, meal: MealId, path: string) => () => void;
  /** False if something still hasn't reached the account and `force` wasn't set. */
  signOut: (force?: boolean) => Promise<boolean>;
  deleteAccount: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

interface ProviderProps {
  user: User;
  children: ReactNode;
  /** Shown until the account's data is here */
  loading: ReactNode;
  failed: (retry: () => void) => ReactNode;
  /** Shown when this account has no profile yet */
  onboarding: (finish: (s: Settings) => Promise<void>) => ReactNode;
}

/**
 * Holds everything a person logged. Changes show at once, are kept on the phone, and go to
 * their account in the background: `dirty` lists what hasn't arrived yet, so nothing is lost offline.
 */
export function StoreProvider({ user, children, loading, failed, onboarding }: ProviderProps) {
  const toast = useToast();
  const [cached] = useState(() => readCache(user.id));
  const [data, setData] = useState<AppData | null>(cached?.data ?? null);
  const [phase, setPhase] = useState<'loading' | 'failed' | 'onboarding' | 'ready'>(cached ? 'ready' : 'loading');
  const [sync, setSync] = useState<SyncStatus>(cached?.dirty.length ? 'waiting' : 'saved');
  // The newest data, for reading inside actions and background saves.
  const ref = useRef(data);
  const dirty = useRef(new Set(cached?.dirty ?? []));
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef(0);
  const pulled = useRef(0);
  const gone = useRef(false);

  const keep = useCallback(() => {
    if (ref.current && !gone.current) writeCache(user.id, { data: ref.current, dirty: [...dirty.current] });
  }, [user.id]);

  /** Sends what changed. One save at a time, so an older one can never land on top of a newer one. */
  const flush = useCallback((): Promise<boolean> => {
    const job = queue.current.then(async () => {
      try {
        while (dirty.current.size && ref.current && !gone.current) {
          setSync('saving');
          const keys = [...dirty.current];
          const sent = ref.current;
          await pushKeys(user.id, sent, keys);
          // Anything edited again while it was being sent stays on the list.
          const again = new Set(changedKeys(sent, ref.current));
          keys.forEach((k) => again.has(k) || dirty.current.delete(k));
          keep();
        }
        setSync('saved');
        return true;
      } catch (err) {
        console.error('FuelFrame: not saved to the account yet', err instanceof Error ? err.message : '');
        setSync('waiting');
        return false;
      }
    });
    queue.current = job;
    return job;
  }, [user.id, keep]);

  const pull = useCallback((): Promise<void> => {
    const job = queue.current.then(async () => {
      try {
        const remote = await pullAll(user.id);
        if (gone.current) return;
        pulled.current = Date.now();
        if (remote) {
          const next = ref.current ? mergeRemote(remote, ref.current, dirty.current) : remote;
          ref.current = next;
          setData(next);
          setPhase('ready');
          keep();
        } else if (!ref.current) setPhase('onboarding');
        // A profile that only exists on this phone hasn't been sent yet.
        else dirty.current.add('profile');
      } catch (err) {
        console.error('FuelFrame: could not load the account', err instanceof Error ? err.message : '');
        if (!ref.current) setPhase('failed');
      }
    });
    queue.current = job;
    return job;
  }, [user.id, keep]);

  useEffect(() => {
    void flush().then(pull).then(flush);
    const wake = () => {
      if (document.visibilityState !== 'visible') return void flush();
      void flush();
      // Coming back to the app: pick up what another device logged.
      if (Date.now() - pulled.current > 60_000) void pull();
    };
    const retry = window.setInterval(() => dirty.current.size && navigator.onLine && void flush(), 30_000);
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      window.clearInterval(retry);
      window.clearTimeout(timer.current);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [flush, pull]);

  const update = useCallback(
    (fn: (d: AppData) => AppData) => {
      const before = ref.current;
      if (!before) return;
      const next = fn(before);
      const keys = changedKeys(before, next);
      if (!keys.length) return;
      keys.forEach((k) => dirty.current.add(k));
      ref.current = next;
      setData(next);
      keep();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), 700);
    },
    [flush, keep],
  );

  const updateDay = useCallback(
    (date: DateKey, fn: (day: DayLog) => DayLog) =>
      update((d) => ({ ...d, days: { ...d.days, [date]: fn(d.days[date] ?? emptyDay()) } })),
    [update],
  );

  const actions = useMemo<Omit<Store, 'data' | 'user' | 'sync'>>(
    () => ({
      toggleCheck: (date, id) => {
        const next = !(ref.current?.days[date]?.checks[id] ?? false);
        updateDay(date, (day) => ({ ...day, checks: { ...day.checks, [id]: next } }));
        return next;
      },
      addFood: (date, entry) => {
        const id = uid();
        const ticked = ref.current?.days[date]?.checks[entry.meal] ?? false;
        updateDay(date, (day) => addEntry(day, { ...entry, id }));
        return () =>
          updateDay(date, (day) => {
            const next = removeEntry(day, id);
            return { ...next, checks: { ...next.checks, [entry.meal]: ticked } };
          });
      },
      removeFood: (date, id) => {
        const before = ref.current?.days[date];
        const entry = before?.food.find((e) => e.id === id);
        updateDay(date, (day) => removeEntry(day, id));
        return () => {
          if (entry) updateDay(date, (day) => ({ ...day, food: [...day.food, entry] }));
        };
      },
      addActivity: (date, a) => {
        const id = uid();
        updateDay(date, (day) => ({ ...day, activities: [...(day.activities ?? []), { ...a, id }] }));
        return () => updateDay(date, (day) => ({ ...day, activities: day.activities?.filter((x) => x.id !== id) }));
      },
      removeActivity: (date, id) => {
        const gone = ref.current?.days[date]?.activities?.find((x) => x.id === id);
        updateDay(date, (day) => ({ ...day, activities: day.activities?.filter((x) => x.id !== id) }));
        return () => {
          if (gone) updateDay(date, (day) => ({ ...day, activities: [...(day.activities ?? []), gone] }));
        };
      },
      logStrength: (date, results) => updateDay(date, (day) => ({ ...day, strength: { ...day.strength, ...results } })),
      removeStrength: (date, id) => {
        const value = ref.current?.days[date]?.strength?.[id];
        updateDay(date, (day) => {
          const { [id]: _gone, ...strength } = day.strength ?? {};
          return { ...day, strength };
        });
        return () => {
          if (value !== undefined) updateDay(date, (day) => ({ ...day, strength: { ...day.strength, [id]: value } }));
        };
      },
      toggleStar: (name) =>
        update((d) => {
          const { starred } = d.settings;
          return { ...d, settings: { ...d.settings, starred: starred.includes(name) ? starred.filter((x) => x !== name) : [...starred, name] } };
        }),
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
      updatePrep: (fn) => update((d) => ({ ...d, prep: fn(d.prep) })),
      eatPortion: (date, item) => {
        const { meal, name, calories, protein, carbs, fat, eggs, micros } = item;
        const id = uid();
        const ticked = ref.current?.days[date]?.checks[meal] ?? false;
        const stock = (sign: 1 | -1) => (d: AppData) => ({
          ...d,
          prep: { ...d.prep, fridge: d.prep.fridge.map((f) => (f.id === item.id ? { ...f, left: Math.max(0, f.left + sign) } : f)) },
        });
        update(stock(-1));
        updateDay(date, (day) => {
          const next = addEntry(day, { id, meal, name, calories, protein, carbs, fat, eggs, micros, portion: 'Meal prep' });
          return { ...next, checks: { ...next.checks, [meal]: true } };
        });
        return () => {
          update(stock(1));
          updateDay(date, (day) => {
            const next = removeEntry(day, id);
            return { ...next, checks: { ...next.checks, [meal]: ticked } };
          });
        };
      },
      addPhoto: (kind, dataUrl) => {
        const { path, done } = savePhoto(user.id, kind, dataUrl);
        done.catch(() => toast({ message: 'That photo couldn’t be saved. Check your internet and add it again.' }));
        return path;
      },
      addMealPhoto: (date, meal, path) => updateDay(date, (day) => ({ ...day, photos: { ...day.photos, [meal]: [...(day.photos?.[meal] ?? []), path] } })),
      removeMealPhoto: (date, meal, path) => {
        const before = ref.current?.days[date];
        updateDay(date, (day) => ({
          ...day,
          food: dropPhoto(day.food, path),
          photos: { ...day.photos, [meal]: (day.photos?.[meal] ?? []).filter((p) => p !== path) },
        }));
        const had = new Map(before?.food.filter((f) => f.photo === path).map((f) => [f.id, f.dish]));
        const extra = before?.photos?.[meal]?.includes(path);
        return () =>
          updateDay(date, (day) => ({
            ...day,
            food: day.food.map((f) => (had.has(f.id) ? { ...f, photo: path, dish: had.get(f.id) } : f)),
            photos: extra ? { ...day.photos, [meal]: [...(day.photos?.[meal] ?? []), path] } : day.photos,
          }));
      },
      signOut: async (force) => {
        if (!(await flush()) && !force) return false;
        gone.current = true;
        clearCache(user.id);
        await supabase.auth.signOut({ scope: 'local' });
        return true;
      },
      deleteAccount: async () => {
        await deleteAccount(user.id);
        gone.current = true;
        clearCache(user.id);
        await clearLooks(user.id).catch(() => {});
        await supabase.auth.signOut({ scope: 'local' });
      },
    }),
    [update, updateDay, flush, toast, user.id],
  );

  const finish = async (settings: Settings) => {
    const next = freshData(settings);
    await pushKeys(user.id, next, ['profile']);
    ref.current = next;
    setData(next);
    keep();
    setPhase('ready');
  };

  const store = useMemo(() => (data ? { ...actions, data, user, sync } : null), [actions, data, user, sync]);

  if (phase === 'onboarding') return onboarding(finish);
  if (phase === 'failed') return failed(() => { setPhase('loading'); void pull(); });
  if (phase === 'loading' || !store) return loading;
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
