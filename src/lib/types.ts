export type MealId = 'breakfast' | 'snack' | 'lunch' | 'smoothie' | 'dinner' | 'evening';
export type ChecklistId = MealId | 'workout' | 'sleep';
export type RecipeCategory = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'smoothies';
export type ThemeMode = 'auto' | 'light' | 'dark';

/** 0 = vegetarian, 1 = contains egg, 2 = contains meat or fish */
export type Diet = 0 | 1 | 2;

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
  /** Eggs in it, already added to that day's egg counter. */
  eggs?: number;
}

/** Training that burned extra calories, so that day's goal goes up. */
export interface Activity {
  id: string;
  name: string;
  minutes: number;
  calories: number;
}

export interface DayLog {
  checks: Partial<Record<ChecklistId, boolean>>;
  eggs: number;
  food: FoodEntry[];
  activities?: Activity[];
  /** Id of the daily challenge finished that day. */
  challenge?: string;
  /** How many times today's challenge was swapped. */
  swaps?: number;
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
}

export interface WeighIn {
  id: string;
  date: DateKey;
  weight: number;
}

export interface Settings {
  name: string;
  startWeight: number;
  startDate: DateKey;
  calorieGoal: number;
  proteinGoal: number;
  eggGoalWeek: number;
  eggGoalDay: number;
  weeklyGainGoal: number;
  checklist: Record<ChecklistId, boolean>;
  theme: ThemeMode;
  /** Meat-free days, 0 = Sunday .. 6 = Saturday */
  vegDays: number[];
  /** Are eggs fine on meat-free days? */
  vegEggs: boolean;
  /** Names of foods from the list that sit on top of Log food. */
  starred: string[];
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
  /** Eggs per portion, so logging it also moves the egg counter. */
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
  version: 1;
  /** Which built-in recipes/foods have been merged in. */
  seed: number;
  settings: Settings;
  days: Record<DateKey, DayLog>;
  foods: Food[];
  recipes: Recipe[];
  weighIns: WeighIn[];
  prep: PrepState;
  /** Badges already celebrated. */
  badges: string[];
  /** Vitamins were filled in on food logged before the app tracked them. */
  microsFilled?: boolean;
}
