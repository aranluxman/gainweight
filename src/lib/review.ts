/** Looks back over the days you logged and finds what's low, what's high and what keeps repeating. */
import type { AppData, DateKey, Diet, FoodEntry } from './types';
import { dayGoal, dayTotals, macroGoals } from './logic';
import { macroSplit, MICROS, microGoals, microTotals, type Sources } from './nutrients';
import { ageNow, GOAL_LABEL, safeGoal } from './plan';
import { loggedDays } from './trackers';
import { groupParts } from './dishes';

export interface Finding {
  id: string;
  name: string;
  /** Average share of the daily goal: 0.6 means 60%. */
  pct: number;
  average: number;
  goal: number;
  unit: string;
  does: string;
  feels: string;
  from: Sources;
}
export interface TooMuch {
  id: string;
  title: string;
  body: string;
}
export interface Review {
  days: DateKey[];
  calories: { average: number; goal: number };
  /** Calories from protein, carbs, fat in percent */
  split: number[];
  /** Everything measured, lowest first */
  all: Finding[];
  low: Finding[];
  high: TooMuch[];
  /** Foods with no vitamin numbers */
  unknown: number;
}

const PROTEIN: Pick<Finding, 'does' | 'feels' | 'from'> = {
  does: 'Repairs muscle and keeps you full', feels: 'sore for longer, hungry sooner and slower to build strength',
  from: [['chicken', 2], ['tuna', 2], ['eggs', 1], ['Greek yogurt', 0], ['lentils', -1], ['tofu', -1], ['chickpeas', -1]],
};
const CARBS: Pick<Finding, 'does' | 'feels' | 'from'> = {
  does: 'Main fuel for your brain and hard training', feels: 'flat in training, foggy and tired',
  from: [['oats', -1], ['rice', -1], ['potatoes', -1], ['bananas', -1], ['whole wheat bread', -1]],
};
const FAT: Pick<Finding, 'does' | 'feels' | 'from'> = {
  does: 'Makes hormones and helps you absorb vitamins A, D and E', feels: 'hungry often, with dry skin',
  from: [['avocado', -1], ['nuts', -1], ['olive oil', -1], ['salmon', 2], ['cheese', 0]],
};

/** Everyday foods people overdo, matched in the names of what they logged. */
const REPEATS: [id: string, name: string, words: RegExp, swap: string][] = [
  ['rice', 'rice', /\brice\b(?! (milk|cake))/i, 'Swap one bowl for potatoes, quinoa or whole wheat pasta, or fill half of it with veg and beans.'],
  ['bread', 'bread', /\b(bread|toast|bagel|bun|naan|roti|chapati|sandwich)\b/i, 'Go whole grain, and try oats or potatoes for one of them.'],
  ['noodles', 'pasta and noodles', /\b(pasta|noodles?|spaghetti|macaroni|ramen)\b/i, 'Add beans, veg or meat to the bowl, and try rice or potatoes on some days.'],
  ['sweet', 'sweets and sugary drinks', /\b(soft drink|cola|candy|cookies?|cake|donut|doughnut|ice cream|chocolate bar|brownies?|energy drink)\b/i, 'Keep the one you like most, and swap another for fruit and yogurt.'],
  ['fast', 'fast food', /\b(french fries|burger|big mac|nuggets|poutine|hot dog|mcdonald|kfc)\b/i, 'Pick two days a week for it and pack something on the others.'],
];

