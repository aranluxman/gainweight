import { describe, expect, it } from 'vitest';
import { ageNow, calorieFloor, goalProblem, maintenance, planFor, safeGoal } from './plan';
import { goalsFor, MICROS } from './nutrients';
import { changedKeys, freshData, fromLibrary, fromRow, mergeRemote, toLibrary, toRow } from './storage';
import { defaultSettings, SEED_RECIPES } from './seed';
import { addEntry, emptyDay } from './logic';
import { defaultTrackers, trackerDay, trackerInfo, trackerWeek, weightNote, weightProgress } from './trackers';
import { mealInsight } from './insight';
import { reviewDiet, reviewText } from './review';
import type { DayLog, FoodEntry, Goal, Settings } from './types';

const TODAY = '2026-12-24';
const person = (p: Partial<Settings> = {}): Settings => ({ ...defaultSettings(), name: 'Sam', ageOn: TODAY, startDate: '2026-12-01', ...p });
const food = (f: Partial<FoodEntry> = {}): FoodEntry => ({ id: Math.random().toString(36), meal: 'lunch', name: 'Food', calories: 400, protein: 20, carbs: 40, fat: 15, micros: MICROS.map(() => 0), ...f });
const day = (...f: FoodEntry[]): DayLog => f.reduce(addEntry, emptyDay());

describe('the plan', () => {
  const teen = { gender: 'male' as const, age: 15, heightCm: 173, weight: 130 };
  const adult = { gender: 'female' as const, age: 30, heightCm: 165, weight: 170 };

  it('never cuts calories for anyone under 18', () => {
    for (const gender of ['male', 'female'] as const)
      for (let age = 13; age < 18; age++)
        for (const weight of [80, 130, 200, 300]) {
          const b = { gender, age, heightCm: 165, weight };
          const lose = planFor({ ...b, goal: 'lose' });
          expect(lose.calorieGoal).toBeGreaterThanOrEqual(Math.min(5000, maintenance(b)) - 25);
          expect(lose.weeklyGoal).toBe(0);
          expect(calorieFloor(b)).toBeGreaterThanOrEqual(1600);
        }
    expect(safeGoal('lose', 17)).toBe('maintain');
    expect(safeGoal('lose', 18)).toBe('lose');
  });

  it('gives a growing teen athlete enough', () => {
    expect(planFor({ ...teen, goal: 'gain' }).calorieGoal).toBeGreaterThan(2800);
    expect(planFor({ ...teen, goal: 'gain' }).weeklyGoal).toBe(0.5);
  });

  it('keeps adults who lose above the floor and at a pound a week or less', () => {
    const p = planFor({ ...adult, goal: 'lose' });
    expect(p.calorieGoal).toBeLessThan(maintenance(adult));
    expect(p.weeklyGoal).toBeGreaterThanOrEqual(-1);
    expect(p.weeklyGoal).toBeLessThan(0);
    expect(planFor({ gender: 'female', age: 80, heightCm: 145, weight: 90, goal: 'lose' }).calorieGoal).toBeGreaterThanOrEqual(1200);
  });

  it('refuses unhealthy or backwards goal weights', () => {
    const b = { age: 30, heightCm: 165, weight: 140 };
    expect(goalProblem({ ...b, goal: 'lose', goalWeight: 130 })).toBeNull();
    expect(goalProblem({ ...b, goal: 'lose', goalWeight: 100 })).toMatch(/healthy/);
    expect(goalProblem({ ...b, goal: 'lose', goalWeight: 150 })).toMatch(/below/);
    expect(goalProblem({ ...b, goal: 'gain', goalWeight: 130 })).toMatch(/above/);
    expect(goalProblem({ ...b, goal: 'gain', goalWeight: 300 })).toMatch(/safely/);
    expect(goalProblem({ ...b, goal: 'gain', goalWeight: NaN })).not.toBeNull();
    expect(goalProblem({ ...b, age: 15, goal: 'lose', goalWeight: 60 })).toBeNull(); // ignored: teens get no loss plan
  });

  it('counts birthdays', () => {
    expect(ageNow({ age: 15, ageOn: '2026-12-24' }, '2027-12-23')).toBe(15);
    expect(ageNow({ age: 15, ageOn: '2026-12-24' }, '2027-12-24')).toBe(16);
    expect(ageNow({ age: 15, ageOn: '2026-12-24' }, '2026-01-01')).toBe(15);
  });

  it('has a vitamin target for every age and gender', () => {
    for (const age of [13, 15, 25, 40, 60, 90]) for (const g of ['male', 'female'] as const) expect(goalsFor(g, age).every((n) => n > 0)).toBe(true);
    const iron = MICROS.findIndex((m) => m.id === 'iron');
    expect([goalsFor('male', 15)[iron], goalsFor('female', 15)[iron], goalsFor('female', 30)[iron], goalsFor('male', 30)[iron]]).toEqual([11, 15, 18, 8]);
  });
});

