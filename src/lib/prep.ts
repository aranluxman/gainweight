import menus from '../data/prep.json';
import type { DateKey, Diet, FridgeItem, MealId, Nutrition, PrepState } from './types';
import { addDays, daysBetween, fromKey } from './dates';

export interface PrepItem extends Required<Nutrition> {
  /** What's in it, when the name doesn't say. */
  what?: string;
  id: string;
  name: string;
  meal: MealId;
  count: number;
  for: 'main' | 'veg' | 'any';
  keepDays: number;
  diet: Diet;
  eggs?: number;
}
export interface PrepStep {
  id: string;
  title: string;
  body: string;
  /** minutes */
  timer?: number;
}
export interface PrepMenu {
  id: string;
  name: string;
  blurb: string;
  minutes: number;
  color: string;
  items: PrepItem[];
  shopping: [item: string, aisle: string][];
  steps: PrepStep[];
}

export const PREP_MENUS = menus as unknown as PrepMenu[];
/** What's inside a prepped portion, by name: "Whole milk, banana, oats, peanut butter". */
export const WHATS_IN: Record<string, string | undefined> = Object.fromEntries(PREP_MENUS.flatMap((m) => m.items.map((i) => [i.name, i.what])));
export const AISLES = ['Fridge', 'Fruit and veg', 'Pantry', 'Freezer'];

export const emptyPrep = (): PrepState => ({ bought: [], steps: [], timers: {}, done: [], fridge: [] });

/** The Sunday this session belongs to: today if it's Sunday, otherwise the coming one. */
export function prepSunday(today: DateKey): DateKey {
  const day = fromKey(today).getDay();
  return day === 0 ? today : addDays(today, 7 - day);
}

/** A new menu every week, unless you picked one yourself. */
export function menuFor(prep: PrepState, sunday: DateKey): PrepMenu {
  const picked = prep.week === sunday && PREP_MENUS.find((m) => m.id === prep.menuId);
  if (picked) return picked;
  const week = Math.floor(daysBetween('2026-01-04', sunday) / 7);
  return PREP_MENUS[((week % PREP_MENUS.length) + PREP_MENUS.length) % PREP_MENUS.length];
}

/** Progress ticks only count for the session they were made in. */
export function sessionOf(prep: PrepState, sunday: DateKey): PrepState {
  return prep.week === sunday ? prep : { ...prep, week: sunday, menuId: undefined, bought: [], steps: [], timers: {} };
}

/** Turn a finished menu into portions in the fridge, dropping whatever ran out or expired. */
export function stockFridge(prep: PrepState, menu: PrepMenu, today: DateKey): PrepState {
  const fresh: FridgeItem[] = menu.items.map(({ id, name, meal, diet, count, keepDays, eggs, calories, protein, carbs, fat, micros }) => ({
    id: `${today}-${id}`, name, meal, diet, left: count, made: today, useBy: addDays(today, keepDays), eggs, calories, protein, carbs, fat, micros,
  }));
  return {
    ...prep,
    timers: {},
    done: prep.done.includes(today) ? prep.done : [...prep.done, today],
    fridge: [...inFridge(prep, today).filter((f) => f.made !== today), ...fresh],
  };
}

export const inFridge = (prep: PrepState, today: DateKey) => prep.fridge.filter((f) => f.left > 0 && f.useBy >= today);
