/** XP, levels and badges. All worked out from your log, so un-ticking something takes the XP back too. */
import type { AppData, DateKey, DayLog, Settings } from './types';
import { addDays, fromKey, weekStart } from './dates';
import { dayTotals, isDayComplete, requiredItems, round1 } from './logic';

type XpSettings = Pick<Settings, 'checklist' | 'calorieGoal' | 'proteinGoal' | 'eggGoalDay'>;

export const XP = { meal: 10, smoothie: 20, workout: 15, sleep: 15, day: 30, calories: 25, protein: 15, egg: 3, challenge: 25, weighIn: 20, prep: 60 } as const;

export function dayXp(day: DayLog | undefined, s: XpSettings): number {
  if (!day) return 0;
  const { checks } = day;
  let xp = 0;
  for (const id of ['breakfast', 'snack', 'lunch', 'dinner', 'evening'] as const) if (checks[id]) xp += XP.meal;
  if (checks.smoothie) xp += XP.smoothie;
  if (checks.workout) xp += XP.workout;
  if (checks.sleep) xp += XP.sleep;
  if (isDayComplete(day, requiredItems(s))) xp += XP.day;
  // Capped at the goal: there is no reward for overdoing it.
  xp += Math.min(day.eggs, s.eggGoalDay) * XP.egg;
  const t = dayTotals(day);
  if (t.calories >= s.calorieGoal) xp += XP.calories;
  if (t.protein >= s.proteinGoal) xp += XP.protein;
  if (day.challenge) xp += XP.challenge;
  return xp;
}

export function totalXp(data: Pick<AppData, 'days' | 'settings' | 'weighIns' | 'prep'>): number {
  let xp = 0;
  for (const day of Object.values(data.days)) xp += dayXp(day, data.settings);
  // One weigh-in counts per week: weighing more often earns nothing.
  xp += new Set(data.weighIns.map((w) => weekStart(w.date))).size * XP.weighIn;
  xp += data.prep.done.length * XP.prep;
  return xp;
}

const TITLES = ['Rookie', 'Starter', 'Sixth Man', 'Sprinter', 'Varsity', 'Captain', 'All-Star', 'MVP', 'Champion', 'Legend'];

/** XP needed to go from `level` to the next one. */
export const xpForLevel = (level: number) => 100 + 50 * level;

export function levelFor(xp: number) {
  let level = 1;
  let rest = xp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  const need = xpForLevel(level);
  return { level, title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))], into: rest, need, pct: rest / need };
}

/** Longest run of complete days, ever. */
export function bestStreak(days: Record<DateKey, DayLog>, settings: Pick<Settings, 'checklist'>): number {
  const required = requiredItems(settings);
  const done = new Set(Object.keys(days).filter((k) => isDayComplete(days[k], required)));
  let best = 0;
  for (const k of done) {
    if (done.has(addDays(k, -1))) continue; // only count from the start of a run
    let n = 1;
    let cur = k;
    while (done.has((cur = addDays(cur, 1)))) n++;
    best = Math.max(best, n);
  }
  return best;
}

export type BadgeIcon = 'flame' | 'egg' | 'cup' | 'scale' | 'dumbbell' | 'moon' | 'target' | 'chef' | 'leaf' | 'bolt' | 'check';
export interface Badge {
  id: string;
  name: string;
  how: string;
  icon: BadgeIcon;
  value: number;
  target: number;
  earned: boolean;
}

export function badges(data: Pick<AppData, 'days' | 'settings' | 'weighIns' | 'prep'>): Badge[] {
  const { settings, weighIns, prep } = data;
  const entries = Object.entries(data.days);
  const required = requiredItems(settings);
  const count = (fn: (d: DayLog, k: DateKey) => boolean) => entries.reduce((n, [k, d]) => n + (fn(d, k) ? 1 : 0), 0);
  const streak = bestStreak(data.days, settings);
  const complete = count((d) => isDayComplete(d, required));
  const eggs = entries.reduce((n, [, d]) => n + d.eggs, 0);
  const smoothies = count((d) => !!d.checks.smoothie);
  const workouts = count((d) => !!d.checks.workout);
  const sleeps = count((d) => !!d.checks.sleep);
  const fuelled = count((d) => dayTotals(d).calories >= settings.calorieGoal);
  const challenges = count((d) => !!d.challenge);
  const vegDays = count((d, k) => settings.vegDays.includes(fromKey(k).getDay()) && isDayComplete(d, required));
  const gained = Math.max(0, round1(weighIns.reduce((m, w) => Math.max(m, w.weight), settings.startWeight) - settings.startWeight));

  const b = (id: string, name: string, how: string, icon: BadgeIcon, value: number, target: number): Badge => ({
    id, name, how, icon, target, value: Math.min(value, target), earned: value >= target,
  });
  return [
    b('day-1', 'First Rep', 'Finish your first full day', 'check', complete, 1),
    b('streak-3', 'Heating Up', '3 full days in a row', 'flame', streak, 3),
    b('streak-7', 'Full Week', '7 full days in a row', 'flame', streak, 7),
    b('streak-14', 'Locked In', '14 full days in a row', 'flame', streak, 14),
    b('streak-30', 'Unbreakable', '30 full days in a row', 'flame', streak, 30),
    b('days-100', 'Century', '100 full days in total', 'check', complete, 100),
    b('gain-1', 'First Pound', 'Gain your first pound', 'scale', gained, 1),
    b('gain-5', 'High Five', 'Gain 5 lb', 'scale', gained, 5),
    b('gain-10', 'Double Digits', 'Gain 10 lb', 'scale', gained, 10),
    b('eggs-50', 'Egg Starter', 'Eat 50 eggs', 'egg', eggs, 50),
    b('eggs-250', 'Egg Boss', 'Eat 250 eggs', 'egg', eggs, 250),
    b('smoothie-10', 'Blender Pro', '10 smoothies', 'cup', smoothies, 10),
    b('smoothie-50', 'Smoothie King', '50 smoothies', 'cup', smoothies, 50),
    b('fuel-7', 'Full Tank', 'Hit your calorie goal on 7 days', 'target', fuelled, 7),
    b('fuel-30', 'Fuel Machine', 'Hit your calorie goal on 30 days', 'target', fuelled, 30),
    b('prep-1', 'Sous Chef', 'Finish a Sunday prep', 'chef', prep.done.length, 1),
    b('prep-8', 'Head Chef', 'Finish 8 Sunday preps', 'chef', prep.done.length, 8),
    b('veg-4', 'Green Thursday', '4 full meat-free days', 'leaf', vegDays, 4),
    b('workout-25', 'Iron Habit', '25 days of push ups, plank and pull ups', 'dumbbell', workouts, 25),
    b('sleep-20', 'Deep Sleeper', '20 nights of 8+ hours', 'moon', sleeps, 20),
    b('challenge-10', 'Challenger', '10 daily challenges', 'bolt', challenges, 10),
  ];
}
