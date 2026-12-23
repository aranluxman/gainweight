/** The 12 vitamins and minerals the app tracks. Same order as the numbers stored on every food. */
import type { Diet, FoodEntry } from './types';

export interface Micro {
  id: string;
  name: string;
  unit: 'g' | 'mg' | 'µg';
  /** Daily target for ages 14 to 18 (Health Canada / US DRI). Where boys and girls differ, the higher one. */
  goal: number;
  /** Easy places to get it. */
  from: [food: string, diet: Diet][];
}

const m = (id: string, name: string, unit: Micro['unit'], goal: number, ...from: Micro['from']): Micro => ({ id, name, unit, goal, from });

export const MICROS: Micro[] = [
  m('fiber', 'Fibre', 'g', 38, ['lentils', 0], ['chickpeas', 0], ['apples', 0], ['oats', 0]),
  m('vitaminA', 'Vitamin A', 'µg', 900, ['carrots', 0], ['sweet potato', 0], ['eggs', 1]),
  m('vitaminC', 'Vitamin C', 'mg', 75, ['oranges', 0], ['broccoli', 0], ['strawberries', 0]),
  m('vitaminD', 'Vitamin D', 'µg', 15, ['salmon', 2], ['milk', 0], ['eggs', 1]),
  m('vitaminE', 'Vitamin E', 'mg', 15, ['almonds', 0], ['peanut butter', 0], ['avocado', 0]),
  m('b12', 'B12', 'µg', 2.4, ['tuna', 2], ['milk', 0], ['Greek yogurt', 0], ['eggs', 1]),
  m('folate', 'Folate', 'µg', 400, ['lentils', 0], ['chickpeas', 0], ['broccoli', 0]),
  m('calcium', 'Calcium', 'mg', 1300, ['milk', 0], ['cheese', 0], ['yogurt', 0]),
  m('iron', 'Iron', 'mg', 15, ['beef', 2], ['lentils', 0], ['oats', 0], ['spinach', 0]),
  m('magnesium', 'Magnesium', 'mg', 410, ['peanut butter', 0], ['oats', 0], ['black beans', 0]),
  m('potassium', 'Potassium', 'mg', 3000, ['bananas', 0], ['potatoes', 0], ['milk', 0]),
  m('zinc', 'Zinc', 'mg', 11, ['beef', 2], ['cheese', 0], ['oats', 0], ['lentils', 0]),
];

/** Two decimals under 1, one under 10, whole numbers above: enough for a daily total, small enough to store. */
export const tidy = (n: number) => (n < 1 ? Math.round(n * 100) / 100 : n < 10 ? Math.round(n * 10) / 10 : Math.round(n));

export const scaleMicros = (micros: number[] | undefined, k: number) => micros?.map((v) => tidy(v * k));

/** Day totals, plus how many real foods had no vitamin numbers (things you typed in yourself). */
export function microTotals(food: FoodEntry[]) {
  const totals = MICROS.map(() => 0);
  let unknown = 0;
  for (const f of food) {
    if (f.micros) f.micros.forEach((v, i) => i < totals.length && (totals[i] += v));
    else if (f.calories > 20) unknown++;
  }
  return { totals, unknown };
}

/** Where today's calories came from, in percent. Always adds up to 100 (or all 0). */
export function macroSplit(t: { protein: number; carbs: number; fat: number }) {
  const cal = [t.protein * 4, t.carbs * 4, t.fat * 9];
  const sum = cal.reduce((a, b) => a + b, 0);
  if (!sum) return [0, 0, 0];
  const pct = cal.map((c) => Math.round((c / sum) * 100));
  pct[pct.indexOf(Math.max(...pct))] += 100 - pct.reduce((a, b) => a + b, 0);
  return pct;
}
