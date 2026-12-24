/** The goals people pick to follow on Home and Progress. */
import type { AppData, DateKey, DayLog, Goal, Settings, WeighIn } from './types';
import { addDays, weekDays, weekStart } from './dates';
import { dayGoal, dayTotals, gainStats, isDayComplete, macroGoals, requiredItems, round1 } from './logic';
import { MICROS, microGoals, microTotals, tidy } from './nutrients';
import { ageNow, safeGoal } from './plan';

export interface TrackerInfo {
  id: string;
  name: string;
  hint: string;
}

export const TRACKERS: TrackerInfo[] = [
  { id: 'weight', name: 'Weight goal', hint: 'How close you are to your goal weight' },
  { id: 'calories', name: 'Calories', hint: 'Land on your daily calorie goal' },
  { id: 'protein', name: 'Protein', hint: 'Reach your protein goal' },
  { id: 'vitamins', name: 'All vitamins', hint: 'How many of the 12 you filled' },
  { id: 'meals', name: 'Meals', hint: 'Tick every main meal' },
  ...MICROS.map((m) => ({ id: m.id, name: m.name, hint: m.does })),
  { id: 'carbs', name: 'Carbs', hint: 'Reach your carb goal' },
  { id: 'fat', name: 'Fat', hint: 'Reach your fat goal' },
  { id: 'eggs', name: 'Eggs', hint: 'Three a day' },
];
export const trackerInfo = (id: string) => TRACKERS.find((t) => t.id === id);
export const MAX_TRACKERS = 6;

export const defaultTrackers = (goal: Goal): string[] =>
  goal === 'gain' ? ['weight', 'calories', 'protein', 'vitamins'] : goal === 'lose' ? ['weight', 'calories', 'protein', 'fiber'] : ['weight', 'calories', 'vitamins', 'fiber'];

export interface TrackerDay {
  value: number;
  goal: number;
  unit: string;
  hit: boolean;
}

/** Where one day stands on one goal. Not for 'weight', which moves by the week. */
export function trackerDay(id: string, day: DayLog | undefined, s: Settings): TrackerDay {
  const t = dayTotals(day);
  const reach = (value: number, goal: number, unit: string): TrackerDay => ({ value, goal, unit, hit: goal > 0 && value >= goal });
  switch (id) {
    case 'calories': {
      const goal = dayGoal(s, day);
      // Gaining means getting there. Otherwise it means landing close: way over or under both miss.
      const hit = safeGoal(s.goal, ageNow(s)) === 'gain' ? t.calories >= goal : t.calories >= goal * 0.9 && t.calories <= goal * 1.1;
      return { value: t.calories, goal, unit: 'cal', hit };
    }
    case 'protein':
      return reach(Math.round(t.protein), s.proteinGoal, 'g');
    case 'carbs':
      return reach(Math.round(t.carbs), macroGoals({ ...s, calorieGoal: dayGoal(s, day) }).carbs, 'g');
    case 'fat':
      return reach(Math.round(t.fat), macroGoals({ ...s, calorieGoal: dayGoal(s, day) }).fat, 'g');
    case 'vitamins': {
      const goals = microGoals(s);
      const full = microTotals(day?.food ?? []).totals.filter((v, i) => v >= goals[i]).length;
      // Filling 9 of 12 in one day is already a varied day.
      return { value: full, goal: MICROS.length, unit: 'full', hit: full >= 9 };
    }
    case 'meals': {
      const items = requiredItems(s);
      return { value: items.filter((i) => day?.checks[i]).length, goal: items.length, unit: 'meals', hit: isDayComplete(day, items) };
    }
    case 'eggs':
      return reach((day?.food ?? []).reduce((n, f) => n + (f.eggs ?? 0), 0), 3, 'eggs');
    default: {
      const i = MICROS.findIndex((m) => m.id === id);
      if (i < 0) return { value: 0, goal: 1, unit: '', hit: false };
      return reach(tidy(microTotals(day?.food ?? []).totals[i]), microGoals(s)[i], MICROS[i].unit);
    }
  }
}

/** Monday to Sunday for one goal, plus how many days hit it. */
export function trackerWeek(id: string, data: Pick<AppData, 'days' | 'settings'>, today: DateKey) {
  const days = weekDays(weekStart(today)).map((date) => ({ date, future: date > today, ...trackerDay(id, data.days[date], data.settings) }));
  return { days, hits: days.filter((d) => d.hit).length };
}

/** Within this many pounds counts as holding steady. */
export const STEADY_LB = 3;

export function weightProgress(s: Settings, weighIns: WeighIn[]) {
  const goal = safeGoal(s.goal, ageNow(s));
  const { current } = gainStats(s, weighIns);
  if (goal === 'maintain') {
    const off = round1(current - s.startWeight);
    // A teen going up is growing, not drifting.
    const steady = Math.abs(off) <= STEADY_LB || (ageNow(s) < 18 && off > 0);
    return { goal, current, pct: steady ? 1 : Math.max(0.1, 1 - (Math.abs(off) - STEADY_LB) / 10), text: steady ? 'Holding steady' : `${Math.abs(off)} lb ${off > 0 ? 'above' : 'below'} where you started`, hit: steady };
  }
  const total = s.goalWeight - s.startWeight;
  const pct = total ? Math.max(0, Math.min(1, (current - s.startWeight) / total)) : 1;
  const left = round1(Math.abs(s.goalWeight - current));
  return { goal, current, pct, text: pct >= 1 ? 'You made it' : `${left} lb to go`, hit: pct >= 1 };
}

/** One honest sentence about the last 2 weeks on the scale, or null when there is nothing to say. */
export function weightNote(s: Settings, change: number | null): { title: string; body: string } | null {
  if (change === null) return null;
  const goal = safeGoal(s.goal, ageNow(s));
  const minor = ageNow(s) < 18;
  if (goal === 'gain' && change <= 0) return { title: 'Not moving?', body: 'Your weight hasn’t gone up in 2 weeks. Add one more snack or a bigger portion at dinner.' };
  if (goal === 'lose' && change < -5) return { title: 'That’s fast', body: `Down ${Math.abs(change)} lb in 2 weeks. Slower lasts longer and keeps muscle, so eat a bit more. If you’re not trying to lose this fast, see a doctor.` };
  if (goal === 'lose' && change >= 0) return { title: 'Holding steady', body: 'No change in 2 weeks. That happens. Log everything for a few days, drinks and sauces too, and see where it goes.' };
  if (goal === 'maintain' && change < -STEADY_LB) return { title: 'Your weight is down', body: `Down ${Math.abs(change)} lb in 2 weeks. Make sure you’re eating enough${minor ? ', and tell a parent or doctor if you weren’t expecting it.' : '. See a doctor if you weren’t expecting it.'}` };
  if (goal === 'maintain' && change > STEADY_LB && !minor) return { title: 'Drifting up', body: `Up ${change} lb in 2 weeks. Salt, sleep and a big weekend can do that. Check again next week.` };
  return null;
}

/** The last `n` days that have food on them, newest first, within the last 14. */
export function loggedDays(days: Record<DateKey, DayLog>, today: DateKey, n = 7): DateKey[] {
  const out: DateKey[] = [];
  for (let i = 0; i < 14 && out.length < n; i++) {
    const k = addDays(today, -i);
    // A day with next to nothing on it is a half-logged day, and would drag every average down.
    if (dayTotals(days[k]).calories >= 600) out.push(k);
  }
  return out;
}
