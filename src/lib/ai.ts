/** Talks to /api/log (functions/api/log.ts) and cleans up whatever comes back. */
import type { MealId } from './types';
import { MEALS } from './seed';
import { MICROS, tidy } from './nutrients';
import { appCode } from './storage';

export interface AiFood {
  name: string;
  portion: string;
  meal?: MealId;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  eggs?: number;
  micros: number[];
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

export const AI_ERRORS: Record<string, [title: string, body: string]> = {
  setup: ['AI isn’t switched on yet', 'Add OPENAI_API_KEY and APP_CODE in Cloudflare, then redeploy. The steps are in the README.'],
  'setup-key': ['The OpenAI key is missing', 'In Cloudflare, add a secret named exactly OPENAI_API_KEY under Production, then redeploy.'],
  'setup-code': ['The app code is missing', 'In Cloudflare, add a secret named exactly APP_CODE under Production, then redeploy.'],
  'setup-short': ['The app code is too short', 'Make APP_CODE at least 8 characters in Cloudflare, then redeploy.'],
  offline: ['No internet', 'The AI needs a connection. Log food works offline.'],
  slow: ['That took too long', 'Try again, or use Log food.'],
  busy: ['OpenAI is busy', 'Wait a minute and try again.'],
  credit: ['Out of OpenAI credit', 'Add credit at platform.openai.com, then try again.'],
  key: ['OpenAI said no to the key', 'Check that OPENAI_API_KEY in Cloudflare is right and still active.'],
  'too-big': ['Photo is too big', 'Try taking it again.'],
  photo: ['Couldn’t open that photo', 'Try taking a new one.'],
};
export const aiError = (code: string) => AI_ERRORS[code] ?? (['That didn’t work', 'Try again, or use Log food.'] as [string, string]);

export async function askAi(input: { text?: string; image?: string }, signal?: AbortSignal): Promise<AiResult> {
  let res: Response;
  try {
    res = await fetch('/api/log', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-app-code': encodeURIComponent(appCode.get()) },
      body: JSON.stringify(input),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new AiError('offline');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new AiError(String(json?.error ?? 'ai'));
  return cleanAi(json);
}

const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
const r1 = (v: number) => Math.round(v * 10) / 10;
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []);

/** Never trust an AI's numbers blindly: wrong types become 0 and wild values get capped. */
export function cleanAi(raw: unknown): AiResult {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const foods = list(o.foods).slice(0, 25).flatMap((f): AiFood[] => {
    const name = String(f.name ?? '').trim().slice(0, 60);
    if (!name) return [];
    const micros = (f.micros && typeof f.micros === 'object' ? f.micros : {}) as Record<string, unknown>;
    const eggs = Math.round(n(f.eggs, 12));
    return [{
      name: name[0].toUpperCase() + name.slice(1),
      portion: String(f.portion ?? '').trim().slice(0, 40),
      meal: MEALS.find((m) => m.id === f.meal)?.id,
      calories: Math.round(n(f.calories, 4000)),
      protein: r1(n(f.protein, 300)),
      carbs: r1(n(f.carbs, 600)),
      fat: r1(n(f.fat, 300)),
      ...(eggs ? { eggs } : {}),
      micros: MICROS.map((m) => tidy(n(micros[m.id], m.goal * 10))),
    }];
  });
  const activities = list(o.activities).slice(0, 10).flatMap((a): AiActivity[] => {
    const name = String(a.name ?? '').trim().slice(0, 60);
    const minutes = Math.round(n(a.minutes, 360));
    return name && minutes ? [{ name: name[0].toUpperCase() + name.slice(1), minutes, met: Math.max(1, n(a.met, 14)) }] : [];
  });
  return { foods, activities };
}

/** Shrinks a photo on the phone before it's sent. Redrawing it also strips the location saved inside. */
export async function shrinkPhoto(file: Blob, max = 1024): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    throw new AiError('photo');
  } finally {
    URL.revokeObjectURL(url);
  }
}
