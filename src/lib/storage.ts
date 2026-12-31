/** Shapes what's saved: a copy on the phone so the app opens instantly and works offline, and rows for Supabase. */
import type { AppData, DateKey, DayLog, Food, FridgeItem, MealId, PrepState, Recipe, Settings, WeighIn } from './types';
import { defaultSettings, mealOf, SEED_RECIPES } from './seed';
import { cleanBackgrounds } from './background';
import { emptyPrep } from './prep';
import { emptyDay } from './logic';

export function freshData(settings: Settings): AppData {
  return { settings, days: {}, foods: [], recipes: SEED_RECIPES, weighIns: [], prep: emptyPrep() };
}

/* ---------- Copy on the phone ---------- */

export interface Cached {
  data: AppData;
  /** Changes that haven't reached the account yet. */
  dirty: string[];
}
// Still the app's first name: changing it would lose whatever a phone hasn't sent yet.
const key = (userId: string) => `gaintrack:account:${userId}`;

export function readCache(userId: string): Cached | null {
  try {
    const c = JSON.parse(localStorage.getItem(key(userId)) ?? 'null') as Cached | null;
    if (!c?.data?.settings) return null;
    const days = Object.fromEntries(Object.entries(c.data.days ?? {}).map(([k, d]) => [k, fromDay(d)]));
    return { data: { settings: fillSettings(c.data.settings), days, weighIns: c.data.weighIns ?? [], ...fromLibrary(c.data as unknown as Library) }, dirty: Array.isArray(c.dirty) ? c.dirty : [] };
  } catch {
    return null;
  }
}

export function writeCache(userId: string, { data, dirty }: Cached) {
  try {
    const { settings, days, weighIns } = data;
    localStorage.setItem(key(userId), JSON.stringify({ data: { settings, days, weighIns, ...toLibrary(data) }, dirty }));
    // index.html reads this before the app loads, so there's no white flash at night.
    localStorage.setItem('gaintrack:theme', settings.theme);
  } catch (err) {
    console.error('FuelFrame: could not save on this phone', err);
  }
}

export function clearCache(userId: string) {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* ignore */
  }
}

/* ---------- What changed ---------- */

/** Names what differs between two versions of the data: 'profile', 'library', 'day:2026-12-24', 'weigh:2026-12-24'. */
export function changedKeys(a: AppData, b: AppData): string[] {
  const out: string[] = [];
  if (a.settings !== b.settings) out.push('profile');
  if (a.foods !== b.foods || a.recipes !== b.recipes || a.prep !== b.prep) out.push('library');
  if (a.days !== b.days) for (const k of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) if (a.days[k] !== b.days[k]) out.push(`day:${k}`);
  if (a.weighIns !== b.weighIns) {
    const at = (l: WeighIn[], d: DateKey) => l.find((w) => w.date === d)?.weight;
    for (const d of new Set([...a.weighIns, ...b.weighIns].map((w) => w.date))) if (at(a.weighIns, d) !== at(b.weighIns, d)) out.push(`weigh:${d}`);
  }
  return out;
}

/** The account's version, except for things changed here that haven't been sent yet. */
export function mergeRemote(remote: AppData, local: AppData, dirty: Iterable<string>): AppData {
  const out: AppData = { ...remote, days: { ...remote.days }, weighIns: [...remote.weighIns] };
  for (const k of dirty) {
    const [kind, date] = k.split(':');
    if (kind === 'profile') out.settings = local.settings;
    else if (kind === 'library') Object.assign(out, { foods: local.foods, recipes: local.recipes, prep: local.prep });
    else if (kind === 'day') {
      if (local.days[date]) out.days[date] = local.days[date];
    } else if (kind === 'weigh') {
      const mine = local.weighIns.find((w) => w.date === date);
      out.weighIns = [...out.weighIns.filter((w) => w.date !== date), ...(mine ? [mine] : [])];
    }
  }
  return out;
}

/* ---------- Recipes: only what differs from the built-in ones is saved ---------- */

export interface Library {
  foods: Food[];
  /** Your own recipes, and built-in ones you edited */
  recipes: Recipe[];
  /** Built-in recipes you deleted */
  removed: string[];
  prep: PrepState;
}