export function reviewDiet(data: Pick<AppData, 'days' | 'settings'>, today: DateKey): Review {
  const { settings: s } = data;
  const days = loggedDays(data.days, today);
  const n = Math.max(1, days.length);
  const food = days.flatMap((k) => data.days[k].food);
  const t = dayTotals({ checks: {}, food });
  const goalCalories = days.reduce((sum, k) => sum + dayGoal(s, data.days[k]), 0) / n || s.calorieGoal;
  const macros = macroGoals({ calorieGoal: goalCalories, proteinGoal: s.proteinGoal });
  const goals = microGoals(s);
  const { totals, unknown } = microTotals(food);
  const split = macroSplit(t);

  const f = (id: string, name: string, total: number, goal: number, unit: string, info: Pick<Finding, 'does' | 'feels' | 'from'>): Finding => ({ id, name, average: total / n, goal, unit, pct: goal ? total / n / goal : 1, ...info });
  const all = [
    f('protein', 'Protein', t.protein, macros.protein, 'g', PROTEIN),
    f('carbs', 'Carbs', t.carbs, macros.carbs, 'g', CARBS),
    f('fat', 'Fat', t.fat, macros.fat, 'g', FAT),
    ...MICROS.map((m, i) => f(m.id, m.name, totals[i], goals[i], m.unit, { does: m.does, feels: m.low, from: m.from })),
  ].sort((a, b) => a.pct - b.pct);

  // If half the food has no vitamin numbers, "low" would just mean "not measured".
  const measured = unknown <= food.length / 2;
  const low = all.filter((x) => x.pct < 0.8 && (measured || ['protein', 'carbs', 'fat'].includes(x.id)));

  const high: TooMuch[] = [];
  if (days.length >= 2) {
    if (split[1] >= 65) high.push({ id: 'carbs', title: `${split[1]}% of your calories are carbs`, body: 'Between 45 and 65% works for most people. This much leaves less room for protein and healthy fat, so you get hungry sooner.' });
    if (split[2] >= 40) high.push({ id: 'fat', title: `${split[2]}% of your calories are fat`, body: 'Between 20 and 35% works for most people. Fried food, sauces and cheese add up fastest.' });
    for (const [id, name, words, swap] of REPEATS) {
      // The patty on a burger counts as burger. The chicken in a rice bowl doesn't count as rice.
      const is = (e: FoodEntry) => words.test(id === 'sweet' || id === 'fast' ? `${e.dish ?? ''} ${e.name}` : e.name);
      const hits = food.filter(is);
      const times = days.reduce((c, k) => c + groupParts(data.days[k].food.filter(is)).length, 0);
      const share = t.calories ? hits.reduce((c, e) => c + e.calories, 0) / t.calories : 0;
      if (times >= days.length && share >= (id === 'sweet' || id === 'fast' ? 0.15 : 0.25)) high.push({ id, title: `A lot of ${name}`, body: `${Math.round(share * 100)}% of what you ate. ${swap}` });
    }
  }
  return { days, calories: { average: t.calories / n, goal: goalCalories }, split, all, low, high, unknown };
}

/** The review in plain text for the AI. No name, weight or photos: just what was eaten and how it compares. */
export function reviewText(data: Pick<AppData, 'days' | 'settings'>, r: Review, max: Diet): string {
  const { settings: s } = data;
  const counts = new Map<string, { times: number; calories: number }>();
  for (const e of r.days.flatMap((k) => data.days[k].food)) {
    const c = counts.get(e.name) ?? { times: 0, calories: 0 };
    counts.set(e.name, { times: c.times + 1, calories: c.calories + e.calories });
  }
  const foods = [...counts].sort((a, b) => b[1].calories - a[1].calories).slice(0, 40).map(([name, c]) => `${name.slice(0, 60)} x${c.times} (${Math.round(c.calories)} kcal total)`);
  const p = (x: number) => `${Math.round(x * 100)}%`;
  return [
    `Days logged: ${r.days.length}. Goal: ${GOAL_LABEL[safeGoal(s.goal, ageNow(s))]}.`,
    `Average calories: ${Math.round(r.calories.average)} of ${Math.round(r.calories.goal)}.`,
    `Calories from protein ${r.split[0]}%, carbs ${r.split[1]}%, fat ${r.split[2]}%.`,
    `Average share of daily target: ${r.all.map((x) => `${x.name} ${p(x.pct)}`).join(', ')}.`,
    r.unknown ? `${r.unknown} foods had no vitamin numbers, so real vitamin intake is higher.` : '',
    max < 2 ? 'Today is one of their meat-free days.' : '',
    `Foods eaten: ${foods.join('; ')}.`,
  ].filter(Boolean).join('\n').slice(0, 7500);
}
