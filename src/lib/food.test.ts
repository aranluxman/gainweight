import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACKGROUNDS, kitchensOf } from './background';
import { dietOf, guessDiet, isVegDay, maxDiet } from './diet';
import { nutritionFor, parseDb, searchFoods } from './foods';
import { recentDishes } from './dishes';
import { addEntry, emptyDay, macroGoals, removeEntry } from './logic';
import { MICROS } from './nutrients';
import { emptyPrep, inFridge, menuFor, PREP_MENUS, prepSunday, stockFridge } from './prep';
import { defaultSettings, SEED_RECIPES } from './seed';

const db = parseDb(JSON.parse(readFileSync('src/data/foods.json', 'utf8')));
const settings = { ...defaultSettings(), diet: 'vegetarian' as const, vegDays: [4] };
const THU = '2026-12-24';
const FRI = '2026-12-25';
const SUN = '2026-12-27';

describe('food database', () => {
  it('has over 10,000 foods with sane numbers', () => {
    expect(db.foods.length).toBeGreaterThan(10_000);
    for (const f of db.foods) {
      if (f.name !== 'Water') expect(f.per100[0]).toBeGreaterThan(0);
      if (f.micros) expect(f.micros).toHaveLength(MICROS.length);
      else expect(f.score, f.name).toBe(2);
      expect(f.per100[0]).toBeLessThanOrEqual(902);
      expect(f.portions.length).toBeGreaterThan(0);
    }
    expect(new Set(db.foods.map((f) => f.name.toLowerCase())).size).toBe(db.foods.length);
  });

  it.each([
    ['boiled egg', 'Boiled egg'], ['eggs', 'egg'], ['rice', 'White rice, cooked'], ['pb', 'Peanut butter'], ['banana', 'Banana'],
    ['chicken breast', 'Chicken breast, cooked'], ['daal', 'Dal'], ['chapati', 'Roti (chapati)'], ['kd', 'Mac and cheese'], ['pizza', 'Cheese pizza'],
    ['chickpeas', 'Chickpeas, canned'], ['brocolli', 'Broccoli, steamed'], ['milk', 'Whole milk'], ['pasta', 'Pasta, cooked'], ['big mac', 'Big Mac'],
    ['idiyappam', 'String hoppers'], ['idiappam', 'String hoppers'], ['kothu', 'Kottu roti'], ['jollof', 'Jollof rice'], ['perogies', 'Pierogi'], ['meatball', 'meatball'],
  ])('search "%s" puts "%s" first', (q, want) => {
    expect(searchFoods(db, q)[0].name.toLowerCase()).toContain(want.toLowerCase());
  });

  it('hides meat (and egg if asked) on meat-free searches', () => {
    expect(searchFoods(db, 'curry', { maxDiet: 1 }).every((f) => f.diet < 2)).toBe(true);
    expect(searchFoods(db, 'chicken', { maxDiet: 1 }).some((f) => /chicken breast/i.test(f.name))).toBe(false);
    expect(searchFoods(db, 'egg', { maxDiet: 0 }).some((f) => /boiled egg/i.test(f.name))).toBe(false);
  });

  it('one meatball is one meatball', () => {
    const f = db.foods.find((x) => x.name === 'Beef meatball')!;
    expect(f.portions[0][0]).toBe('1 meatball');
    const kcal = nutritionFor(f, f.portions[0][1]).calories;
    expect(kcal).toBeGreaterThan(45);
    expect(kcal).toBeLessThan(85);
  });

  it('puts your own kitchen first', () => {
    const top = (q: string, ...from: string[]) => searchFoods(db, q, { kitchens: kitchensOf(from) }).slice(0, 12).map((f) => f.name).join(' | ');
    expect(top('', 'Sri Lankan')).toContain('String hoppers');
    expect(top('', 'Italian')).not.toContain('String hoppers');
    expect(searchFoods(db, 'vermicelli', { kitchens: kitchensOf(['Chinese']) })[0].name).toContain('Rice vermicelli');
    expect(searchFoods(db, 'boiled egg', { kitchens: kitchensOf(['Sri Lankan']) })[0].name).toBe('Boiled egg');
  });

  it('tags every home dish with a kitchen the app knows', () => {
    const known = new Set(BACKGROUNDS.flatMap(([, k]) => k.split(' ')));
    const used = new Set(db.foods.flatMap((f) => f.kitchens ?? []));
    for (const k of used) expect(known.has(k), k).toBe(true);
    for (const k of known) expect(used.has(k), k).toBe(true);
  });

  it('keeps milk sweets out of vegan days', () => {
    for (const n of ['Rasmalai', 'Gulab jamun', 'Labneh', 'Dal makhani']) expect(db.foods.find((f) => f.name.startsWith(n))!.diet, n).toBeGreaterThanOrEqual(0);
  });

  it('scales nutrition by weight', () => {
    expect(nutritionFor({ per100: [200, 10, 20, 5] }, 150)).toEqual({ calories: 300, protein: 15, carbs: 30, fat: 7.5 });
  });
});

