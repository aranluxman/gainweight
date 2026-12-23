import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestPost } from '../../functions/api/log';
import { cleanAi } from './ai';
import { fillMicros, nutritionFor, parseDb } from './foods';
import { burned, caloriesBurned, dayGoal, emptyDay } from './logic';
import { macroSplit, MICROS, microTotals } from './nutrients';
import { PREP_MENUS, stockFridge, WHATS_IN } from './prep';
import { defaultSettings, SEED_RECIPES } from './seed';
import { freshData, loadData, setStorageAdapter } from './storage';
import type { FoodEntry } from './types';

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
    expect(stockFridge(freshData().prep, PREP_MENUS[0], '2026-12-27').fridge[0].micros).toHaveLength(12);
  });

  it('adds up a day and counts foods it knows nothing about', () => {
    const micros = MICROS.map(() => 2);
    const t = microTotals([entry({ micros }), entry({ micros }), entry({}), entry({ calories: 0 })]);
    expect(t.totals.every((v) => v === 4)).toBe(true);
    expect(t.unknown).toBe(1);
  });

  it('fills in food logged before vitamins were tracked, and leaves the rest alone', () => {
    const milk = food('Whole milk');
    const kcal = nutritionFor(milk, 244).calories;
    const out = fillMicros({ d: { ...emptyDay(), food: [entry({ name: 'Whole milk', calories: kcal }), entry({ name: 'Home curry' }), entry({ name: 'Water', calories: 0 })] } }, db).d.food;
    expect(out[0].micros![at('calcium')]).toBeCloseTo(nutritionFor(milk, 244).micros![at('calcium')], -1);
    expect(out[1].micros).toBeUndefined();
    expect(out[2].micros).toBeUndefined();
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

describe('upgrading a v2 save', () => {
  let text: string | null = null;
  beforeEach(() => setStorageAdapter({ read: () => text, write: (v) => void (text = v), clear: () => void (text = null) }));
  it('adds vitamins and stars, keeps deleted recipes deleted', () => {
    const now = freshData();
    const { starred: _s, ...settings } = now.settings;
    const { micros: _m, ...gone } = SEED_RECIPES[30];
    const { micros: _n, ...box } = PREP_MENUS[0].items[0];
    text = JSON.stringify({
      ...now, seed: 2, microsFilled: undefined, settings: { ...settings, calorieGoal: 3000 },
      recipes: now.recipes.filter((r) => r.id !== gone.id).map(({ micros: _x, ...r }) => r),
      days: { '2026-12-22': { checks: { lunch: true }, eggs: 2, food: [entry({ name: SEED_RECIPES[1].name, calories: SEED_RECIPES[1].calories })] } },
      prep: { ...now.prep, fridge: [{ ...box, left: 2, made: '2026-12-20', useBy: '2026-12-24' }] },
    });
    const d = loadData();
    expect(d.settings).toMatchObject({ calorieGoal: 3000, starred: defaultSettings().starred });
    expect(d.recipes).toHaveLength(SEED_RECIPES.length - 1);
    expect(d.recipes.every((r) => r.micros?.length === 12)).toBe(true);
    expect(d.days['2026-12-22']).toMatchObject({ checks: { lunch: true }, eggs: 2 });
    expect(d.days['2026-12-22'].food[0].micros).toHaveLength(12);
    expect(d.prep.fridge[0]).toMatchObject({ left: 2, micros: PREP_MENUS[0].items[0].micros });
    expect(d.microsFilled).toBe(false);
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

describe('POST /api/log', () => {
  const env = { OPENAI_API_KEY: 'sk-test', APP_CODE: 'sprint-code-1' };
  const ask = (body: unknown, code = env.APP_CODE, e: object = env) =>
    onRequestPost({ request: new Request('https://x.test/api/log', { method: 'POST', headers: { 'x-app-code': encodeURIComponent(code) }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env: e });
  const answer = (value: unknown, status = 'completed') =>
    Response.json({ status, output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });
  const openai = vi.fn();
  beforeEach(() => {
    openai.mockReset();
    vi.stubGlobal('fetch', openai);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());
  const error = async (r: Response) => [r.status, ((await r.json()) as { error: string }).error];

  it('stays shut until both secrets exist, and to anyone without the code', async () => {
    expect(await error(await ask({ text: 'eggs' }, 'x', {}))).toEqual([503, 'setup']);
    expect(await error(await ask({ text: 'eggs' }, '', { OPENAI_API_KEY: 'sk-test' }))).toEqual([503, 'setup-code']);
    expect(await error(await ask({ text: 'eggs' }, env.APP_CODE, { APP_CODE: env.APP_CODE }))).toEqual([503, 'setup-key']);
    expect(await error(await ask({ text: 'eggs' }, 'short', { ...env, APP_CODE: 'short' }))).toEqual([503, 'setup-short']);
    expect(await error(await ask({ text: 'eggs' }, 'sprint-code-2'))).toEqual([401, 'code']);
    expect(await error(await ask({ text: 'eggs' }, ''))).toEqual([401, 'code']);
    expect(openai).not.toHaveBeenCalled();
  });

  it('rejects empty, broken and non-photo input before spending anything', async () => {
    for (const b of ['{oops', 'null', {}, { text: '  ' }, { image: 'https://evil.test/a.jpg' }, { image: 'data:text/html;base64,AAAA' }]) expect((await ask(b)).status, JSON.stringify(b)).toBe(400);
    expect((await ask({ text: 'a', image: 'x'.repeat(3_100_000) })).status).toBe(413);
    expect(openai).not.toHaveBeenCalled();
  });

  it('sends text and photo in the right shape and returns the list', async () => {
    openai.mockImplementation(async () => answer({ foods: [], activities: [] }));
    const res = await ask({ text: 'with paneer', image: 'data:image/jpeg;base64,/9j/AA==' });
    expect(await res.json()).toEqual({ foods: [], activities: [] });
    const [url, init] = openai.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(init.headers.authorization).toBe('Bearer sk-test');
    const body = JSON.parse(init.body);
    expect(body.store).toBe(false);
    expect(body.input[0].content[0]).toEqual({ type: 'input_image', image_url: 'data:image/jpeg;base64,/9j/AA==' });
    expect(body.input[0].content[1].text).toContain('with paneer');
    // Strict mode needs every key required and nothing extra, at every level.
    const walk = (s: { type?: string; properties?: Record<string, never>; required?: string[]; additionalProperties?: boolean; items?: never }) => {
      if (s.type === 'object') {
        expect(s.additionalProperties).toBe(false);
        expect(s.required).toEqual(Object.keys(s.properties!));
        Object.values(s.properties!).forEach(walk);
      }
      if (s.items) walk(s.items);
    };
    walk(body.text.format.schema);
  });

  it('turns OpenAI trouble into something the app can explain, without leaking details', async () => {
    const cases: [Response | Error, string][] = [
      [Response.json({ error: { message: 'bad key sk-test' } }, { status: 401 }), 'key'],
      [Response.json({ error: { code: 'insufficient_quota' } }, { status: 429 }), 'credit'],
      [Response.json({ error: { code: 'rate_limit_exceeded' } }, { status: 429 }), 'busy'],
      [new Response('oops', { status: 500 }), 'ai'],
      [answer({}, 'incomplete'), 'ai'],
      [new Error('timeout'), 'slow'],
    ];
    for (const [r, want] of cases) {
      openai.mockImplementationOnce(async () => {
        if (r instanceof Error) throw r;
        return r;
      });
      expect((await error(await ask({ text: 'eggs' })))[1]).toBe(want);
    }
  });
});
