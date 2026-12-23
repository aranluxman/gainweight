import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { challengeFor, CHALLENGES } from './challenges';
import { guessDiet, isVegDay, maxDiet } from './diet';
import { nutritionFor, parseDb, searchFoods } from './foods';
import { badges, bestStreak, dayXp, levelFor, totalXp, XP } from './game';
import { addEntry, emptyDay, macroGoals, recentFoods, removeEntry } from './logic';
import { MICROS } from './nutrients';
import { emptyPrep, inFridge, menuFor, PREP_MENUS, prepSunday, stockFridge } from './prep';
import { defaultSettings, SEED_RECIPES } from './seed';
import { exportJSON, importJSON, freshData, loadData, setStorageAdapter } from './storage';
import type { DayLog } from './types';

const db = parseDb(JSON.parse(readFileSync('src/data/foods.json', 'utf8')));
const settings = { ...defaultSettings(), startDate: '2026-11-01' };
const THU = '2026-12-24';
const FRI = '2026-12-25';
const SUN = '2026-12-27';
const full = (extra: Partial<DayLog> = {}): DayLog => ({
  checks: { breakfast: true, snack: true, lunch: true, smoothie: true, dinner: true }, eggs: 0, food: [], ...extra,
});

describe('food database', () => {
  it('has a few thousand foods with sane numbers', () => {
    expect(db.foods.length).toBeGreaterThan(4000);
    for (const f of db.foods) {
      if (f.name !== 'Water') expect(f.per100[0]).toBeGreaterThan(0);
      expect(f.micros).toHaveLength(MICROS.length);
      expect(f.per100[0]).toBeLessThanOrEqual(902);
      expect(f.portions.length).toBeGreaterThan(0);
    }
    expect(new Set(db.foods.map((f) => f.name.toLowerCase())).size).toBe(db.foods.length);
  });

  it.each([
    ['boiled egg', 'Boiled egg'], ['eggs', 'egg'], ['rice', 'White rice, cooked'], ['pb', 'Peanut butter'], ['banana', 'Banana'],
    ['chicken breast', 'Chicken breast, cooked'], ['daal', 'Dal'], ['chapati', 'Roti (chapati)'], ['kd', 'Mac and cheese'], ['pizza', 'Cheese pizza'],
    ['chickpeas', 'Chickpeas, canned'], ['brocolli', 'Broccoli, steamed'], ['milk', 'Whole milk'], ['pasta', 'Pasta, cooked'], ['big mac', 'Big Mac'],
  ])('search "%s" puts "%s" first', (q, want) => {
    expect(searchFoods(db, q)[0].name.toLowerCase()).toContain(want.toLowerCase());
  });

  it('hides meat (and egg if asked) on meat-free searches', () => {
    expect(searchFoods(db, 'curry', { maxDiet: 1 }).every((f) => f.diet < 2)).toBe(true);
    expect(searchFoods(db, 'chicken', { maxDiet: 1 }).some((f) => /chicken breast/i.test(f.name))).toBe(false);
    expect(searchFoods(db, 'egg', { maxDiet: 0 }).some((f) => /boiled egg/i.test(f.name))).toBe(false);
  });

  it('scales nutrition by weight', () => {
    expect(nutritionFor({ per100: [200, 10, 20, 5] }, 150)).toEqual({ calories: 300, protein: 15, carbs: 30, fat: 7.5 });
  });
});