describe('saving to the account', () => {
  it('turns a profile into a row and back without losing anything', () => {
    const s = person({ diet: 'vegan', vegDays: [1, 4], avatar: 'u/avatar/1.jpg', goal: 'gain', heardFrom: 'TikTok', trackers: ['zinc'] });
    expect(fromRow(JSON.parse(JSON.stringify(toRow(s))))).toEqual(s);
  });

  it('only saves recipes that differ from the built-in ones', () => {
    const base = freshData(person());
    expect(toLibrary(base)).toMatchObject({ recipes: [], removed: [] });
    const mine = { ...SEED_RECIPES[0], id: 'mine', name: 'Mine', video: 'dQw4w9WgXcQ' };
    const edited = { ...SEED_RECIPES[1], name: 'Edited' };
    const lib = toLibrary({ ...base, recipes: [edited, ...SEED_RECIPES.slice(2), mine] });
    expect(lib.recipes.map((r) => r.id).sort()).toEqual([edited.id, 'mine'].sort());
    expect(lib.removed).toEqual([SEED_RECIPES[0].id]);
    const back = fromLibrary(JSON.parse(JSON.stringify(lib))).recipes;
    expect(back).toHaveLength(SEED_RECIPES.length);
    expect(back.find((r) => r.id === edited.id)!.name).toBe('Edited');
    expect(back.at(-1)).toEqual(mine);
  });

  it('knows exactly what changed', () => {
    const a = { ...freshData(person()), days: { '2026-12-23': day(food()) }, weighIns: [{ id: 'x', date: '2026-12-01', weight: 150 }] };
    expect(changedKeys(a, a)).toEqual([]);
    expect(changedKeys(a, { ...a, days: { ...a.days, [TODAY]: day(food()) } })).toEqual([`day:${TODAY}`]);
    expect(changedKeys(a, { ...a, weighIns: [] })).toEqual(['weigh:2026-12-01']);
    expect(changedKeys(a, { ...a, settings: { ...a.settings }, foods: [] })).toEqual(['profile', 'library']);
  });

  it('keeps unsent changes when the account loads, and takes everything else from it', () => {
    const local = { ...freshData(person({ name: 'Old' })), days: { [TODAY]: day(food({ name: 'Offline lunch' })), '2026-12-20': day(food({ name: 'Stale' })) }, weighIns: [] };
    const remote = { ...freshData(person({ name: 'New' })), days: { [TODAY]: emptyDay(), '2026-12-20': day(food({ name: 'Fresh' })), '2026-12-22': day(food()) }, weighIns: [{ id: 'w', date: '2026-12-10', weight: 150 }] };
    const m = mergeRemote(remote, local, [`day:${TODAY}`, 'weigh:2026-12-10']);
    expect(m.settings.name).toBe('New');
    expect(m.days[TODAY].food[0].name).toBe('Offline lunch');
    expect(m.days['2026-12-20'].food[0].name).toBe('Fresh');
    expect(Object.keys(m.days)).toHaveLength(3);
    expect(m.weighIns).toEqual([]); // deleted here, not sent yet
  });
});

