/**
 * All persistence goes through this module. v1 uses localStorage.
 * To move to Supabase later, write another StorageAdapter with the same
 * shape and swap it in `adapter` below. Nothing else in the app touches storage.
 */
import type { AppData } from './types';
import { defaultSettings, SEED_FOODS, SEED_RECIPES } from './seed';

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
    settings: defaultSettings(),
    days: {},
    foods: SEED_FOODS.map((f) => ({ ...f })),
    recipes: SEED_RECIPES.map((r) => ({ ...r, ingredients: [...r.ingredients], steps: [...r.steps] })),
    weighIns: [],
  };
}

/** Fill in anything missing (older saves, hand-edited imports) with defaults. */
function normalize(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('Not a GainTrack backup');
  const r = raw as Partial<AppData>;
  if (r.version !== 1) throw new Error('Unknown backup version');
  const base = freshData();
  return {
    version: 1,
    settings: {
      ...base.settings,
      ...(r.settings ?? {}),
      checklist: { ...base.settings.checklist, ...(r.settings?.checklist ?? {}) },
    },
    days: r.days && typeof r.days === 'object' ? r.days : {},
    foods: Array.isArray(r.foods) ? r.foods : base.foods,
    recipes: Array.isArray(r.recipes) ? r.recipes : base.recipes,
    weighIns: Array.isArray(r.weighIns) ? r.weighIns : [],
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