describe('veggie Thursday', () => {
  it('knows which day it is', () => {
    expect(isVegDay(settings, THU)).toBe(true);
    expect(isVegDay(settings, FRI)).toBe(false);
    expect(maxDiet(settings, THU)).toBe(1);
    expect(maxDiet({ ...settings, vegEggs: false }, THU)).toBe(0);
  });

  it('never gives a meat challenge on a Thursday, for a whole year', () => {
    for (let w = 0; w < 52; w++) {
      const d = new Date(2026, 0, 1 + w * 7);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      for (let swaps = 0; swaps < 30; swaps++) expect(challengeFor(key, settings, { swaps }).diet).toBeLessThan(2);
    }
    expect(CHALLENGES.some((c) => c.diet === 2)).toBe(true);
  });

  it('has meat-free recipes for every meal, and every prep menu packs a meat-free box', () => {
    for (const cat of ['breakfast', 'lunch', 'dinner', 'snacks', 'smoothies'])
      expect(SEED_RECIPES.filter((r) => r.category === cat && r.diet === 0).length).toBeGreaterThanOrEqual(3);
    for (const m of PREP_MENUS) expect(m.items.some((i) => i.for === 'veg' && i.diet === 0)).toBe(true);
  });

  it('flags every built-in meat recipe by its own ingredients', () => {
    for (const r of SEED_RECIPES) if (guessDiet(r.name, ...r.ingredients) === 2 && r.id !== 'r-chicken-rice') expect(r.diet, r.name).toBe(2);
  });

  it('guesses the diet of recipes you type in', () => {
    expect(guessDiet('Butter chicken')).toBe(2);
    expect(guessDiet('Egg wrap', '2 eggs')).toBe(1);
    expect(guessDiet('Eggplant curry')).toBe(0);
    expect(guessDiet('Kidney beans, meatless')).toBe(0);
  });
});

describe('XP, levels, badges', () => {
  it('adds up a day and takes it back when un-ticked', () => {
    const base = 4 * XP.meal + XP.smoothie;
    expect(dayXp(full(), settings)).toBe(base + XP.day);
    expect(dayXp(full({ checks: { breakfast: true, snack: true, lunch: true, smoothie: true } }), settings)).toBe(base - XP.meal);
  });

  it('does not reward going past the goal', () => {
    const eat = (calories: number) => full({ food: [{ id: '1', meal: 'lunch', name: 'x', calories, protein: 0 }] });
    expect(dayXp(eat(2800), settings)).toBe(dayXp(eat(9000), settings));
    expect(dayXp(full({ eggs: 3 }), settings)).toBe(dayXp(full({ eggs: 20 }), settings));
  });

  it('counts one weigh-in per week', () => {
    const w = (date: string) => ({ id: date, date, weight: 129 });
    const xp = totalXp({ days: {}, settings, prep: emptyPrep(), weighIns: [w('2026-12-21'), w('2026-12-23'), w('2026-12-27'), w('2026-12-28')] });
    expect(xp).toBe(2 * XP.weighIn);
  });

  it('levels up at the right XP', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, need: 150 });
    expect(levelFor(149).level).toBe(1);
    expect(levelFor(150)).toMatchObject({ level: 2, into: 0, need: 200 });
  });

  it('finds the best streak even if it is over', () => {
    const days = { '2026-12-01': full(), '2026-12-02': full(), '2026-12-03': full(), '2026-12-05': full() };
    expect(bestStreak(days, settings)).toBe(3);
    const b = badges({ days, settings, weighIns: [], prep: emptyPrep() });
    expect(b.find((x) => x.id === 'streak-3')?.earned).toBe(true);
    expect(b.find((x) => x.id === 'streak-7')).toMatchObject({ earned: false, value: 3 });
  });
});

describe('meal prep', () => {
  it('points at this Sunday and rotates menus weekly', () => {
    expect(prepSunday(SUN)).toBe(SUN);
    expect(prepSunday(THU)).toBe(SUN);
    const next = menuFor(emptyPrep(), '2027-01-03');
    expect(menuFor(emptyPrep(), SUN).id).not.toBe(next.id);
    expect(menuFor({ ...emptyPrep(), week: SUN, menuId: 'lazy' }, SUN).id).toBe('lazy');
  });

  it('stocks the fridge through Thursday, then clears it', () => {
    const p = stockFridge(emptyPrep(), PREP_MENUS[0], SUN);
    expect(inFridge(p, '2026-12-31').map((f) => f.name)).toContain('Chickpea curry rice bowl');
    expect(inFridge(p, '2027-01-01').some((f) => f.meal === 'lunch')).toBe(false);
    expect(stockFridge(p, PREP_MENUS[0], SUN).done).toHaveLength(1);
  });
});

