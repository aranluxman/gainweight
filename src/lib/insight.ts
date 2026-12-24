/** What a meal does for you and how you'll likely feel. Worked out on the phone from its numbers, so it's instant and free. */
import type { Diet, FoodEntry, Settings } from './types';
import { dayTotals } from './logic';
import { MICROS, microGoals, microTotals, sourcesText, tidy } from './nutrients';

export interface Effect {
  id: string;
  tone: 'good' | 'info' | 'low';
  title: string;
  body: string;
}
export interface MealInsight {
  effects: Effect[];
  feel: { when: string; body: string }[];
}

const FIBER = 0;

export function mealInsight(food: FoodEntry[], s: Settings, max: Diet): MealInsight | null {
  const t = dayTotals({ checks: {}, food });
  if (t.calories < 20) return null;
  const { totals, unknown } = microTotals(food);
  // Without vitamin numbers for most of it, don't claim anything is missing.
  const known = unknown <= food.length / 2;
  const fiber = totals[FIBER];
  const effects: Effect[] = [];
  const g = (n: number) => Math.round(n);

  if (t.protein >= 20) effects.push({ id: 'protein', tone: 'good', title: 'Repairs and builds muscle', body: `${g(t.protein)} g of protein is a solid dose. Your body uses it for the next few hours.` });
  else if (t.calories >= 250 && t.protein < 10) effects.push({ id: 'protein', tone: 'low', title: 'Light on protein', body: `Only ${g(t.protein)} g. ${max === 2 ? 'Chicken, tuna, yogurt or beans' : max >= 0 ? 'Greek yogurt, lentils or paneer' : 'Tofu, lentils or chickpeas'} next to it would keep you full longer.` });
  else if (t.protein >= 10) effects.push({ id: 'protein', tone: 'info', title: 'Some muscle repair', body: `${g(t.protein)} g of protein. Aim for 20 g or more at your main meals.` });

  if (t.carbs >= 30) effects.push({ id: 'carbs', tone: 'good', title: 'Fuels your brain and muscles', body: `${g(t.carbs)} g of carbs top up the energy stored in your muscles.${t.carbs >= 60 ? ' Good before or after training.' : ''}` });
  if (fiber >= 5) effects.push({ id: 'fiber', tone: 'good', title: 'Good for your gut', body: `${g(fiber)} g of fibre slows digestion down, so energy comes in evenly.` });
  else if (known && t.carbs >= 45 && fiber < 4) effects.push({ id: 'fiber', tone: 'low', title: 'Low on fibre', body: `Lots of carbs, not much fibre, so the energy comes fast and fades sooner. Add ${sourcesText(MICROS[FIBER].from, max, 2)}, or any veg.` });
  if (t.fat >= 15) effects.push({ id: 'fat', tone: 'info', title: 'Keeps you full', body: `${g(t.fat)} g of fat digests slowly and helps you absorb vitamins A, D and E.` });

  const goals = microGoals(s);
  MICROS.map((m, i) => ({ m, i, pct: totals[i] / goals[i] }))
    .filter((x) => x.i !== FIBER && x.pct >= 0.25)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3)
    .forEach(({ m, i, pct }) => effects.push({ id: m.id, tone: 'good', title: `${m.name}: ${Math.min(999, Math.round(pct * 100))}% of your day`, body: `${m.does}. This has ${tidy(totals[i]).toLocaleString('en-CA')} ${m.unit}.` }));

  const big = t.calories >= 900;
  const quick = t.carbs >= 40 && fiber < 4 && t.protein < 15;
  const steady = t.protein >= 15 || fiber >= 5 || t.fat >= 15;
  const feel = [
    {
      when: 'First hour',
      body: big ? 'Full, maybe a bit heavy or sleepy. That’s normal after a big meal. Give it time before you train.' : quick ? 'A quick lift in energy.' : t.calories < 150 ? 'Barely a change. This is a small bite.' : 'Comfortably full, with energy starting to come in.',
    },
    {
      when: '1 to 3 hours',
      body: quick ? 'Energy may dip and you could feel hungry again. Protein or nuts would smooth that out.' : steady && t.calories >= 300 ? 'Steady energy and good focus. A good window to train or study.' : 'Energy holds for a while, then hunger comes back.',
    },
    {
      when: 'Later on',
      body: t.protein >= 20 ? 'Protein keeps repairing muscle, most of all while you sleep.' : t.calories >= 500 ? 'Still running on it. Plan your next meal in 3 to 5 hours.' : 'You’ll want another snack or meal within a few hours.',
    },
  ];
  return { effects, feel };
}
