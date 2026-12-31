/** The built-in food database: loaded once, on demand, and cached for offline use by the service worker. */
import { useEffect, useState } from 'react';
import foodsUrl from '../data/foods.json?url';
import type { Diet, Nutrition } from './types';
import { scaleMicros } from './nutrients';
import { looksVegan } from './diet';

type Row = [name: string, group: number, diet: Diet, kcal: number, protein: number, carbs: number, fat: number, portions: [string, number][], score: number, micros?: number[] | 0, kitchens?: string];

export interface DbFood {
  name: string;
  group: number;
  diet: Diet;
  /** Per 100 g: calories, protein, carbs, fat */
  per100: [number, number, number, number];
  portions: [label: string, grams: number][];
  score: number;
  /** Vitamins and minerals per 100 g, in the order of MICROS */
  micros?: number[];
  /** Countries it's home cooking in, as in src/lib/background.ts */
  kitchens?: string[];
  /** Lower-cased words for searching */
  key: string;
}

export interface FoodDb {
  groups: string[];
  foods: DbFood[];
}

const MIXED = new Set(['Dairy & eggs', 'Meals', 'Fast food', 'Snacks & sweets']);

export function parseDb(raw: { groups: string[]; foods: Row[] }): FoodDb {
  return {
    groups: raw.groups,
    foods: raw.foods.map(([name, group, diet, k, p, c, f, portions, score, micros, kitchens]) => ({
      name,
      group,
      // Mixed dishes, fast food and sweets often hide milk or egg, so only plain foods count as vegan.
      diet: diet === 0 && !MIXED.has(raw.groups[group]) && looksVegan(name) ? -1 : diet,
      per100: [k, p, c, f],
      portions,
      score,
      micros: micros || undefined,
      ...(kitchens ? { kitchens: kitchens.split(' ') } : {}),
      key: ` ${normal(name)}`,
    })),
  };
}

let cached: Promise<FoodDb> | null = null;
export function loadFoodDb(): Promise<FoodDb> {
  cached ??= fetch(foodsUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Food list: ${r.status}`);
      return r.json();
    })
    .then(parseDb)
    .catch((err) => {
      cached = null; // allow a retry
      throw err;
    });
  return cached;
}

export function useFoodDb(active: boolean) {
  const [db, setDb] = useState<FoodDb | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active || db) return;
    let live = true;
    setFailed(false);
    loadFoodDb().then(
      (d) => live && setDb(d),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [active, db]);
  return { db, failed };
}

export const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();

/** What people type -> what the database calls it. */
const ALIASES: Record<string, string> = {
  pb: 'peanut butter',
  pbj: 'peanut butter jam',
  'pb j': 'peanut butter jam',
  yoghurt: 'yogurt',
  curd: 'yogurt',
  chana: 'chickpeas',
  garbanzo: 'chickpeas',
  daal: 'dal',
  dhal: 'dal',
  parippu: 'dal',
  chapati: 'roti',
  chapatti: 'roti',
  dosai: 'dosa',
  prawn: 'shrimp',
  prawns: 'shrimp',
  fries: 'french fries',
  chips: 'chips',
  coke: 'soft drink cola',
  pop: 'soft drink',
  soda: 'soft drink',
  mcds: 'mcdonald',
  mcd: 'mcdonald',
  kd: 'mac and cheese',
  'kraft dinner': 'mac and cheese',
  spag: 'spaghetti',
  brocolli: 'broccoli',
  brocoli: 'broccoli',
  omelet: 'omelette',
  oatmeal: 'oat',
  whey: 'whey protein',
  gatorade: 'gatorade',
  idiappam: 'idiyappam',
  idiyappa: 'idiyappam',
  stringhopper: 'string hoppers',
  stringhoppers: 'string hoppers',
  sothi: 'sodhi',
  sambal: 'sambol',
  kothu: 'kottu',
  koththu: 'kottu',
  putu: 'puttu',
  vade: 'vadai',
  vada: 'vadai',
  biriyani: 'biryani',
  dimsum: 'dumpling',
  baozi: 'bao',
  perogies: 'pierogi',
  perogy: 'pierogi',
  perogi: 'pierogi',
  boba: 'bubble tea',
  shawerma: 'shawarma',
};

/** The one you almost always mean when you type a single word. */
const USUAL: Record<string, string> = { rice: 'White rice, cooked', milk: 'Whole milk', chicken: 'Chicken breast, cooked', egg: 'Boiled egg', eggs: 'Boiled egg', bread: 'Whole wheat bread', toast: 'Whole wheat toast', yogurt: 'Greek yogurt, plain' };

/** Dishes from your own kitchen at the top of the list, before you search. */
const HOME_FIRST = 4;

/** Ranked search. Every word must match the start of a word in the name. */
export function searchFoods(db: FoodDb, query: string, opts: { maxDiet?: Diet; group?: number | null; limit?: number; kitchens?: Set<string> } = {}): DbFood[] {
  const { maxDiet = 2, group = null, limit = 60, kitchens } = opts;
  let q = normal(query);
  q = ALIASES[q] ?? q.split(' ').map((w) => ALIASES[w] ?? w).join(' ');
  const words = q.split(' ').filter((w) => w && w !== 'and');
  // "eggs" should find "egg": drop a plural s, but keep short words and "ss".
  const stems = words.map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  const home = (f: DbFood) => !!kitchens && !!f.kitchens?.some((k) => kitchens.has(k));
  let fromHome = 0;
  const hits: { f: DbFood; rank: number }[] = [];
  for (const f of db.foods) {
    if (f.diet > maxDiet) continue;
    if (group !== null && f.group !== group) continue;
    if (!words.length) {
      // Browsing everything: a few dishes from your own kitchen, then the staples.
      if (group === null && kitchens?.has(f.kitchens?.[0] ?? '') && fromHome < HOME_FIRST) {
        fromHome++;
        hits.push({ f, rank: 1000 });
      } else if (f.score >= 3 || group !== null) hits.push({ f, rank: f.score * 100 + (home(f) ? 250 : 0) });
      continue;
    }
    if (!stems.every((s) => f.key.includes(` ${s}`))) continue;
    // Hand-picked staples first, then everyday foods, then fast food and the rest.
    let rank = f.score >= 3 ? 150 : f.score * 30;
    if (f.key.startsWith(` ${stems[0]}`)) rank += 45;
    if (f.key.startsWith(` ${stems.join(' ')}`)) rank += 25;
    if (f.key === ` ${words.join(' ')}`) rank += 30;
    // "Pasta, cooked" beats "Pasta sauce" when you type "pasta".
    if (normal(f.name.split(',')[0]) === words.join(' ')) rank += 15;
    if (USUAL[q] === f.name) rank += 200;
    // Food from your own kitchen beats the same word from somewhere else.
    if (home(f)) rank += 60;
    rank -= Math.min(40, f.name.length * 0.6);
    hits.push({ f, rank });
  }
  // Array.sort is stable, so ties keep the hand-picked order.
  return hits.sort((a, b) => b.rank - a.rank).slice(0, limit).map((h) => h.f);
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function nutritionFor({ per100, micros }: Pick<DbFood, 'per100' | 'micros'>, grams: number): Nutrition & { carbs: number; fat: number } {
  const k = grams / 100;
  return { calories: Math.round(per100[0] * k), protein: r1(per100[1] * k), carbs: r1(per100[2] * k), fat: r1(per100[3] * k), ...(micros ? { micros: scaleMicros(micros, k) } : {}) };
}