describe('vegetarian and vegan days', () => {
  it('knows which day it is', () => {
    expect(isVegDay(settings, THU)).toBe(true);
    expect(isVegDay(settings, FRI)).toBe(false);
    expect(maxDiet(settings, THU)).toBe(1);
    expect(maxDiet({ ...settings, vegEggs: false }, THU)).toBe(0);
    expect(maxDiet({ ...settings, diet: 'vegan' }, THU)).toBe(-1);
    expect(maxDiet({ ...settings, diet: 'vegan' }, FRI)).toBe(2);
    expect(maxDiet({ ...settings, diet: 'none' }, THU)).toBe(2);
  });

  it('keeps dairy, honey and baked goods off vegan days, and plant versions on', () => {
    for (const n of ['Greek yogurt', 'Cheddar cheese', 'Butter', 'Milk chocolate', 'Honey', 'Pancakes']) expect(guessDiet(n), n).toBe(0);
    for (const n of ['Almond milk', 'Peanut butter', 'Oat milk', 'Butternut squash', 'Tofu stir fry', 'Dal']) expect(guessDiet(n), n).toBe(-1);
    expect(dietOf({ name: 'Smoothie', diet: 0, ingredients: ['1 cup whole milk'] })).toBe(0);
    const vegan = searchFoods(db, 'milk', { maxDiet: -1 });
    expect(vegan.length).toBeGreaterThan(0);
    expect(vegan.some((f) => /whole milk|goat/i.test(f.name))).toBe(false);
    expect(db.foods.filter((f) => f.diet === -1).some((f) => db.groups[f.group] === 'Dairy & eggs')).toBe(false);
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
    expect(guessDiet('Eggplant curry')).toBe(-1);
    expect(guessDiet('Kidney beans, meatless')).toBe(-1);
    expect(guessDiet('Bone broth')).toBe(2);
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

describe('logging food', () => {
  const rice = { id: 'r', meal: 'lunch' as const, name: 'Rice', calories: 150, protein: 3 };
  it('ticks a meal once it is a real one, not for a tiny snack', () => {
    const small = addEntry(emptyDay(), rice);
    expect(small.checks.lunch).toBeFalsy();
    expect(addEntry(small, { ...rice, id: 'r2' }).checks.lunch).toBe(true);
  });
  it('takes food off again', () => {
    expect(removeEntry(addEntry(emptyDay(), rice), 'r').food).toHaveLength(0);
  });
  it('lists recent foods newest first without repeats', () => {
    const days = { '2026-12-01': addEntry(emptyDay(), rice), '2026-12-02': addEntry(addEntry(emptyDay(), { ...rice, id: 'x' }), { ...rice, id: 'y', name: 'Milk' }) };
    expect(recentDishes(days).map((f) => f.name)).toEqual(['Milk', 'Rice']);
  });
});
