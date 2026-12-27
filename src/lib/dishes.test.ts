import { describe, expect, it, vi } from 'vitest';
import { cleanAi } from './ai';
import { dishesOf, dropPhoto, groupParts, recentDishes } from './dishes';
import { dayProgress, dayTotals, emptyDay } from './logic';
import { reviewDiet } from './review';
import { defaultSettings } from './seed';
import { METRICS, trend } from './trends';
import type { DayLog, FoodEntry } from './types';

vi.mock('./cloud', () => ({ supabase: {} }));

let n = 0;
const food = (name: string, calories: number, x: Partial<FoodEntry> = {}): FoodEntry => ({ id: `f${++n}`, meal: 'lunch', name, calories, protein: 10, ...x });
const day = (...list: FoodEntry[]): DayLog => ({ ...emptyDay(), food: list });
const nachos = () => [food('Tortilla chips', 400, { dish: 'Nachos', photo: 'n' }), food('Cheese', 200, { dish: 'Nachos', photo: 'n' }), food('Salsa', 20, { dish: 'Nachos', photo: 'n' })];

describe('dishes', () => {
  it('shows nachos once, with everything that is in them', () => {
    const list = [...nachos(), food('Cola', 140, { dish: 'Cola', photo: 'n' })];
    const [a, b] = dishesOf(list);
    expect([a.name, a.parts.length, a.times, a.photo]).toEqual(['Nachos', 3, 1, 'n']);
    // One photo, one place.
    expect([b.name, b.parts.length, b.photo]).toEqual(['Cola', 1, undefined]);
  });

  it('groups food scanned before dishes had names by its photo', () => {
    const [d] = dishesOf([food('Greek yogurt', 150, { photo: 'y' }), food('Granola', 200, { photo: 'y' }), food('Honey', 60, { photo: 'y' })]);
    expect([d.name, d.parts.length]).toEqual(['Greek yogurt and more', 3]);
  });

  it('counts the same food logged twice, without losing calories', () => {
    const list = [food('Banana', 105), food('Rice', 200), food('banana', 105)];
    const d = dishesOf(list);
    expect(d.map((x) => [x.name, x.times])).toEqual([['Banana', 2], ['Rice', 1]]);
    expect(d.flatMap((x) => x.parts).reduce((c, f) => c + f.calories, 0)).toBe(dayTotals(day(...list)).calories);
  });

  it('stays together when its photo is deleted', () => {
    const old = [food('Greek yogurt', 150, { photo: 'y' }), food('Granola', 200, { photo: 'y' })];
    const after = dropPhoto([...old, food('Tea', 5)], 'y');
    expect(after.every((f) => !f.photo)).toBe(true);
    expect(groupParts(after).map((g) => g.parts.length)).toEqual([2, 1]);
  });

  it('offers a whole dish again under Recent', () => {
    const r = recentDishes({ '2026-12-20': day(...nachos()), '2026-12-21': day(food('Banana', 105), food('Banana', 105)) });
    expect(r.map((d) => [d.name, d.parts.length])).toEqual([['Banana', 1], ['Nachos', 3]]);
  });

  it('keeps the dish name the AI gives, and does without one', () => {
    const [a, b] = cleanAi({ foods: [{ name: 'guacamole', dish: 'nachos' }, { name: 'banana', dish: ' ' }] }).foods;
    expect([a.name, a.dish, b.dish]).toEqual(['Guacamole', 'Nachos', undefined]);
    expect(cleanAi({ foods: [{ name: 'egg' }] }).foods[0]).not.toHaveProperty('dish');
  });

  it('still spots fast food when a burger is split into parts, once per burger', () => {
    const burger = () => day(...['Bun', 'Beef patty', 'Cheese'].map((x) => food(x, 300, { dish: 'Burger' })));
    const days = { '2026-12-20': burger(), '2026-12-21': burger(), '2026-12-22': day(food('Salad', 900)) };
    const settings = { ...defaultSettings(), ageOn: '2026-01-01' };
    expect(reviewDiet({ days, settings }, '2026-12-21').high.map((h) => h.id)).toContain('fast');
    expect(reviewDiet({ days, settings }, '2026-12-22').high.map((h) => h.id)).not.toContain('fast');
  });
});

describe('calendar rings', () => {
  it('follow calories, so 160 left of 2,800 is 94% and not half', () => {
    const d = { ...day(food('Eggs', 740), food('Curry', 1900)), checks: { breakfast: true } };
    expect(dayProgress({ calorieGoal: 2800 }, d)).toBeCloseTo(0.943, 3);
    expect(dayProgress({ calorieGoal: 2800 }, { ...d, activities: [{ id: 'a', name: 'Run', minutes: 30, calories: 300 }] })).toBeCloseTo(2640 / 3100, 3);
    expect(dayProgress({ calorieGoal: 2000 }, d)).toBe(1);
    expect(dayProgress({ calorieGoal: 2800 }, undefined)).toBe(0);
  });
});

describe('trends', () => {
  const settings = { ...defaultSettings(), goal: 'gain' as const, calorieGoal: 2000, proteinGoal: 10 };
  const TODAY = '2026-12-27';
  const days = {
    '2026-12-19': day(food('A', 1000)), '2026-12-18': day(food('A', 1400)),
    '2026-12-24': day(food('A', 2200)), '2026-12-25': { ...day(food('A', 1800)), activities: [{ id: 'a', name: 'Track', minutes: 60, calories: 300 }] },
    [TODAY]: day(food('A', 300)),
  };
  it('averages finished days you logged, not empty ones or the one still going', () => {
    const t = trend('calories', { days, settings }, TODAY, 7);
    expect([t.days.length, t.figure, t.counted, t.hits, t.change]).toEqual([7, 2000, 2, 1, 800]);
    // Training raised that day's goal.
    expect(t.days.find((d) => d.date === '2026-12-25')!.goal).toBe(2300);
  });
  it('adds training up', () => {
    const t = trend('training', { days, settings }, TODAY, 30);
    expect([t.figure, t.hits, t.unit]).toEqual([60, 1, 'min']);
  });
  it('has nothing to say without data, for any metric', () => {
    for (const m of METRICS) {
      const t = trend(m.id, { days: {}, settings }, TODAY, 30);
      expect([t.figure, t.change, t.hits], m.id).toEqual([null, null, 0]);
    }
  });
});
