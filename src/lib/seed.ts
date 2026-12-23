import type { ChecklistId, MealId, Recipe, RecipeCategory, Settings } from './types';
import recipes from '../data/recipes.json';
import { todayKey } from './dates';

export const MEALS: { id: MealId; label: string; short: string }[] = [
  { id: 'breakfast', label: 'Breakfast', short: 'Breakfast' },
  { id: 'snack', label: 'School Snack', short: 'Snack' },
  { id: 'lunch', label: 'Lunch', short: 'Lunch' },
  { id: 'smoothie', label: 'After Workout Smoothie', short: 'Smoothie' },
  { id: 'dinner', label: 'Dinner', short: 'Dinner' },
  { id: 'evening', label: 'Evening Snack', short: 'Evening' },
];

export const CHECKLIST: { id: ChecklistId; label: string; sub: string; vegSub?: string }[] = [
  { id: 'breakfast', label: 'Breakfast', sub: 'Eggs on toast' },
  { id: 'snack', label: 'School snack', sub: 'Something real, 300+ calories' },
  { id: 'lunch', label: 'Lunch', sub: 'Finish the whole box' },
  { id: 'smoothie', label: 'Daily Gainer smoothie', sub: 'Milk, banana, oats, peanut butter' },
  { id: 'dinner', label: 'Dinner', sub: 'Go big on rice', vegSub: 'Paneer, dal or chickpeas' },
  { id: 'evening', label: 'Evening snack', sub: 'Milk and PB toast' },
  { id: 'workout', label: 'Push ups, plank, pull ups', sub: '30 reps, 5 min, then smoothie' },
  { id: 'sleep', label: 'Slept 8+ hours', sub: 'Last night' },
];

/** Meal boxes that make a day "complete" (when they are switched on in Settings). */
export const STREAK_ITEMS: ChecklistId[] = ['breakfast', 'snack', 'lunch', 'smoothie', 'dinner'];

export const CATEGORIES: { id: RecipeCategory; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'smoothies', label: 'Smoothies' },
];

export function defaultSettings(): Settings {
  return {
    name: 'Aran',
    startWeight: 128.6,
    startDate: todayKey(),
    calorieGoal: 2800,
    proteinGoal: 110,
    eggGoalWeek: 20,
    eggGoalDay: 3,
    weeklyGainGoal: 0.5,
    checklist: {
      breakfast: true,
      snack: true,
      lunch: true,
      smoothie: true,
      dinner: true,
      evening: false,
      workout: true,
      sleep: true,
    },
    theme: 'auto',
    vegDays: [4],
    vegEggs: true,
    starred: ['Boiled egg', 'Whole wheat bread', 'White rice, cooked', 'Broccoli, steamed', 'Apple', 'Banana', 'Water'],
  };
}

/** 61 easy recipes. Edit scripts/recipe-source.mjs and run `npm run data` to change them. */
export const SEED_RECIPES = recipes as unknown as Recipe[];

/** Ids that shipped in v1. If one is missing from a v1 save, it was deleted on purpose. */
export const V1_RECIPE_IDS = new Set(SEED_RECIPES.slice(0, 19).map((r) => r.id));

/** v1's quick-add list, replaced by the searchable food database. Unchanged copies are dropped on upgrade. */
export const V1_FOODS: Record<string, [calories: number, protein: number]> = {
  egg: [78, 6], toast: [80, 4], pb: [190, 8], banana: [105, 1], milk: [150, 8], chocmilk: [210, 8], oats: [150, 5], rice: [205, 4],
  chicken: [250, 46], yogurt: [130, 17], trail: [175, 5], granola: [190, 4], apple: [95, 0], hummus: [70, 2], gogo: [60, 0], tuna: [120, 26],
  lentils: [230, 18], paneer: [265, 18], pbsandwich: [350, 13], gainer: [600, 22],
};

export interface Tip {
  id: string;
  title: string;
  body: string;
  tone?: 'orange' | 'green' | 'blue';
}

export const WHY_THIS_WORKS: Tip = {
  id: 'why',
  title: 'Why this works',
  body:
    "Workouts order the bricks. Food is the delivery truck. Push ups, sprints and pull ups tell your body to build muscle, but if the truck doesn't show up with enough calories and protein, nothing gets built. No truck, no building.",
};

