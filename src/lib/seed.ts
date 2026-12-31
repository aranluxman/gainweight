import type { Goal, MealId, Recipe, RecipeCategory, Settings } from './types';
import recipes from '../data/recipes.json';
import { todayKey } from './dates';

/** The four boxes on Home, in the order of the day. */
export const MEALS: { id: MealId; label: string; short: string; sub: string }[] = [
  { id: 'breakfast', label: 'Breakfast', short: 'Breakfast', sub: 'Protein and something filling' },
  { id: 'lunch', label: 'Lunch', short: 'Lunch', sub: 'Half the plate veg, plus protein and carbs' },
  { id: 'snack', label: 'Snack', short: 'Snack', sub: 'Fruit, nuts, yogurt or a sandwich' },
  { id: 'dinner', label: 'Dinner', short: 'Dinner', sub: 'Protein, carbs and two kinds of veg' },
];

/** The app used to have a smoothie and an evening box. What was logged there is a snack now. */
export const mealOf = (id: string): MealId => MEALS.find((m) => m.id === id)?.id ?? 'snack';

/** Meals that make a day "complete". The snack is a bonus, so skipping it never breaks a streak. */
export const MAIN_MEALS: MealId[] = ['breakfast', 'lunch', 'dinner'];

export const CATEGORIES: { id: RecipeCategory; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'smoothies', label: 'Smoothies' },
];

/** Stand-ins for anything missing from a saved profile. Onboarding fills in the real ones. */
export function defaultSettings(): Settings {
  return {
    name: '',
    gender: 'male',
    age: 18,
    ageOn: todayKey(),
    heightCm: 170,
    startWeight: 150,
    goalWeight: 150,
    startDate: todayKey(),
    goal: 'maintain',
    diet: 'none',
    vegDays: [],
    vegEggs: true,
    heardFrom: '',
    calorieGoal: 2200,
    proteinGoal: 80,
    weeklyGoal: 0,
    theme: 'auto',
    starred: ['Boiled egg', 'Whole wheat bread', 'White rice, cooked', 'Broccoli, steamed', 'Apple', 'Banana', 'Water'],
    trackers: ['weight', 'calories', 'vitamins', 'fiber'],
  };
}

export const HEARD_FROM = ['Friend or family', 'TikTok', 'Instagram', 'YouTube', 'Google search', 'School or team', 'Other'];

/** 61 easy recipes. Edit scripts/recipe-source.mjs and run `npm run data` to change them. */
export const SEED_RECIPES = recipes as unknown as Recipe[];

export interface Tip {
  id: string;
  title: string;
  body: string;
  /** Only for people with this goal */
  goal?: Goal;
}

export const FOOD_TIPS: Tip[] = [
  { id: 'scale', title: 'The scale only tells you if it’s working', body: 'Eating is what does it. Log your meals and the scale will follow.' },
  { id: 'rice', title: 'Go bigger on carbs', body: 'A bigger scoop of rice, pasta or potatoes is the easiest 200 calories you will ever add.', goal: 'gain' },
  { id: 'drink', title: 'Drink some of your calories', body: 'Milk, banana, oats and peanut butter in a blender is about 600 calories in 3 minutes.', goal: 'gain' },
  { id: 'pace-gain', title: 'Slow is the right speed', body: 'About 0.5 lb a week is healthy gain: more muscle, less fat. That’s 26 lb in a year.', goal: 'gain' },
  { id: 'full', title: 'Fill up on protein and veg first', body: 'They take longer to eat and digest, so you stay full on fewer calories.', goal: 'lose' },
  { id: 'liquid', title: 'Watch what you drink', body: 'Pop, juice and fancy coffees add up fast and barely fill you up. Water is the easy win.', goal: 'lose' },
  { id: 'pace-lose', title: 'Never skip meals to catch up', body: 'Skipping makes you overeat later. Up to 1 lb a week is steady and keeps your muscle.', goal: 'lose' },
  { id: 'steady', title: 'Steady beats perfect', body: 'One big dinner changes nothing. What you eat most days is what counts.', goal: 'maintain' },
  { id: 'colour', title: 'Eat more colours', body: 'Each colour of fruit and veg brings different vitamins. Try for three in a day.' },
  { id: 'pair', title: 'Pair the light stuff', body: 'Fruit or veg with protein or fat keeps you going longer: apple and peanut butter, carrots and hummus.' },
  { id: 'iron', title: 'Plant iron needs vitamin C', body: 'Lentils with tomato, or spinach with lemon. Vitamin C helps you absorb far more of it.' },
  { id: 'sleep', title: 'Sleep is when you recover', body: 'Teens need 8 to 10 hours, adults 7 to 9. Short nights make you hungrier the next day.' },
  { id: 'weighin', title: 'Weigh in the same way every week', body: 'Once a week, in the morning, after the bathroom and before eating. Daily numbers jump around and mean little.' },
];

