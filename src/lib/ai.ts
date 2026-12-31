/** Talks to the AI functions (functions/api) and cleans up whatever comes back. */
import type { DateKey, MealId, Recipe } from './types';
import { CATEGORIES, MEALS } from './seed';
import { supabase, type DietReport, type WeekRecap } from './cloud';
import { MICROS, tidy } from './nutrients';

export interface AiFood {
  name: string;
  /** What it's part of: "Nachos" for the guacamole on them */
  dish?: string;
  portion: string;
  meal?: MealId;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  eggs?: number;
  micros: number[];
  /** Set when the AI couldn't tell: two foods it could be, best guess first. */
  options?: AiFood[];
}
/** A food the AI suggests, with a reason. */
export interface AiIdea extends AiFood {
  why: string;
  /** How to make the order better */
  tweak?: string;
  minutes?: number;
}
export interface AiActivity {
  name: string;
  minutes: number;
  met: number;
}
export interface AiResult {
  foods: AiFood[];
  activities: AiActivity[];
}

/** Error codes the server sends, plus "offline". */
export class AiError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

const DOWN: [string, string] = ['The AI is off right now', 'It’s on our side, not yours. You can still log food by hand.'];
export const AI_ERRORS: Record<string, [title: string, body: string]> = {
  setup: DOWN,
  credit: DOWN,
  key: DOWN,
  offline: ['No internet', 'The AI needs a connection. Logging food by hand works offline.'],
  slow: ['That took too long', 'Try again in a moment.'],
  busy: ['The AI is busy', 'Wait a minute and try again.'],
  limit: ['That’s it for today', 'You’ve used today’s AI requests. You get more at midnight, Toronto time.'],
  signin: ['You’ve been signed out', 'Sign in again, then retry. What you logged is safe.'],
  onboarding: ['Still saving your profile', 'Check your internet, then try again.'],
  'too-big': ['Photo is too big', 'Try taking it again.'],
  photo: ['Couldn’t open that photo', 'Try taking a new one.'],
  video: ['Couldn’t find that video', 'Check the link, or paste the recipe text from the description.'],
  link: ['Couldn’t read that website', 'Some sites block it. Save the link anyway, or paste the recipe text.'],
  'no-menu': ['That doesn’t look like a menu', 'Try a closer, brighter photo with the dish names in it.'],
  'no-recipe': ['No recipe in there', 'Try a clearer photo, or paste the recipe text.'],
};
export const aiError = (code: string) => AI_ERRORS[code] ?? (['That didn’t work', 'Try again in a moment.'] as [string, string]);
export const codeOf = (err: unknown) => (err instanceof AiError ? err.code : 'ai');

async function post(path: string, input: unknown, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new AiError(navigator.onLine ? 'signin' : 'offline');
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` },
      body: JSON.stringify(input),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new AiError('offline');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new AiError(String(json?.error ?? 'ai'));
  return json;
}

/** Photos in one scan. The server checks the same number. */
export const MAX_PHOTOS = 3;

export const askAi = async (input: { text?: string; images?: string[]; current?: string }, signal?: AbortSignal): Promise<AiResult> => cleanAi(await post('/api/log', input, signal));

export async function askMeal(input: { meal: string; text: string; history: { role: 'user' | 'assistant'; text: string }[] }, signal?: AbortSignal): Promise<{ reply: string; foods: AiFood[] }> {
  const r = await post('/api/meal', input, signal);
  const reply = String(r.reply ?? '').trim();
  if (!reply) throw new AiError('ai');
  return { reply, foods: cleanAi(r).foods.slice(0, 6) };
}

export async function askCoach(diary: string): Promise<{ date: DateKey; report: DietReport }> {
  const r = await post('/api/coach', { diary });
  return { date: String(r.date), report: r.report as DietReport };
}

type Past = { role: 'user' | 'assistant'; text: string }[];
export async function askChat(input: { text: string; diary: string; history: Past }, signal?: AbortSignal): Promise<{ reply: string; next: string[] }> {
  const r = await post('/api/chat', input, signal);
  const reply = String(r.reply ?? '').trim();
  if (!reply) throw new AiError('ai');
  return { reply, next: (Array.isArray(r.next) ? r.next : []).map((q) => String(q).trim().slice(0, 90)).filter(Boolean).slice(0, 2) };
}

/** Same clean-up as logged food, plus the words around it. */
function ideas(v: unknown): AiIdea[] {
  return list(v).slice(0, 3).flatMap((raw): AiIdea[] => {
    const food = cleanAi({ foods: [raw] }).foods[0];
    if (!food?.calories) return [];
    const tweak = String(raw.tweak ?? '').trim().slice(0, 160);
    const minutes = Math.round(n(raw.minutes, 240));
    return [{ ...food, why: String(raw.why ?? '').trim().slice(0, 240), ...(tweak ? { tweak } : {}), ...(minutes ? { minutes } : {}) }];
  });
}
export async function askNext(now: string, signal?: AbortSignal): Promise<AiIdea[]> {
  const got = ideas((await post('/api/next', { now }, signal)).ideas);
  if (!got.length) throw new AiError('ai');
  return got;
}
export async function askMenu(input: { images: string[]; now: string }, signal?: AbortSignal): Promise<{ picks: AiIdea[]; tip: string }> {
  const r = await post('/api/menu', input, signal);
  const picks = ideas(r.picks);
  if (!picks.length) throw new AiError('no-menu');
  return { picks, tip: String(r.tip ?? '').trim().slice(0, 300) };
}
export async function askRecap(diary: string): Promise<{ week: DateKey; recap: WeekRecap }> {
  const r = await post('/api/recap', { diary });
  return { week: String(r.week), recap: r.recap as WeekRecap };
}

export type RecipeDraft = Omit<Recipe, 'id' | 'color'>;
export async function askRecipe(input: { image?: string; video?: string; link?: string; text?: string }, signal?: AbortSignal): Promise<RecipeDraft> {
  const r = await post('/api/recipe', input, signal);
  // Same clean-up as any other food: wrong types become 0, wild numbers get capped.
  const food = cleanAi({ foods: [r] }).foods[0];
  if (!food) throw new AiError('no-recipe');
  const lines = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, 40) : []);
  const { name, calories, protein, carbs, fat, micros, eggs } = food;
  return {
    name, calories, protein, carbs, fat, micros, eggs,
    category: CATEGORIES.find((c) => c.id === r.category)?.id ?? 'dinner',
    prepMinutes: Math.round(n(r.prepMinutes, 600)) || 20,
    ingredients: lines(r.ingredients),
    steps: lines(r.steps),
  };
}

/** The 11-character id in any kind of YouTube link, or null. */
export function youtubeId(link: string): string | null {
  const s = link.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:/i.test(s) ? s : `https://${s}`);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    const id = host === 'youtu.be' ? u.pathname.split('/')[1] : /^youtube(-nocookie)?\.com$/.test(host) ? (u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1]) : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
const r1 = (v: number) => Math.round(v * 10) / 10;
/** A short name with a capital. */
const label = (v: unknown) => {
  const s = String(v ?? '').trim().slice(0, 60);
  return s && s[0].toUpperCase() + s.slice(1);
};
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []);

