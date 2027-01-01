export type MealId = 'breakfast' | 'snack' | 'lunch' | 'dinner';
export type RecipeCategory = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'smoothies';
export type ThemeMode = 'auto' | 'light' | 'dark';

/** -1 = vegan, 0 = vegetarian, 1 = contains egg, 2 = contains meat or fish */
export type Diet = -1 | 0 | 1 | 2;
export type DietKind = 'none' | 'vegetarian' | 'vegan';
export type Gender = 'male' | 'female';
export type Goal = 'lose' | 'gain' | 'maintain';

/** YYYY-MM-DD in local time */
export type DateKey = string;

export interface Nutrition {
  calories: number;
  protein: number;
  /** Missing on entries logged before carbs and fat existed. */
  carbs?: number;
  fat?: number;
  /** Vitamins and minerals, in the order of MICROS. Missing on foods you typed in yourself. */
  micros?: number[];
}

export interface FoodEntry extends Nutrition {
  id: string;
  meal: MealId;
  name: string;
  /** e.g. "2 × 1 cup" */
  portion?: string;
  /** Eggs in it, for people who track eggs. */
  eggs?: number;
  /** The dish it's part of, e.g. "Nachos" on the guacamole. Foods with the same dish show as one. */
  dish?: string;
  /** Where its photo lives in storage. Foods from one photo share it. */
  photo?: string;
}

/** Training that burned extra calories, so that day's goal goes up. */
export interface Activity {
  id: string;
  name: string;
  minutes: number;
  calories: number;
}

export interface DayLog {
  checks: Partial<Record<MealId, boolean>>;
  food: FoodEntry[];
  activities?: Activity[];
  /** Most push-ups or pull-ups in one go, and the longest plank in seconds */
  strength?: { pushups?: number; pullups?: number; plank?: number };
  /** Extra photos added to a meal by hand. */
  photos?: Partial<Record<MealId, string[]>>;
}

/** A food you saved yourself. */
export interface Food extends Nutrition {
  id: string;
  name: string;
  diet?: Diet;
}

export interface Recipe extends Nutrition {
  id: string;
  category: RecipeCategory;
  name: string;
  prepMinutes: number;
  ingredients: string[];
  steps: string[];
  tip?: string;
  color: string;
  diet?: Diet;
  tags?: string[];
  eggs?: number;
  photo?: string;
  /** YouTube video id */
  video?: string;
  /** The website it's from */
  link?: string;
}

export interface WeighIn {
  id: string;
  date: DateKey;
  weight: number;
}

export interface Settings {
  name: string;
  gender: Gender;
  /** Age on the day in `ageOn`. Use ageNow() to get today's. */
  age: number;
  ageOn: DateKey;
  heightCm: number;
  startWeight: number;
  goalWeight: number;
  startDate: DateKey;
  goal: Goal;
  diet: DietKind;
  /** Days the diet applies to, 0 = Sunday .. 6 = Saturday */
  vegDays: number[];
  /** Are eggs fine on vegetarian days? */
  vegEggs: boolean;
  heardFrom: string;
  /** Up to 3, e.g. "Sri Lankan". Empty means they skipped it, missing means nobody asked yet. */
  background?: string[];
  /** Profile photo, in storage */
  avatar?: string;
  calorieGoal: number;
  proteinGoal: number;
  /** Pounds a week, negative when losing */
  weeklyGoal: number;
  theme: ThemeMode;
  /** Names of foods from the list that sit on top of Log food. */
  starred: string[];
  /** Goals shown on Home and Progress, in order. */
  trackers: string[];
}

/** A prepped portion waiting in the fridge. */
export interface FridgeItem extends Nutrition {
  id: string;
  name: string;
  meal: MealId;
  diet: Diet;
  left: number;
  made: DateKey;
  useBy: DateKey;
  eggs?: number;
}

export interface PrepState {
  /** Menu picked by hand for `week`; otherwise it rotates weekly. */
  menuId?: string;
  /** Sunday the current session belongs to. */
  week?: DateKey;
  bought: string[];
  steps: string[];
  /** Step id -> epoch ms when its timer ends. */
  timers: Record<string, number>;
  /** Dates of finished sessions. */
  done: DateKey[];
  fridge: FridgeItem[];
}

export interface AppData {
  settings: Settings;
  days: Record<DateKey, DayLog>;
  foods: Food[];
  recipes: Recipe[];
  weighIns: WeighIn[];
  prep: PrepState;
}
