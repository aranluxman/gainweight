/** The 12 vitamins and minerals the app tracks. Same order as the numbers stored on every food. */
import type { Diet, FoodEntry, Gender, Settings } from './types';
import { ageNow } from './plan';

/** What to eat for it. The number is the Diet the food fits: -1 vegan, 0 has dairy, 1 egg, 2 meat or fish. */
export type Sources = [food: string, diet: Diet][];

export interface Micro {
  id: string;
  name: string;
  unit: 'g' | 'mg' | 'µg';
  /** What it does for you. */
  does: string;
  /** What running low for weeks can feel like. */
  low: string;
  from: Sources;
  /** Daily target per age band, [male, female], in the order of BANDS. */
  goals: [male: number, female: number][];
}

/** Upper ages of the bands below: 9-13, 14-18, 19-30, 31-50, 51-70, 71+. */
const BANDS = [13, 18, 30, 50, 70, Infinity];
type G = Micro['goals'];
/** Same target for everyone in a band. */
const all = (...v: number[]): G => v.map((n) => [n, n]);

/** Targets: Dietary Reference Intakes used by Health Canada and the US (RDA, or AI where there is no RDA). */
export const MICROS: Micro[] = [
  {
    id: 'fiber', name: 'Fibre', unit: 'g', goals: [[31, 26], [38, 26], [38, 25], [38, 25], [30, 21], [30, 21]],
    does: 'Keeps digestion regular and energy steady', low: 'constipation, and getting hungry again soon after eating',
    from: [['lentils', -1], ['chickpeas', -1], ['raspberries', -1], ['oats', -1], ['whole wheat bread', -1]],
  },
  {
    id: 'vitaminA', name: 'Vitamin A', unit: 'µg', goals: [[600, 600], ...Array.from({ length: 5 }, (): [number, number] => [900, 700])],
    does: 'Looks after your eyes, skin and immune system', low: 'dry skin and trouble seeing in dim light',
    from: [['carrots', -1], ['sweet potato', -1], ['spinach', -1], ['eggs', 1]],
  },
  {
    id: 'vitaminC', name: 'Vitamin C', unit: 'mg', goals: [[45, 45], [75, 65], ...Array.from({ length: 4 }, (): [number, number] => [90, 75])],
    does: 'Helps you heal and absorb iron from plants', low: 'bruising easily and cuts that heal slowly',
    from: [['oranges', -1], ['bell peppers', -1], ['strawberries', -1], ['broccoli', -1]],
  },
  {
    id: 'vitaminD', name: 'Vitamin D', unit: 'µg', goals: all(15, 15, 15, 15, 15, 20),
    does: 'Moves calcium into your bones and supports muscles', low: 'tiredness, achy bones and weaker muscles, most of all in winter',
    from: [['salmon', 2], ['milk', 0], ['eggs', 1], ['fortified soy milk', -1]],
  },
  {
    id: 'vitaminE', name: 'Vitamin E', unit: 'mg', goals: all(11, 15, 15, 15, 15, 15),
    does: 'Protects your cells from damage', low: 'few signs at first, so it is easy to miss',
    from: [['almonds', -1], ['sunflower seeds', -1], ['peanut butter', -1], ['avocado', -1]],
  },
  {
    id: 'b12', name: 'B12', unit: 'µg', goals: all(1.8, 2.4, 2.4, 2.4, 2.4, 2.4),
    does: 'Makes red blood cells and keeps nerves working', low: 'tiredness, brain fog and tingling hands or feet',
    from: [['tuna', 2], ['beef', 2], ['milk', 0], ['eggs', 1], ['fortified soy milk', -1], ['nutritional yeast', -1]],
  },
  {
    id: 'folate', name: 'Folate', unit: 'µg', goals: all(300, 400, 400, 400, 400, 400),
    does: 'Helps your body build new cells', low: 'tiredness and a sore tongue',
    from: [['lentils', -1], ['chickpeas', -1], ['spinach', -1], ['broccoli', -1]],
  },
  {
    id: 'calcium', name: 'Calcium', unit: 'mg', goals: [[1300, 1300], [1300, 1300], [1000, 1000], [1000, 1000], [1000, 1200], [1200, 1200]],
    does: 'Builds strong bones and helps muscles squeeze', low: 'nothing you notice now, but weaker bones later',
    from: [['milk', 0], ['Greek yogurt', 0], ['cheese', 0], ['fortified soy milk', -1], ['firm tofu', -1]],
  },
  {
    id: 'iron', name: 'Iron', unit: 'mg', goals: [[8, 8], [11, 15], [8, 18], [8, 18], [8, 8], [8, 8]],
    does: 'Carries oxygen to your muscles and brain', low: 'tiredness, feeling cold and running out of breath sooner',
    from: [['beef', 2], ['lentils', -1], ['spinach', -1], ['fortified cereal', -1], ['tofu', -1]],
  },
  {
    id: 'magnesium', name: 'Magnesium', unit: 'mg', goals: [[240, 240], [410, 360], [400, 310], [420, 320], [420, 320], [420, 320]],
    does: 'Helps muscles relax and turns food into energy', low: 'muscle cramps and poor sleep',
    from: [['pumpkin seeds', -1], ['almonds', -1], ['black beans', -1], ['oats', -1]],
  },
  {
    id: 'potassium', name: 'Potassium', unit: 'mg', goals: [[2500, 2300], [3000, 2300], [3400, 2600], [3400, 2600], [3400, 2600], [3400, 2600]],
    does: 'Keeps your heartbeat, muscles and fluids in balance', low: 'muscle cramps and weakness',
    from: [['potatoes', -1], ['bananas', -1], ['beans', -1], ['yogurt', 0]],
  },
  {
    id: 'zinc', name: 'Zinc', unit: 'mg', goals: [[8, 8], [11, 9], [11, 8], [11, 8], [11, 8], [11, 8]],
    does: 'Supports growth, healing and your immune system', low: 'getting sick more often and cuts that heal slowly',
    from: [['beef', 2], ['pumpkin seeds', -1], ['cheese', 0], ['lentils', -1], ['chickpeas', -1]],
  },
];

/** Daily target for each of MICROS, for this person. */
export function microGoals({ gender, ...s }: Pick<Settings, 'gender' | 'age' | 'ageOn'>): number[] {
  return goalsFor(gender, ageNow(s));
}
export function goalsFor(gender: Gender, age: number): number[] {
  const band = BANDS.findIndex((max) => age <= max);
  return MICROS.map((m) => m.goals[band][gender === 'male' ? 0 : 1]);
}

/** "lentils, oats or tofu", only with foods that fit. */
export function sourcesText(from: Sources, max: Diet, count = 3) {
  const f = from.filter(([, d]) => d <= max).slice(0, count).map(([name]) => name);
  return f.length > 1 ? `${f.slice(0, -1).join(', ')} or ${f.at(-1)}` : (f[0] ?? '');
}

/** Two decimals under 1, one under 10, whole numbers above: enough for a daily total, small enough to store. */
export const tidy = (n: number) => (n < 1 ? Math.round(n * 100) / 100 : n < 10 ? Math.round(n * 10) / 10 : Math.round(n));

export const scaleMicros = (micros: number[] | undefined, k: number) => micros?.map((v) => tidy(v * k));

/** Day totals, plus how many real foods had no vitamin numbers (things you typed in yourself). */
export function microTotals(food: Pick<FoodEntry, 'micros' | 'calories'>[]) {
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
