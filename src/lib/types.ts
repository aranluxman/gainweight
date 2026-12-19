export type MealId = 'breakfast' | 'snack' | 'lunch' | 'smoothie' | 'dinner' | 'evening';
export type ChecklistId = MealId | 'workout' | 'sleep';
export type RecipeCategory = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'smoothies';

/** YYYY-MM-DD in local time */
export type DateKey = string;

export interface FoodEntry {
  id: string;
  meal: MealId;
  name: string;
  calories: number;
  protein: number;
}

export interface DayLog {
  checks: Partial<Record<ChecklistId, boolean>>;
  eggs: number;
  food: FoodEntry[];
}

export interface Food {
  id: string;
  name: string;
  calories: number;
  protein: number;
}

export interface Recipe {
  id: string;
  category: RecipeCategory;
  name: string;
  calories: number;
  protein: number;
  prepMinutes: number;
  ingredients: string[];
  steps: string[];
  tip?: string;
  color: string;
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
}

export interface AppData {
  version: 1;
  settings: Settings;
  days: Record<DateKey, DayLog>;
  foods: Food[];
  recipes: Recipe[];
  weighIns: WeighIn[];
}