const BUILT_IN = new Map(SEED_RECIPES.map((r) => [r.id, r]));
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function toLibrary({ foods, recipes, prep }: Pick<AppData, 'foods' | 'recipes' | 'prep'>): Library {
  const have = new Set(recipes.map((r) => r.id));
  return { foods, prep, recipes: recipes.filter((r) => !same(BUILT_IN.get(r.id), r)), removed: SEED_RECIPES.filter((r) => !have.has(r.id)).map((r) => r.id) };
}

export function mergeRecipes(lib: Partial<Library> | null | undefined): Recipe[] {
  const mine = new Map((Array.isArray(lib?.recipes) ? lib.recipes : []).map((r) => [r.id, r]));
  const gone = new Set(lib?.removed ?? []);
  return [...SEED_RECIPES.filter((r) => !gone.has(r.id)).map((r) => mine.get(r.id) ?? r), ...[...mine.values()].filter((r) => !BUILT_IN.has(r.id))];
}

export const fromLibrary = (lib: Partial<Library> | null | undefined): Pick<AppData, 'foods' | 'recipes' | 'prep'> => ({
  foods: Array.isArray(lib?.foods) ? lib.foods : [],
  recipes: mergeRecipes(lib),
  prep: { ...emptyPrep(), ...(lib?.prep ?? {}), fridge: (lib?.prep?.fridge ?? []).map((f): FridgeItem => ({ ...f, meal: mealOf(f.meal) })) },
});

/** Days logged before there were four meals keep everything: food, photos and ticks move to the snack. */
export function fromDay(raw: Partial<DayLog> | null): DayLog {
  const day: DayLog = { ...emptyDay(), ...(raw ?? {}) };
  const out: DayLog = { ...day, checks: {}, food: day.food.map((f) => ({ ...f, meal: mealOf(f.meal) })) };
  for (const [id, on] of Object.entries(day.checks)) {
    // Sleep and training were boxes too. They're gone, and they were never meals.
    if (id === 'sleep' || id === 'workout') continue;
    out.checks[mealOf(id)] = on || out.checks[mealOf(id)] || false;
  }
  if (day.photos) {
    const photos: Partial<Record<MealId, string[]>> = {};
    for (const [id, list] of Object.entries(day.photos)) photos[mealOf(id)] = [...(photos[mealOf(id)] ?? []), ...(list ?? [])];
    out.photos = photos;
  }
  return out;
}

/* ---------- Settings <-> the profiles table ---------- */

/** Fills in settings added in later versions of the app. */
export function fillSettings(s: Partial<Settings>): Settings {
  const { checklist: _old, ...rest } = s as Partial<Settings> & { checklist?: unknown };
  return { ...defaultSettings(), ...rest, ...(rest.background ? { background: cleanBackgrounds(rest.background) } : {}) };
}

export interface ProfileRow {
  name: string;
  gender: string;
  age: number;
  age_on: string;
  height_cm: number;
  start_weight_lb: number;
  goal_weight_lb: number;
  goal: string;
  diet: string;
  diet_days: number[];
  heard_from: string;
  avatar_path: string | null;
  settings: Partial<Settings>;
}

export function toRow(s: Settings): ProfileRow {
  const { name, gender, age, ageOn, heightCm, startWeight, goalWeight, goal, diet, vegDays, heardFrom, avatar, ...settings } = s;
  return {
    name, gender, age, age_on: ageOn, height_cm: heightCm, start_weight_lb: startWeight, goal_weight_lb: goalWeight, goal, diet, diet_days: vegDays, heard_from: heardFrom,
    avatar_path: avatar ?? null, settings,
  };
}

export function fromRow(r: ProfileRow): Settings {
  return fillSettings({
    ...r.settings, name: r.name, gender: r.gender as Settings['gender'], age: r.age, ageOn: r.age_on, heightCm: Number(r.height_cm), startWeight: Number(r.start_weight_lb),
    goalWeight: Number(r.goal_weight_lb), goal: r.goal as Settings['goal'], diet: r.diet as Settings['diet'], vegDays: r.diet_days ?? [], heardFrom: r.heard_from, avatar: r.avatar_path ?? undefined,
  });
}

/** Everything the account holds, as one file to keep. */
export const exportJSON = (data: AppData) => JSON.stringify({ app: 'FuelFrame AI', settings: data.settings, days: data.days, weighIns: data.weighIns, ...toLibrary(data) }, null, 2);
