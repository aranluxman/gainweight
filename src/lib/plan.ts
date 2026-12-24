/** Turns what someone tells us about themselves into daily targets, with the safety rules built in. */
import type { Gender, Goal, Settings } from './types';
import { fromKey, todayKey } from './dates';

export const MIN_AGE = 13;
export const LB_PER_KG = 2.2046;

/** Age today: goes up by one every year after they told us. */
export function ageNow({ age, ageOn }: Pick<Settings, 'age' | 'ageOn'>, today = todayKey()): number {
  const a = fromKey(ageOn);
  const b = fromKey(today);
  const hadIt = b.getMonth() > a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() >= a.getDate());
  return age + Math.max(0, b.getFullYear() - a.getFullYear() - (hadIt ? 0 : 1));
}

export const isMinor = (s: Pick<Settings, 'age' | 'ageOn'>, today?: string) => ageNow(s, today) < 18;

export interface Body {
  gender: Gender;
  age: number;
  heightCm: number;
  weight: number;
  goal: Goal;
}

/** Nobody under 18 gets a weight loss plan here: they get a balanced one that covers what growing takes. */
export const safeGoal = (goal: Goal, age: number): Goal => (age < 18 && goal === 'lose' ? 'maintain' : goal);

const to50 = (n: number) => Math.round(n / 50) * 50;
const to5 = (n: number) => Math.round(n / 5) * 5;

/**
 * Calories that keep weight steady on a lightly active day. Logged training is added on top.
 * Under 19: the Dietary Reference Intakes energy equations, which include growth. Adults: Mifflin-St Jeor x 1.45.
 */
export function maintenance({ gender, age, heightCm, weight }: Omit<Body, 'goal'>): number {
  const kg = weight / LB_PER_KG;
  const m = heightCm / 100;
  if (age < 19)
    return gender === 'male'
      ? 88.5 - 61.9 * age + 1.13 * (26.7 * kg + 903 * m) + 25
      : 135.3 - 30.8 * age + 1.16 * (10 * kg + 934 * m) + 25;
  return (10 * kg + 6.25 * heightCm - 5 * age + (gender === 'male' ? 5 : -161)) * 1.45;
}

/** The lowest calorie goal the app will accept for this person. */
export function calorieFloor(b: Omit<Body, 'goal'>): number {
  if (b.age < 18) return Math.min(5000, Math.max(1600, to50(maintenance(b))));
  return b.gender === 'male' ? 1500 : 1200;
}

export function planFor(b: Body): Pick<Settings, 'calorieGoal' | 'proteinGoal' | 'weeklyGoal'> {
  const goal = safeGoal(b.goal, b.age);
  const keep = maintenance(b);
  // A pound a week at most, and never more than a fifth below what the body uses.
  const change = goal === 'gain' ? 300 : goal === 'lose' ? -Math.min(500, keep * 0.2) : 0;
  const calorieGoal = Math.min(5000, Math.max(calorieFloor(b), to50(keep + change)));
  const perKg = goal === 'maintain' ? 1.2 : 1.6;
  return {
    calorieGoal,
    proteinGoal: Math.min(180, Math.max(45, to5((b.weight / LB_PER_KG) * perKg))),
    weeklyGoal: goal === 'gain' ? 0.5 : goal === 'lose' ? Math.max(-1, Math.round(((calorieGoal - keep) / 500) * 20) / 20) : 0,
  };
}

/** Lightest healthy weight for an adult this tall (BMI 18.5), in pounds. */
export const lightestHealthy = (heightCm: number) => Math.ceil(18.5 * (heightCm / 100) ** 2 * LB_PER_KG);
/** Top of the range where gaining more is worth a talk with a doctor first (BMI 30). */
const heaviestSuggested = (heightCm: number) => Math.floor(30 * (heightCm / 100) ** 2 * LB_PER_KG);

/** Why a goal weight won't work, or null when it's fine. */
export function goalProblem({ goal, age, heightCm, weight, goalWeight }: Omit<Body, 'gender'> & { goalWeight: number }): string | null {
  const g = safeGoal(goal, age);
  if (g === 'maintain') return null;
  if (!(goalWeight >= 50 && goalWeight <= 700)) return 'Enter a goal weight in pounds.';
  if (g === 'gain') {
    if (goalWeight <= weight) return `To gain, pick something above ${weight} lb.`;
    if (goalWeight > Math.max(heaviestSuggested(heightCm), weight + 10)) return 'That’s more than we can plan for safely. Pick a smaller first goal.';
    return null;
  }
  if (goalWeight >= weight) return `To lose, pick something below ${weight} lb.`;
  if (goalWeight < lightestHealthy(heightCm)) return `Under ${lightestHealthy(heightCm)} lb isn’t a healthy weight for your height.`;
  return null;
}

export const feetInches = (cm: number) => {
  const total = Math.round(cm / 2.54);
  return { ft: Math.floor(total / 12), in: total % 12 };
};
export const toCm = (ft: number, inches: number) => Math.round((ft * 12 + inches) * 2.54 * 10) / 10;

export const GOAL_LABEL: Record<Goal, string> = { lose: 'Lose weight', gain: 'Gain weight', maintain: 'Maintain weight' };