describe('macro goals', () => {
  it('adds back up to the calorie goal', () => {
    const m = macroGoals({ calorieGoal: 2800, proteinGoal: 110 });
    expect(Math.abs(m.protein * 4 + m.carbs * 4 + m.fat * 9 - 2800)).toBeLessThan(40);
  });
});

describe('upgrading a v1 save', () => {
  let text: string | null = null;
  beforeEach(() => setStorageAdapter({ read: () => text, write: (v) => void (text = v), clear: () => void (text = null) }));

  const v1 = () => {
    const { seed: _s, prep: _p, badges: _b, ...rest } = freshData();
    const { theme: _t, vegDays: _v, vegEggs: _e, ...oldSettings } = rest.settings;
    const strip = SEED_RECIPES.slice(0, 19).map(({ carbs: _c, fat: _f, diet: _d, tags: _g, ...r }) => r);
    return {
      ...rest,
      settings: { ...oldSettings, name: 'Test', calorieGoal: 2900 },
      days: { '2026-12-20': full({ eggs: 2, food: [{ id: 'a', meal: 'lunch', name: 'Rice', calories: 205, protein: 4 }] }) },
      weighIns: [{ id: 'w', date: '2026-12-20', weight: 129 }],
      foods: [{ id: 'egg', name: 'Boiled egg', calories: 78, protein: 6 }, { id: 'banana', name: 'Huge banana', calories: 140, protein: 2 }, { id: 'mine', name: 'Amma’s sambar', calories: 180, protein: 8 }],
      recipes: [...strip.filter((r) => r.id !== 'r-trail-mix'), { ...strip[0], id: 'custom', name: 'My toast' }],
    };
  };

  it('keeps everything you logged and adds the new stuff once', () => {
    text = JSON.stringify(v1());
    const d = loadData();
    expect(d.settings).toMatchObject({ name: 'Test', calorieGoal: 2900, theme: 'auto', vegDays: [4], vegEggs: true });
    expect(d.days['2026-12-20'].food[0].name).toBe('Rice');
    expect(d.weighIns).toHaveLength(1);
    expect(d.foods.map((f) => f.id)).toEqual(['banana', 'mine']);
    const ids = d.recipes.map((r) => r.id);
    expect(ids).toContain('custom');
    expect(ids).toContain('r-one-pot-pasta');
    expect(ids).not.toContain('r-trail-mix'); // deleted in v1, stays deleted
    expect(d.recipes.find((r) => r.id === 'r-pasta-meat')).toMatchObject({ diet: 2, calories: 730 });
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('does not bring back a new recipe you delete later', () => {
    text = JSON.stringify(v1());
    const d = loadData();
    const again = importJSON(exportJSON({ ...d, recipes: d.recipes.filter((r) => r.id !== 'r-one-pot-pasta') }));
    expect(again.recipes.some((r) => r.id === 'r-one-pot-pasta')).toBe(false);
  });
});

describe('logging food', () => {
  const rice = { id: 'r', meal: 'lunch' as const, name: 'Rice', calories: 150, protein: 3 };
  it('ticks a meal once it is a real one, not for a tiny snack', () => {
    const small = addEntry(emptyDay(), rice);
    expect(small.checks.lunch).toBeFalsy();
    expect(addEntry(small, { ...rice, id: 'r2' }).checks.lunch).toBe(true);
  });
  it('moves the egg counter both ways', () => {
    const d = addEntry(emptyDay(), { ...rice, id: 'e', name: 'Boiled egg', eggs: 3 });
    expect(d.eggs).toBe(3);
    expect(removeEntry(d, 'e').eggs).toBe(0);
  });
  it('lists recent foods newest first without repeats', () => {
    const days = { '2026-12-01': addEntry(emptyDay(), rice), '2026-12-02': addEntry(addEntry(emptyDay(), { ...rice, id: 'x' }), { ...rice, id: 'y', name: 'Milk' }) };
    expect(recentFoods(days).map((f) => f.name)).toEqual(['Milk', 'Rice']);
  });
});
