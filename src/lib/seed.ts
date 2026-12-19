import type { ChecklistId, Food, MealId, Recipe, RecipeCategory, Settings } from './types';
import { todayKey } from './dates';

export const MEALS: { id: MealId; label: string; short: string }[] = [
  { id: 'breakfast', label: 'Breakfast', short: 'Breakfast' },
  { id: 'snack', label: 'School Snack', short: 'Snack' },
  { id: 'lunch', label: 'Lunch', short: 'Lunch' },
  { id: 'smoothie', label: 'After Workout Smoothie', short: 'Smoothie' },
  { id: 'dinner', label: 'Dinner', short: 'Dinner' },
  { id: 'evening', label: 'Evening Snack', short: 'Evening' },
];

export const CHECKLIST: { id: ChecklistId; label: string; sub?: string }[] = [
  { id: 'breakfast', label: 'Breakfast eaten', sub: 'Eggs on toast' },
  { id: 'snack', label: 'School snack eaten' },
  { id: 'lunch', label: 'Lunch eaten' },
  { id: 'smoothie', label: 'Daily Gainer smoothie', sub: 'Non negotiable · right after push ups' },
  { id: 'dinner', label: 'Dinner eaten' },
  { id: 'evening', label: 'Evening snack eaten' },
  { id: 'workout', label: '30 push ups · 5 min plank · pull ups' },
  { id: 'sleep', label: 'Slept 8+ hours last night' },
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
  };
}

const f = (id: string, name: string, calories: number, protein: number): Food => ({ id, name, calories, protein });

export const SEED_FOODS: Food[] = [
  f('egg', 'Boiled egg', 78, 6),
  f('toast', 'Whole wheat toast slice', 80, 4),
  f('pb', 'Peanut butter 2 tbsp', 190, 8),
  f('banana', 'Banana', 105, 1),
  f('milk', 'Whole milk 1 cup', 150, 8),
  f('chocmilk', 'Chocolate milk 1 cup', 210, 8),
  f('oats', 'Oats 1/2 cup dry', 150, 5),
  f('rice', 'White rice 1 cup cooked', 205, 4),
  f('chicken', 'Chicken breast 150 g cooked', 250, 46),
  f('yogurt', 'Greek yogurt 3/4 cup', 130, 17),
  f('trail', 'Trail mix 1/4 cup', 175, 5),
  f('granola', 'Granola bar', 190, 4),
  f('apple', 'Apple', 95, 0),
  f('hummus', 'Hummus 2 tbsp', 70, 2),
  f('gogo', 'Go Go Squeeze', 60, 0),
  f('tuna', 'Tuna can', 120, 26),
  f('lentils', 'Lentils 1 cup cooked', 230, 18),
  f('paneer', 'Paneer 100 g', 265, 18),
  f('pbsandwich', 'Peanut butter sandwich', 350, 13),
  f('gainer', 'Gainer smoothie (milk, banana, oats, PB)', 600, 22),
];

const GREEN = '#22C55E';
const ORANGE = '#F97316';
const BLUE = '#3B82F6';
const PURPLE = '#A855F7';
const PINK = '#EC4899';
const YELLOW = '#EAB308';
const TEAL = '#14B8A6';
const RED = '#EF4444';

/**
 * Lazy-friendly recipes: 6 ingredients max, mostly under 15 minutes,
 * built from what's already in the plan. Calories are approximate.
 */
