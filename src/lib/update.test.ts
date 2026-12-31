import { describe, expect, it } from 'vitest';
import { cleanAi, saneCalories } from './ai';
import { cleanBackgrounds } from './background';
import { coachText, lastWeek, nowText } from './context';
import { siteName } from './links';
import { emptyDay } from './logic';
import { defaultSettings, mealAhead, mealForHour, MEALS } from './seed';
import { fillSettings, fromDay, fromLibrary } from './storage';
import type { DayLog, FoodEntry, MealId } from './types';

describe('the meal for the time of day', () => {
  it.each([[6, 'breakfast'], [8, 'breakfast'], [10, 'breakfast'], [12, 'lunch'], [13, 'lunch'], [15, 'snack'], [16, 'snack'], [17, 'dinner'], [18, 'dinner'], [20, 'dinner'], [22, 'snack'], [2, 'snack']] as [number, MealId][])('%i:00 is %s', (h, meal) => {
    expect(mealForHour(h)).toBe(meal);
  });
  it('looks ahead once this meal is eaten', () => {
    expect(mealAhead('lunch', [])).toBe('lunch');
    expect(mealAhead('lunch', ['breakfast', 'lunch'])).toBe('snack');
    expect(mealAhead('snack', ['snack'])).toBe('dinner');
    expect(mealAhead('dinner', ['dinner'])).toBe('snack');
  });
  it('only has four boxes', () => {
    expect(MEALS.map((m) => m.id)).toEqual(['breakfast', 'lunch', 'snack', 'dinner']);
  });
});

describe('days from before there were four meals', () => {
  const old = {
    checks: { breakfast: true, smoothie: true, evening: false, sleep: true, workout: true },
    food: [{ id: '1', meal: 'smoothie', name: 'Shake', calories: 600, protein: 22 }, { id: '2', meal: 'evening', name: 'Toast', calories: 200, protein: 6 }, { id: '3', meal: 'lunch', name: 'Rice', calories: 300, protein: 6 }],
    photos: { smoothie: ['a'], snack: ['b'], evening: ['c'] },
  } as unknown as DayLog;
  it('keep every food, photo and tick', () => {
    const day = fromDay(old);
    expect(day.food.map((f) => [f.name, f.meal])).toEqual([['Shake', 'snack'], ['Toast', 'snack'], ['Rice', 'lunch']]);
    expect(day.checks).toEqual({ breakfast: true, snack: true });
    expect([...day.photos!.snack!].sort()).toEqual(['a', 'b', 'c']);
    // Loading it twice changes nothing more.
    expect(fromDay(day)).toEqual(day);
  });
  it('move portions in the fridge too, and drop the old switches', () => {
    expect(fromLibrary({ prep: { bought: [], steps: [], timers: {}, done: [], fridge: [{ id: 'f', name: 'Shake', meal: 'smoothie' }] } } as never).prep.fridge[0].meal).toBe('snack');
    expect(fillSettings({ checklist: { sleep: true } } as never)).not.toHaveProperty('checklist');
  });
});

describe('background', () => {
  it('keeps three clean ones and tells "skipped" from "never asked"', () => {
    expect(cleanBackgrounds(['Sri Lankan', 'sri lankan', ' Québécois ', '<script>', 'Tamil', 'Greek'])).toEqual(['Sri Lankan', 'Québécois', 'script']);
    expect(cleanBackgrounds('Tamil')).toEqual([]);
    expect(fillSettings({}).background).toBeUndefined();
    expect(fillSettings({ background: [] }).background).toEqual([]);
  });
});

describe('what comes back from the AI', () => {
  const food = { name: 'White noodles', portion: '1 cup', grams: 150, calories: 200, protein: 4, carbs: 44, fat: 1, micros: {} };
  it('asks only when there are two different answers', () => {
    const two = cleanAi({ foods: [{ ...food, options: [{ ...food, name: 'String hoppers' }, { ...food, name: 'Rice vermicelli' }] }] }).foods[0];
    expect(two.options!.map((o) => o.name)).toEqual(['String hoppers', 'Rice vermicelli']);
    expect(two.options![0]).toMatchObject({ calories: 200, portion: '1 cup' });
    for (const options of [undefined, [], [food], [food, food], 'x', [food, {}]]) expect(cleanAi({ foods: [{ ...food, options }] }).foods[0]).not.toHaveProperty('options');
  });
  it('brings calories back down to what the food can hold', () => {
    // One 28 g meatball can't be 400 kcal.
    expect(cleanAi({ foods: [{ name: 'Meatball', grams: 28, calories: 400, protein: 5, carbs: 2, fat: 4 }] }).foods[0].calories).toBe(64);
    expect(saneCalories(65, 28, 5, 2, 4)).toBe(65);
    expect(saneCalories(900, 50, 0, 0, 0)).toBe(450);
    // No weight, as from an older answer: the parts still have to add up.
    expect(saneCalories(500, 0, 10, 20, 5)).toBe(165);
    expect(saneCalories(500, 0, 0, 0, 0)).toBe(500);
  });
});

describe('what the AI is told', () => {
  const eat = (meal: MealId, name: string, calories: number): FoodEntry => ({ id: name, meal, name, calories, protein: 10, carbs: 20, fat: 5 });
  const settings = { ...defaultSettings(), name: 'Zebra', calorieGoal: 2500 };
  // 2026-12-30 is a Wednesday, so last week is Dec 21 to 27.
  const days = { '2026-12-21': { ...emptyDay(), food: [eat('lunch', 'Kottu', 900)] }, '2026-12-27': { ...emptyDay(), food: [eat('dinner', 'Pasta', 700)] }, '2026-12-30': { ...emptyDay(), food: [eat('breakfast', 'Oats', 300)] } };
  it('knows the time and what’s left, not who you are', () => {
    const t = nowText({ days, settings }, '2026-12-30', 'dinner', new Date(2026, 11, 30, 18, 5));
    expect(t).toMatch(/6:05/);
    expect(t).toContain('2200 of 2500 kcal');
    expect(t).toContain('Oats');
    expect(t + coachText({ days, settings }, '2026-12-30')).not.toContain('Zebra');
  });
  it('looks back at Monday to Sunday only', () => {
    const w = lastWeek({ days, settings }, '2026-12-30')!;
    expect([w.from, w.to]).toEqual(['2026-12-21', '2026-12-27']);
    expect(w.text).toContain('Kottu');
    expect(w.text).not.toContain('Oats');
    expect(lastWeek({ days: { '2026-12-22': days['2026-12-21'] }, settings }, '2026-12-30')).toBeNull();
  });
});

it('names the site a recipe is from', () => {
  expect(siteName('https://www.allrecipes.com/recipe/1')).toBe('allrecipes.com');
  expect(siteName('javascript:alert(1)')).toBe('');
});