/**
 * Calories that fit the food. Fat is the densest thing you can eat, at 9 kcal a gram, and calories come
 * from protein, carbs and fat. When the AI says much more than either allows, the lower number is right.
 */
export function saneCalories(kcal: number, grams: number, protein: number, carbs: number, fat: number): number {
  const made = protein * 4 + carbs * 4 + fat * 9;
  const cap = Math.min(grams > 0 ? grams * 9 : Infinity, made >= 20 ? made * 1.2 : Infinity);
  return Math.round(kcal > cap ? (made >= 20 ? Math.min(made, cap) : cap) : kcal);
}

/** Never trust an AI's numbers blindly: wrong types become 0 and wild values get capped. */
export function cleanAi(raw: unknown): AiResult {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const clean = (f: Record<string, unknown>): AiFood[] => {
    const name = label(f.name);
    if (!name) return [];
    const dish = label(f.dish);
    const micros = (f.micros && typeof f.micros === 'object' ? f.micros : {}) as Record<string, unknown>;
    const eggs = Math.round(n(f.eggs, 12));
    const [protein, carbs, fat] = [r1(n(f.protein, 300)), r1(n(f.carbs, 600)), r1(n(f.fat, 300))];
    return [{
      name,
      ...(dish ? { dish } : {}),
      portion: String(f.portion ?? '').trim().slice(0, 40),
      meal: MEALS.find((m) => m.id === f.meal)?.id,
      calories: saneCalories(n(f.calories, 4000), n(f.grams, 5000), protein, carbs, fat),
      protein,
      carbs,
      fat,
      ...(eggs ? { eggs } : {}),
      micros: MICROS.map((m) => tidy(n(micros[m.id], Math.max(...m.goals.flat()) * 10))),
    }];
  };
  const foods = list(o.foods).slice(0, 25).flatMap((f) =>
    clean(f).map((food): AiFood => {
      // A question needs two different answers. Anything else and the best guess stands.
      const options = list(f.options).slice(0, 2).flatMap(clean);
      return options.length === 2 && options[0].name.toLowerCase() !== options[1].name.toLowerCase() ? { ...food, options } : food;
    }),
  );
  const activities = list(o.activities).slice(0, 10).flatMap((a): AiActivity[] => {
    const name = String(a.name ?? '').trim().slice(0, 60);
    const minutes = Math.round(n(a.minutes, 360));
    return name && minutes ? [{ name: name[0].toUpperCase() + name.slice(1), minutes, met: Math.max(1, n(a.met, 14)) }] : [];
  });
  return { foods, activities };
}

/** Shrinks a photo on the phone before it's sent. Redrawing it also strips the location saved inside. */
export async function shrinkPhoto(file: Blob, max = 1024, square = false): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { naturalWidth: iw, naturalHeight: ih } = img;
    // Square: the middle of the picture. Otherwise: all of it.
    const w = square ? Math.min(iw, ih) : iw;
    const h = square ? w : ih;
    const k = Math.min(1, max / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    canvas.getContext('2d')!.drawImage(img, (iw - w) / 2, (ih - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    throw new AiError('photo');
  } finally {
    URL.revokeObjectURL(url);
  }
}