export const FOOD_TIPS: Tip[] = [
  {
    id: 'scale',
    title: 'The scale only tells you if it’s working',
    body: 'Eating is what actually does it. Tick the boxes every day and the scale will follow.',
    tone: 'green',
  },
  {
    id: 'rice',
    title: 'Go big on rice',
    body: 'White rice is fine and goes down easier than brown rice. A bigger rice portion is the easiest 200 calories you will ever add.',
  },
  {
    id: 'plain',
    title: 'Never eat chicken and rice plain',
    body: 'Add sauce, veg and a little oil or butter. Tastier food means you eat more of it, and the oil adds calories for free.',
  },
  {
    id: 'pair',
    title: 'Pair the light stuff',
    body: 'Apples, carrots and broccoli are healthy but low calorie. Pair them: apple + peanut butter, carrots + hummus. Save broccoli for dinner.',
  },
  {
    id: 'gogo',
    title: 'Go Go Squeeze is an extra',
    body: 'It’s fine on top, but it’s 60 calories. It is not the real snack. Pair it with a PB sandwich or trail mix.',
  },
  {
    id: 'protein-mix',
    title: 'Eggs are great, mix it up',
    body: 'Hit your 20 eggs a week, then get the rest of your protein from chicken, Greek yogurt, milk, lentils, paneer and tuna.',
  },
  {
    id: 'smoothie',
    title: 'The smoothie is non negotiable',
    body: '600 calories in 3 minutes. Tie it to your push ups and plank: finish the plank, blend, drink.',
    tone: 'orange',
  },
  {
    id: 'sleep',
    title: 'Sleep is when you grow',
    body: 'Aim for 8 to 10 hours. Muscle gets built while you sleep, not while you lift. Busy night? Lights out at 7:20 still counts.',
    tone: 'blue',
  },
  {
    id: 'weighin',
    title: 'Weigh in the same way every week',
    body: 'Once a week, Sunday morning, after the bathroom and before eating. Daily weight jumps around and means nothing.',
  },
  {
    id: 'pace',
    title: 'Slow is the right speed',
    body: '0.5 lb a week is healthy gain: mostly muscle, not fat. That is 26 lb in a year.',
  },
];

export const SUPPLEMENT_TIPS: Tip[] = [
  {
    id: 'powder',
    title: 'Protein powder',
    body: 'It’s just food in powder form. Only use it if you really struggle to hit protein from meals, and ask your parents first.',
  },
  {
    id: 'creatine',
    title: 'Creatine',
    body: 'Skip it until you’re 18.',
  },
  {
    id: 'first',
    title: 'Real food and sleep come first',
    body: 'No supplement beats eating 5 times a day and sleeping 8+ hours.',
    tone: 'green',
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
  { text: '0.5 lb a week is 26 lb a year. Slow gains are still gains.' },
  { text: 'Champions keep playing until they get it right.', by: 'Billie Jean King' },
  { text: 'You can’t out-train an empty plate.' },
  { text: 'Hard work beats talent when talent doesn’t work hard.', by: 'Tim Notke' },
  { text: 'Nobody sprints fast on an empty tank.' },
  { text: 'I can accept failure, everyone fails at something. But I can’t accept not trying.', by: 'Michael Jordan' },
  { text: 'Boring and consistent beats exciting and random.' },
  { text: 'To give anything less than your best is to sacrifice the gift.', by: 'Steve Prefontaine' },
  { text: 'Eat like it’s part of practice. Because it is.' },
  { text: 'Do not let what you cannot do interfere with what you can do.', by: 'John Wooden' },
  { text: 'You don’t have to feel like it. You just have to start chewing.' },
  { text: 'Success isn’t owned. It’s leased, and rent is due every day.', by: 'J.J. Watt' },
  { text: 'The 200 is won in the kitchen, one plate at a time.' },
  { text: 'The triumph can’t be had without the struggle.', by: 'Wilma Rudolph' },
  { text: 'Muscle is built from leftovers: what you eat after your body has what it needs.' },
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
  switch (cat) {
    case 'breakfast':
      return 'breakfast';
    case 'lunch':
      return 'lunch';
    case 'dinner':
      return 'dinner';
    case 'smoothies':
      return 'smoothie';
    case 'snacks':
      return hour >= 19 ? 'evening' : 'snack';
  }
}

/** Best-guess meal for "now", used as the default in Add Food. */
export function mealForHour(hour: number): MealId {
  if (hour < 10) return 'breakfast';
  if (hour < 12) return 'snack';
  if (hour < 15) return 'lunch';
  if (hour < 17) return 'smoothie';
  if (hour < 20) return 'dinner';
  return 'evening';
}