export const SUPPLEMENT_TIPS: Tip[] = [
  {
    id: 'powder',
    title: 'Protein powder',
    body: 'It’s just food in powder form. Only use it if you really struggle to hit protein from meals, and if you’re under 18, ask your parents first.',
  },
  {
    id: 'creatine',
    title: 'Creatine',
    body: 'Under 18? Skip it. Adults: check with a doctor first, more so if you have kidney problems.',
  },
  {
    id: 'first',
    title: 'Real food and sleep come first',
    body: 'No supplement makes up for skipped meals and short nights.',
  },
];

export interface Quote {
  text: string;
  by?: string;
}

export const QUOTES: Quote[] = [
  { text: 'I’ve failed over and over and over again in my life. And that is why I succeed.', by: 'Michael Jordan' },
  { text: 'The scale only tells you if it’s working. The fork is what does it.' },
  { text: 'You miss 100% of the shots you don’t take.', by: 'Wayne Gretzky' },
  { text: 'Every meal is a rep. Don’t skip reps.' },
  { text: 'It’s the little details that are vital. Little things make big things happen.', by: 'John Wooden' },
  { text: 'Champions keep playing until they get it right.', by: 'Billie Jean King' },
  { text: 'You can’t out-train an empty plate.' },
  { text: 'Hard work beats talent when talent doesn’t work hard.', by: 'Tim Notke' },
  { text: 'I can accept failure, everyone fails at something. But I can’t accept not trying.', by: 'Michael Jordan' },
  { text: 'Boring and consistent beats exciting and random.' },
  { text: 'To give anything less than your best is to sacrifice the gift.', by: 'Steve Prefontaine' },
  { text: 'Eat like it’s part of practice. Because it is.' },
  { text: 'Do not let what you cannot do interfere with what you can do.', by: 'John Wooden' },
  { text: 'Success isn’t owned. It’s leased, and rent is due every day.', by: 'J.J. Watt' },
  { text: 'The triumph can’t be had without the struggle.', by: 'Wilma Rudolph' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', by: 'Will Durant' },
  { text: 'Future you is being built by today’s lunch.' },
  { text: 'I just wish people would realize that anything’s possible if you try.', by: 'Terry Fox' },
  { text: 'One bad day changes nothing. Two good weeks change everything.' },
  { text: 'I hated every minute of training, but I said, don’t quit.', by: 'Muhammad Ali' },
  { text: 'Missed a meal? Don’t quit the day. Win the next one.' },
  { text: 'Start where you are. Use what you have. Do what you can.', by: 'Arthur Ashe' },
  { text: 'Strong is a habit. You’re practising it right now.' },
];

/** Time-of-day categories for the "I'm hungry" picker. */
export function categoriesForHour(hour: number): RecipeCategory[] {
  if (hour < 10) return ['breakfast', 'smoothies'];
  if (hour < 14) return ['lunch'];
  if (hour < 17) return ['snacks', 'smoothies'];
  if (hour < 21) return ['dinner'];
  return ['snacks'];
}

/** Which meal a logged recipe lands under. */
export function mealForCategory(cat: RecipeCategory, hour: number): MealId {
  if (cat === 'smoothies') return hour < 11 ? 'breakfast' : 'snack';
  return cat === 'snacks' ? 'snack' : cat;
}

/**
 * The meal it is right now, so nobody has to pick one: breakfast in the morning, lunch around noon,
 * a snack around 4, dinner around 6. Late at night counts as a snack.
 */
export function mealForHour(hour: number): MealId {
  if (hour < 4) return 'snack';
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 17) return 'snack';
  if (hour < 21) return 'dinner';
  return 'snack';
}
export const mealNow = () => mealForHour(new Date().getHours());

/** The meal to plan for: this one, or the next one if this one is already eaten. */
export function mealAhead(now: MealId, eaten: Iterable<MealId>): MealId {
  if (!new Set(eaten).has(now)) return now;
  const i = MEALS.findIndex((m) => m.id === now);
  return MEALS[i + 1]?.id ?? 'snack';
}