describe('goals you follow', () => {
  it('starts with goals that exist, for every main goal', () => {
    for (const g of ['lose', 'gain', 'maintain'] as Goal[]) for (const id of defaultTrackers(g)) expect(trackerInfo(id), id).toBeDefined();
  });

  it('gaining means reaching calories, maintaining means landing close', () => {
    const d = day(food({ calories: 3000 }));
    expect(trackerDay('calories', d, person({ goal: 'gain', calorieGoal: 2500 })).hit).toBe(true);
    expect(trackerDay('calories', d, person({ goal: 'maintain', calorieGoal: 2500 })).hit).toBe(false);
    expect(trackerDay('calories', day(food({ calories: 2400 })), person({ goal: 'maintain', calorieGoal: 2500 })).hit).toBe(true);
  });

  it('measures vitamins against your own target', () => {
    const fiber = [30, ...MICROS.slice(1).map(() => 0)];
    expect(trackerDay('fiber', day(food({ micros: fiber })), person({ gender: 'female', age: 15 }))).toMatchObject({ value: 30, goal: 26, hit: true });
    expect(trackerDay('fiber', day(food({ micros: fiber })), person({ gender: 'male', age: 15 })).hit).toBe(false);
    expect(trackerWeek('fiber', { settings: person({ gender: 'female' }), days: { [TODAY]: day(food({ micros: fiber })) } }, TODAY).hits).toBe(1);
  });

  it('shows weight progress in the right direction', () => {
    const w = (weight: number) => [{ id: 'w', date: '2026-12-20', weight }];
    expect(weightProgress(person({ goal: 'lose', age: 30, startWeight: 200, goalWeight: 180 }), w(190)).pct).toBe(0.5);
    expect(weightProgress(person({ goal: 'gain', startWeight: 130, goalWeight: 140 }), w(125)).pct).toBe(0);
    expect(weightProgress(person({ goal: 'maintain', age: 30, startWeight: 150 }), w(152)).hit).toBe(true);
    expect(weightProgress(person({ goal: 'maintain', age: 30, startWeight: 150 }), w(160)).hit).toBe(false);
    // Teens who go up are growing.
    expect(weightProgress(person({ goal: 'lose', age: 15, startWeight: 150, goalWeight: 120 }), w(160))).toMatchObject({ goal: 'maintain', hit: true });
  });

  it('never tells a teen their weight went up, but does notice a drop', () => {
    expect(weightNote(person({ age: 15, goal: 'lose' }), 8)).toBeNull();
    expect(weightNote(person({ age: 15, goal: 'lose' }), -6)?.body).toMatch(/parent or doctor/);
    expect(weightNote(person({ age: 30, goal: 'lose' }), -8)?.title).toBe('That’s fast');
    expect(weightNote(person({ goal: 'gain' }), 0)?.title).toBe('Not moving?');
  });
});

describe('what a meal does', () => {
  it('praises protein, warns about fast carbs, and says nothing about water', () => {
    expect(mealInsight([food({ protein: 35 })], person(), 2)!.effects[0]).toMatchObject({ id: 'protein', tone: 'good' });
    const candy = mealInsight([food({ protein: 2, carbs: 80, fat: 2 })], person(), 2)!;
    expect(candy.effects.filter((e) => e.tone === 'low').map((e) => e.id)).toEqual(['protein', 'fiber']);
    expect(candy.feel[1].body).toMatch(/dip/);
    expect(mealInsight([food({ calories: 0, protein: 0, carbs: 0, fat: 0 })], person(), 2)).toBeNull();
    expect(mealInsight([], person(), 2)).toBeNull();
  });
  it('does not call fibre low when nobody measured it', () => {
    const typed = mealInsight([food({ protein: 25, carbs: 80, micros: undefined })], person(), 2)!;
    expect(typed.effects.some((e) => e.id === 'fiber')).toBe(false);
  });
  it('suggests only what fits a vegan day', () => {
    const e = mealInsight([food({ protein: 3, carbs: 80 })], person(), -1)!.effects.find((x) => x.id === 'protein')!;
    expect(e.body).toMatch(/Tofu/);
    expect(e.body).not.toMatch(/yogurt|chicken/i);
  });
});

describe('looking back over the days', () => {
  const rice = () => food({ name: 'White rice, cooked', calories: 900, protein: 15, carbs: 200, fat: 2 });
  const days = { '2026-12-22': day(rice()), '2026-12-23': day(rice()), [TODAY]: day(rice()), '2026-12-21': day(food({ calories: 100 })) };

  it('skips half-logged days, and finds gaps and too much rice', () => {
    const r = reviewDiet({ settings: person(), days }, TODAY);
    expect(r.days).toHaveLength(3);
    expect(r.low.map((x) => x.id)).toContain('fiber');
    expect(r.high.map((x) => x.id)).toEqual(expect.arrayContaining(['carbs', 'rice']));
  });
  it('sends the AI food only: no name, email or weight', () => {
    const s = person({ name: 'Zebulon', startWeight: 143.7, goalWeight: 151.3 });
    const text = reviewText({ settings: s, days }, reviewDiet({ settings: s, days }, TODAY), 2);
    expect(text).toContain('White rice, cooked x3');
    expect(text).not.toMatch(/Zebulon|143\.7|151\.3/);
  });
  it('never tells the AI a teen wants to lose weight', () => {
    const s = person({ age: 15, goal: 'lose' });
    expect(reviewText({ settings: s, days }, reviewDiet({ settings: s, days }, TODAY), 2)).toContain('Goal: Maintain weight');
  });
});
