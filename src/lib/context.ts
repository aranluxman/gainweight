/** What the AI gets to know before it answers, in plain text. Food and numbers only: no name, no weight, no email. */
import type { AppData, DateKey, DayLog, FoodEntry } from './types';
import { MEALS } from './seed';
import { addDays, weekStart } from './dates';
import { burned, dayGoal, dayTotals, macroGoals } from './logic';
import { dietWord, isVegDay, maxDiet } from './diet';
import { reviewDiet, reviewText, type Review } from './review';

type Data = Pick<AppData, 'days' | 'settings'>;

const line = (f: FoodEntry) => `${f.name.slice(0, 60)}${f.portion ? ` (${f.portion})` : ''} ${f.calories} kcal`;
export function dayText(day: DayLog | undefined): string {
  const meals = MEALS.flatMap((m) => {
    const food = (day?.food ?? []).filter((f) => f.meal === m.id);
    return food.length ? [`${m.label}: ${food.map(line).join(', ')}.`] : [];
  });
  return meals.join('\n').slice(0, 2000) || 'Nothing logged yet.';
}

/** Today so far: the time, what they ate and what's left. For "what should I eat next" and menus. */
export function nowText(data: Data, today: DateKey, meal: string, time = new Date()): string {
  const { settings: s } = data;
  const day = data.days[today];
  const t = dayTotals(day);
  const goal = dayGoal(s, day);
  const g = macroGoals({ ...s, calorieGoal: goal });
  const left = (max: number, had: number) => Math.max(0, Math.round(max - had));
  return [
    `It is ${time.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' })} and the next meal is ${meal}.`,
    `Left today: ${left(goal, t.calories)} of ${Math.round(goal)} kcal, ${left(g.protein, t.protein)} of ${g.protein} g protein, ${left(g.carbs, t.carbs)} g carbs, ${left(g.fat, t.fat)} g fat.`,
    burned(day) ? `They trained today and burned about ${burned(day)} kcal, already counted.` : '',
    isVegDay(s, today) ? `Today is a ${dietWord(s).toLowerCase()} day for them${s.diet === 'vegetarian' ? `, eggs are ${s.vegEggs ? 'fine' : 'not okay'}` : ''}. Only suggest food that fits.` : '',
    `Eaten today:\n${dayText(day)}`,
  ].filter(Boolean).join('\n').slice(0, 3000);
}

/** For the coach chat: today in detail, then the averages. */
export function coachText(data: Data, today: DateKey): string {
  const review = reviewDiet(data, today);
  const averages = review.days.length ? reviewText(data, review, maxDiet(data.settings, today)) : 'No full days logged yet.';
  return `Today:\n${dayText(data.days[today])}\n\nLast days:\n${averages}`.slice(0, 7900);
}

/** Last week, Monday to Sunday. Null when there's too little on it to say anything. */
export function lastWeek(data: Data, today: DateKey): { from: DateKey; to: DateKey; review: Review; text: string } | null {
  const from = addDays(weekStart(today), -7);
  const to = addDays(from, 6);
  const days = Object.fromEntries(Object.entries(data.days).filter(([k]) => k >= from && k <= to));
  const week = { days, settings: data.settings };
  const review = reviewDiet(week, to);
  return review.days.length >= 2 ? { from, to, review, text: reviewText(week, review, 2) } : null;
}
