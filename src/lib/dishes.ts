/** Puts the parts of a dish back together, so nachos show up once instead of as chips, cheese, guacamole and salsa. */
import type { DateKey, DayLog, FoodEntry } from './types';
import { MEALS } from './seed';

interface Part {
  name: string;
  dish?: string;
  photo?: string;
}
export interface Group<T> {
  key: string;
  name: string;
  parts: T[];
}

/**
 * Same dish, same group. Foods scanned before dishes had names are held together by their shared photo,
 * and the same food logged twice counts as one. Totals never change: this only decides what shows as one row.
 */
export function groupParts<T extends Part>(list: T[]): Group<T>[] {
  const out = new Map<string, Group<T>>();
  for (const f of list) {
    const key = !f.dish && f.photo ? `photo:${f.photo}` : `name:${(f.dish ?? f.name).trim().toLowerCase()}`;
    const g = out.get(key);
    if (g) g.parts.push(f);
    else out.set(key, { key, name: f.dish ?? f.name, parts: [f] });
  }
  return [...out.values()].map((g) => (g.key.startsWith('photo:') && !same(g.parts) ? { ...g, name: `${g.name} and more` } : g));
}

/** One food, logged once or several times, rather than a dish with different parts. */
export const same = (parts: Part[]) => parts.every((p) => p.name.toLowerCase() === parts[0].name.toLowerCase());

export interface Dish extends Group<FoodEntry> {
  meal: FoodEntry['meal'];
  /** Only on the first dish that uses it, so one photo never shows up twice in a list. */
  photo?: string;
  /** How often one and the same food was logged */
  times: number;
}

/** The rows for one meal. */
export function dishesOf(food: FoodEntry[]): Dish[] {
  const shown = new Set<string>();
  return groupParts(food).map((g) => {
    const photo = g.parts.find((p) => p.photo && !shown.has(p.photo))?.photo;
    if (photo) shown.add(photo);
    return { ...g, meal: g.parts[0].meal, photo, times: same(g.parts) ? g.parts.length : 1 };
  });
}

/** Takes a photo off its foods. Older ones were only held together by it, so they get a dish name instead. */
export function dropPhoto(food: FoodEntry[], photo: string): FoodEntry[] {
  const old = groupParts(food).find((g) => g.key === `photo:${photo}` && g.parts.length > 1);
  return food.map((f) => (f.photo === photo ? { ...f, photo: undefined, ...(old && !f.dish ? { dish: old.name } : {}) } : f));
}

/** The last different things you ate, newest first. A dish comes back whole. */
export function recentDishes(days: Record<DateKey, DayLog>, limit = 8): Dish[] {
  const seen = new Map<string, Dish>();
  for (const date of Object.keys(days).sort().reverse()) {
    const food = days[date].food.filter((f) => f.portion !== 'Meal prep');
    for (const d of MEALS.flatMap((m) => dishesOf(food.filter((f) => f.meal === m.id))).reverse()) {
      const name = d.name.toLowerCase();
      if (!seen.has(name)) seen.set(name, { ...d, parts: d.times > 1 ? d.parts.slice(-1) : d.parts, times: 1 });
      if (seen.size >= limit) return [...seen.values()];
    }
  }
  return [...seen.values()];
}
