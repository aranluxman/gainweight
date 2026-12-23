/**
 * All persistence goes through this module. v1 uses localStorage.
 * To move to Supabase later, write another StorageAdapter with the same
 * shape and swap it in `adapter` below. Nothing else in the app touches storage.
 */
import type { AppData, DayLog, FridgeItem, Nutrition } from './types';
import { defaultSettings, SEED_RECIPES, V1_FOODS, V1_RECIPE_IDS } from './seed';
import { emptyPrep, PREP_MENUS } from './prep';

/** Bump when new built-in recipes ship, so existing saves pick them up once. */
const SEED = 3;

const KEY = 'gaintrack:v1';

export interface StorageAdapter {
  read(): string | null;
  write(value: string): void;
  clear(): void;
}

const localAdapter: StorageAdapter = {
  read: () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  write: (value) => {
    try {
      localStorage.setItem(KEY, value);
    } catch (err) {
      console.error('GainTrack: could not save', err);
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

let adapter: StorageAdapter = localAdapter;

/** Swap the storage backend (e.g. Supabase) without touching the rest of the app. */
export function setStorageAdapter(next: StorageAdapter) {
  adapter = next;
}

export function freshData(): AppData {
  return {
    version: 1,
    seed: SEED,
    settings: defaultSettings(),
    days: {},
    foods: [],
    recipes: SEED_RECIPES.map((r) => ({ ...r, ingredients: [...r.ingredients], steps: [...r.steps] })),
    weighIns: [],
    prep: emptyPrep(),
    badges: [],
    microsFilled: true,
  };
}

/** Fill in anything missing (older saves, hand-edited imports) with defaults. */
function normalize(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('Not a GainTrack backup');
  const r = raw as Partial<AppData>;
  if (r.version !== 1) throw new Error('Unknown backup version');
  const base = freshData();
  const upgraded = upgradeSeeds(r, base);
  return {
    version: 1,
    seed: SEED,
    settings: {
      ...base.settings,
      ...(r.settings ?? {}),
      checklist: { ...base.settings.checklist, ...(r.settings?.checklist ?? {}) },
    },
    days: upgraded.days,
    foods: upgraded.foods,
    recipes: upgraded.recipes,
    weighIns: Array.isArray(r.weighIns) ? r.weighIns : [],
    prep: { ...base.prep, ...(r.prep ?? {}), fridge: upgraded.fridge },
    badges: Array.isArray(r.badges) ? r.badges : [],
    microsFilled: r.microsFilled === true,
  };
}

/**
 * v1 -> v2: add the new built-in recipes and fill in carbs, fat and the meat/egg flag on the old ones.
 * v2 -> v3: fill in vitamins on built-in recipes, and on recipes and prep boxes you already logged.
 * Your own edits, your own recipes and anything you deleted stay exactly as you left them.
 */
function upgradeSeeds(r: Partial<AppData>, base: AppData): Pick<AppData, 'foods' | 'recipes' | 'days'> & { fridge: FridgeItem[] } {
  const recipes = Array.isArray(r.recipes) ? r.recipes : base.recipes;
  const foods = Array.isArray(r.foods) ? r.foods : base.foods;
  const days: Record<string, DayLog> = r.days && typeof r.days === 'object' ? r.days : {};
  const fridge = r.prep?.fridge ?? [];
  const from = r.seed ?? 1;
  if (from >= SEED) return { foods, recipes, days, fridge };
  const known = new Map<string, Nutrition>([...PREP_MENUS.flatMap((m) => m.items), ...base.recipes].map((x) => [x.name, x]));
  // Same name and same calories: it's ours, unchanged, so our vitamin numbers fit.
  const vitamins = <T extends Nutrition & { name: string }>(x: T): T => {
    const k = known.get(x.name);
    return !x.micros && k?.micros && k.calories === x.calories ? { ...x, micros: k.micros } : x;
  };
  const builtIn = new Map(base.recipes.map((x) => [x.id, x]));
  const have = new Set(recipes.map((x) => x.id));
  const filled = recipes.map((x) => {
    const b = builtIn.get(x.id);
    // Only trust our macros if you haven't changed the recipe's calories.
    if (!b || b.calories !== x.calories) return x;
    return { ...x, carbs: x.carbs ?? b.carbs, fat: x.fat ?? b.fat, diet: x.diet ?? b.diet, tags: x.tags ?? b.tags, eggs: x.eggs ?? b.eggs, micros: x.micros ?? b.micros };
  });
  return {
    // Only v1 saves get the new recipes: on a v2 save, a missing one was deleted on purpose.
    recipes: from >= 2 ? filled : [...filled, ...base.recipes.filter((b) => !have.has(b.id) && !V1_RECIPE_IDS.has(b.id))],
    days: Object.fromEntries(Object.entries(days).map(([k, d]) => [k, { ...d, food: (d.food ?? []).map(vitamins) }])),
    fridge: fridge.map(vitamins),
    foods: from >= 2 ? foods : foods.filter((f) => {
      const old = V1_FOODS[f.id];
      return !(old && old[0] === f.calories && old[1] === f.protein);
    }),
  };
}

export function loadData(): AppData {
  const text = adapter.read();
  if (!text) return freshData();
  try {
    return normalize(JSON.parse(text));
  } catch (err) {
    console.error('GainTrack: saved data unreadable, starting fresh', err);
    return freshData();
  }
}

export function saveData(data: AppData) {
  adapter.write(JSON.stringify(data));
}

export function exportJSON(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

/** Throws a readable Error if the text isn't a valid backup. */
export function importJSON(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t valid JSON');
  }
  return normalize(parsed);
}

export function resetData(): AppData {
  adapter.clear();
  return freshData();
}

/** The code that unlocks the AI. Kept apart from your log, so it never ends up in a backup file. */
const CODE_KEY = 'gaintrack:code';
export const appCode = {
  get: () => {
    try {
      return localStorage.getItem(CODE_KEY) ?? '';
    } catch {
      return '';
    }
  },
  set: (code: string) => {
    try {
      if (code) localStorage.setItem(CODE_KEY, code);
      else localStorage.removeItem(CODE_KEY);
    } catch {
      /* private mode: it just asks again next time */
    }
  },
};