export const SEED_RECIPES: Recipe[] = [
  // Breakfast
  {
    id: 'r-eggs-toast',
    category: 'breakfast',
    name: 'Boiled eggs on whole wheat toast',
    calories: 395,
    protein: 26,
    prepMinutes: 12,
    color: GREEN,
    ingredients: ['3 eggs', '2 slices whole wheat bread', 'Salt and pepper', 'Butter (optional, +35 cal)'],
    steps: [
      'Put eggs in a pot, cover with water, bring to a boil.',
      'Boil 9 minutes, then cool in cold water and peel.',
      'Toast the bread, slice the eggs on top, salt and pepper.',
    ],
    tip: 'Boil 9 to 12 eggs on Sunday. They keep 7 days in the fridge, so breakfast is a 2 minute job.',
  },
  {
    id: 'r-egg-wrap',
    category: 'breakfast',
    name: 'Egg and cheese wrap',
    calories: 470,
    protein: 25,
    prepMinutes: 7,
    color: BLUE,
    ingredients: ['2 eggs', '1 large tortilla', '1 slice cheese', 'Ketchup or hot sauce'],
    steps: [
      'Scramble the eggs in a hot pan with a little butter (2 min).',
      'Warm the tortilla, add cheese and eggs.',
      'Sauce, roll, eat on the way out.',
    ],
  },
  {
    id: 'r-pb-oatmeal',
    category: 'breakfast',
    name: 'Peanut butter banana oatmeal',
    calories: 540,
    protein: 22,
    prepMinutes: 4,
    color: ORANGE,
    ingredients: ['1/2 cup oats', '1 cup whole milk', '2 tbsp peanut butter', '1/2 banana', 'Honey (optional)'],
    steps: [
      'Mix oats and milk in a big bowl.',
      'Microwave 2 minutes, stir.',
      'Stir in peanut butter, slice banana on top.',
    ],
  },
  {
    id: 'r-pb-banana-toast',
    category: 'breakfast',
    name: 'PB banana toast',
    calories: 455,
    protein: 13,
    prepMinutes: 3,
    color: YELLOW,
    ingredients: ['2 slices whole wheat bread', '2 tbsp peanut butter', '1 banana'],
    steps: ['Toast the bread.', 'Spread peanut butter, slice banana on top.'],
    tip: 'Add a glass of milk for +150 cal and +8 g protein.',
  },

  // Lunch
  {
    id: 'r-chicken-rice',
    category: 'lunch',
    name: 'Chicken and rice bowl',
    calories: 700,
    protein: 54,
    prepMinutes: 10,
    color: GREEN,
    ingredients: [
      '1 1/2 cups cooked white rice',
      '150 g cooked chicken',
      '1/2 cup frozen mixed veg',
      '1 tsp oil or butter',
      'Your favourite sauce (teriyaki, butter chicken, sweet chili)',
    ],
    steps: [
      'Microwave the frozen veg 2 minutes.',
      'Warm rice and chicken together with the oil or butter.',
      'Pile it up, pour sauce over. Never eat it plain.',
    ],
    tip: 'Cook a big batch of rice and chicken once, eat it 3 days in a row.',
  },
  {
    id: 'r-tuna-sandwich',
    category: 'lunch',
    name: 'Tuna sandwich + chocolate milk',
    calories: 580,
    protein: 42,
    prepMinutes: 5,
    color: BLUE,
    ingredients: ['1 can tuna, drained', '1 tbsp mayo', '2 slices bread', '1 cup chocolate milk'],
    steps: ['Mix tuna and mayo with a fork.', 'Spread on bread, close it up.', 'Drink the chocolate milk with it.'],
  },
  {
    id: 'r-paneer-wrap',
    category: 'lunch',
    name: 'Paneer wrap',
    calories: 535,
    protein: 24,
    prepMinutes: 10,
    color: ORANGE,
    ingredients: ['100 g paneer, cubed', '1 large tortilla', '1 tsp oil', 'Onion or spinach', 'Chutney or ketchup'],
    steps: [
      'Fry paneer in oil until golden (5 min). Add a pinch of chili powder if you like.',
      'Warm the tortilla, add paneer, veg and sauce.',
      'Roll it tight.',
    ],
  },
  {
    id: 'r-egg-fried-rice',
    category: 'lunch',
    name: 'Leftover egg fried rice',
    calories: 625,
    protein: 20,
    prepMinutes: 10,
    color: YELLOW,
    ingredients: ['1 1/2 cups cold cooked rice', '2 eggs', '1 tbsp oil', '1/2 cup frozen peas', 'Soy sauce'],
    steps: [
      'Heat oil, scramble the eggs, push to the side.',
      'Add rice and peas, fry 4 minutes.',
      'Splash soy sauce, mix, done.',
    ],
    tip: 'Day-old rice fries best. Great way to use leftovers.',
  },

  // Dinner
  {
    id: 'r-butter-rice-chicken',
    category: 'dinner',
    name: 'Butter rice with chicken and broccoli',
    calories: 690,
    protein: 55,
    prepMinutes: 20,
    color: GREEN,
    ingredients: ['1 1/2 cups cooked white rice', '1 tbsp butter', '150 g chicken', '1 cup broccoli', 'Salt, garlic powder'],
    steps: [
      'Cook chicken in a pan, season with salt and garlic powder.',
      'Steam or microwave broccoli 3 minutes.',
      'Melt butter into the hot rice, serve everything together.',
    ],
    tip: 'Broccoli is low calorie, so it goes with dinner, not as a snack.',
  },
  {
    id: 'r-lentil-curry',
    category: 'dinner',
    name: 'Lentil curry with white rice',
    calories: 680,
    protein: 25,
    prepMinutes: 15,
    color: ORANGE,
    ingredients: ['1 cup cooked or canned lentils', '1 1/2 cups cooked white rice', '1 tbsp oil', '1/2 onion', '1/2 cup tomato sauce', 'Curry powder'],
    steps: [
      'Fry chopped onion in oil 3 minutes.',
      'Add curry powder, tomato sauce and lentils. Simmer 5 minutes.',
      'Serve on a big pile of rice.',
    ],
  },
  {
    id: 'r-pasta-meat',
    category: 'dinner',
    name: 'Pasta with meat sauce',
    calories: 730,
    protein: 38,
    prepMinutes: 20,
    color: RED,
    ingredients: ['2 cups cooked pasta', '100 g ground beef', '1/2 cup jarred pasta sauce', '2 tbsp parmesan'],
    steps: [
      'Boil pasta.',
      'Brown the beef, pour in sauce, simmer 5 minutes.',
      'Mix with pasta, parmesan on top.',
    ],
  },

  // Snacks
  {
    id: 'r-pb-sandwich',
    category: 'snacks',
    name: 'Peanut butter sandwich',
    calories: 350,
    protein: 13,
    prepMinutes: 2,
    color: YELLOW,
    ingredients: ['2 slices bread', '2 tbsp peanut butter', 'Honey or jam (optional)'],
    steps: ['Spread, close, pack for school.'],
  },
  {
    id: 'r-apple-pb',
    category: 'snacks',
    name: 'Apple with peanut butter',
    calories: 285,
    protein: 8,
    prepMinutes: 2,
    color: RED,
    ingredients: ['1 apple', '2 tbsp peanut butter'],
    steps: ['Slice the apple.', 'Dip in peanut butter.'],
    tip: 'An apple alone is only 95 cal. The peanut butter is what makes it a real snack.',
  },
  {
    id: 'r-carrots-hummus',
    category: 'snacks',
    name: 'Carrots with hummus + crackers',
    calories: 320,
    protein: 7,
    prepMinutes: 2,
    color: ORANGE,
    ingredients: ['1 cup baby carrots', '4 tbsp hummus', 'Handful of crackers'],
    steps: ['Scoop hummus into a container.', 'Dip carrots and crackers.'],
    tip: 'Carrots are healthy but light. Hummus and crackers bring the calories.',
  },
  {
    id: 'r-trail-mix',
    category: 'snacks',
    name: 'Trail mix (big handful)',
    calories: 350,
    protein: 10,
    prepMinutes: 1,
    color: TEAL,
    ingredients: ['1/2 cup trail mix'],
    steps: ['Pour into a bag, throw it in your backpack.'],
  },
  {
    id: 'r-yogurt-granola',
    category: 'snacks',
    name: 'Greek yogurt with granola',
    calories: 390,
    protein: 22,
    prepMinutes: 2,
    color: PINK,
    ingredients: ['3/4 cup Greek yogurt', '1/2 cup granola', '1 tbsp honey'],
    steps: ['Yogurt in a bowl, granola on top, drizzle honey.'],
  },

  // Smoothies
  {
    id: 'r-daily-gainer',
    category: 'smoothies',
    name: 'The Daily Gainer',
    calories: 600,
    protein: 22,
    prepMinutes: 3,
    color: PURPLE,
    ingredients: ['1 cup whole milk', '1 banana', '1/2 cup oats', '2 tbsp peanut butter', 'Ice (optional)'],
    steps: ['Everything in the blender.', 'Blend 45 seconds.', 'Drink right after push ups and plank.'],
    tip: 'Put the oats and peanut butter in the blender the night before. In the morning just add milk and banana and blend.',
  },
  {
    id: 'r-choc-pb',
    category: 'smoothies',
    name: 'Chocolate PB smoothie',
    calories: 580,
    protein: 20,
    prepMinutes: 3,
    color: ORANGE,
    ingredients: ['1 cup chocolate milk', '1 banana', '2 tbsp peanut butter', '1/4 cup oats', 'Ice'],
    steps: ['Everything in the blender.', 'Blend until smooth.'],
  },
  {
    id: 'r-berry-yogurt',
    category: 'smoothies',
    name: 'Berry yogurt smoothie',
    calories: 515,
    protein: 27,
    prepMinutes: 3,
    color: PINK,
    ingredients: ['1 cup whole milk', '3/4 cup Greek yogurt', '1 cup frozen berries', '1 banana', '1 tbsp honey'],
    steps: ['Everything in the blender.', 'Blend 1 minute. Frozen berries mean no ice needed.'],
  },
];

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
  { text: 'You miss 100% of the shots you don’t take.', by: 'Wayne Gretzky' },
  { text: 'To give anything less than your best is to sacrifice the gift.', by: 'Steve Prefontaine' },
  { text: 'Success isn’t owned. It’s leased, and rent is due every day.', by: 'J.J. Watt' },
  { text: 'I hated every minute of training, but I said, don’t quit. Suffer now and live the rest of your life as a champion.', by: 'Muhammad Ali' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', by: 'Will Durant' },
  { text: 'Hard work beats talent when talent doesn’t work hard.', by: 'Tim Notke' },
  { text: 'The scale only tells you if it’s working. The fork is what does it.' },
  { text: 'You can’t out-train an empty plate.' },
  { text: 'Every meal is a rep. Don’t skip reps.' },
  { text: '0.5 lb a week is 26 lb a year. Slow gains are still gains.' },
  { text: 'Nobody sprints fast on an empty tank.' },
  { text: 'Eat like it’s part of practice. Because it is.' },
  { text: 'Skinny is a habit. So is strong. Pick the one you practise.' },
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
