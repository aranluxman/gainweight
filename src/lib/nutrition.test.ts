import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { cleanAi, youtubeId } from './ai';
import { nutritionFor, parseDb } from './foods';
import { burned, caloriesBurned, dayGoal, emptyDay } from './logic';
import { macroSplit, MICROS, microTotals } from './nutrients';
import { emptyPrep, PREP_MENUS, stockFridge, WHATS_IN } from './prep';
import { defaultSettings, SEED_RECIPES } from './seed';
import type { FoodEntry } from './types';

vi.mock('./cloud', () => ({ supabase: {} }));

const db = parseDb(JSON.parse(readFileSync('src/data/foods.json', 'utf8')));
const food = (name: string) => db.foods.find((f) => f.name === name)!;
const at = (id: string) => MICROS.findIndex((m) => m.id === id);
const entry = (e: Partial<FoodEntry>): FoodEntry => ({ id: 'x', meal: 'lunch', name: 'Food', calories: 100, protein: 5, ...e });

describe('vitamins', () => {
  it('has believable numbers for foods everyone knows', () => {
    expect(nutritionFor(food('Orange'), 140).micros![at('vitaminC')]).toBeGreaterThan(60);
    expect(nutritionFor(food('Whole milk'), 244).micros![at('calcium')]).toBeGreaterThan(270);
    expect(nutritionFor(food('Banana'), 118).micros![at('potassium')]).toBeGreaterThan(350);
    expect(nutritionFor(food('Boiled egg'), 150).micros![at('b12')]).toBeGreaterThan(1);
  });

  it('comes with every recipe and prep box', () => {
    for (const r of SEED_RECIPES) expect(r.micros, r.name).toHaveLength(12);
    for (const i of PREP_MENUS.flatMap((m) => m.items)) expect(i.micros, i.name).toHaveLength(12);
    expect(stockFridge(emptyPrep(), PREP_MENUS[0], '2026-12-27').fridge[0].micros).toHaveLength(12);
  });

  it('adds up a day and counts foods it knows nothing about', () => {
    const micros = MICROS.map(() => 2);
    const t = microTotals([entry({ micros }), entry({ micros }), entry({}), entry({ calories: 0 })]);
    expect(t.totals.every((v) => v === 4)).toBe(true);
    expect(t.unknown).toBe(1);
  });

  it('splits the pie to exactly 100%', () => {
    expect(macroSplit({ protein: 0, carbs: 0, fat: 0 })).toEqual([0, 0, 0]);
    for (const [protein, carbs, fat] of [[110, 340, 95], [1, 1, 1], [33, 33, 14.7], [0, 0, 5]]) expect(macroSplit({ protein, carbs, fat }).reduce((a, b) => a + b)).toBe(100);
  });
});

describe('starred foods', () => {
  it('all exist in the food list, water included', () => {
    for (const n of defaultSettings().starred) expect(food(n), n).toBeDefined();
    expect(nutritionFor(food('Water'), 500).calories).toBe(0);
  });
});

it('says what is in the smoothie', () => {
  expect(WHATS_IN['Daily Gainer smoothie pack']).toBe('Whole milk, banana, oats, peanut butter');
});

describe('training', () => {
  it('raises that day’s goal by what was burned', () => {
    const day = { ...emptyDay(), activities: [{ id: 'a', name: 'Track', minutes: 60, calories: 350 }] };
    expect(burned(day)).toBe(350);
    expect(dayGoal({ calorieGoal: 2800 }, day)).toBe(3150);
    expect(dayGoal({ calorieGoal: 2800 }, undefined)).toBe(2800);
  });
  it('works out calories from effort, time and weight', () => {
    expect(caloriesBurned(7, 60, 128.6)).toBe(350);
    expect(caloriesBurned(1, 60, 128.6)).toBe(0);
    expect(caloriesBurned(14, 9999, 400)).toBe(1500);
  });
});

describe('cleaning up AI answers', () => {
  it('survives junk and caps wild numbers', () => {
    expect(cleanAi(null)).toEqual({ foods: [], activities: [] });
    const r = cleanAi({ foods: [{ name: 'rice', calories: 1e9, protein: 'lots', meal: 'brunch', micros: { iron: -5, calcium: 26 } }, { name: '' }, 7], activities: [{ name: 'run', minutes: 30, met: 99 }, { name: 'nap', minutes: 0, met: 1 }] });
    expect(r.foods).toHaveLength(1);
    expect(r.foods[0]).toMatchObject({ name: 'Rice', calories: 4000, protein: 0, meal: undefined });
    expect(r.foods[0].micros).toHaveLength(12);
    expect(r.foods[0].micros[at('calcium')]).toBe(26);
    expect(r.activities).toEqual([{ name: 'Run', minutes: 30, met: 14 }]);
  });
});

describe('YouTube links', () => {
  it('finds the video in any kind of link', () => {
    for (const l of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s', 'https://youtu.be/dQw4w9WgXcQ?si=abc', 'youtube.com/shorts/dQw4w9WgXcQ', 'https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ', 'https://www.youtube.com/live/dQw4w9WgXcQ', ' dQw4w9WgXcQ ']) expect(youtubeId(l), l).toBe('dQw4w9WgXcQ');
  });
  it('refuses everything else', () => {
    for (const l of ['', 'pasta', 'https://vimeo.com/12345678901', 'https://evil.test/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ', 'https://youtube.com/@cook', 'https://youtu.be/short']) expect(youtubeId(l), l).toBeNull();
  });
});
