/**
 * POST /api/log: turns a photo or a sentence into foods and workouts, using OpenAI.
 *
 * Runs on Cloudflare, so the OpenAI key never reaches the phone. Two secrets, set in the
 * Cloudflare dashboard (Settings > Variables and Secrets):
 *   OPENAI_API_KEY  your OpenAI key
 *   APP_CODE        a password you make up (8+ characters). The app asks for it once.
 *                   Without it, anyone who finds the site could spend your OpenAI credit.
 * Optional: OPENAI_MODEL to use a different model.
 */
import { MICROS } from '../../src/lib/nutrients';

interface Env {
  OPENAI_API_KEY?: string;
  APP_CODE?: string;
  OPENAI_MODEL?: string;
}

const MODEL = 'gpt-6.1-terra';
const MAX_BODY = 3_000_000;

const num = (description: string) => ({ type: 'number', description });
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

const SCHEMA = obj({
  foods: {
    type: 'array',
    items: obj({
      name: { type: 'string', description: 'Short everyday name, e.g. "White rice"' },
      portion: { type: 'string', description: 'The whole amount eaten, e.g. "3 cups" or "2 slices"' },
      meal: { type: 'string', enum: ['breakfast', 'snack', 'lunch', 'smoothie', 'dinner', 'evening', 'unknown'], description: 'Only if the person says which meal it was, otherwise "unknown"' },
      calories: num('kcal for the whole amount'),
      protein: num('grams'),
      carbs: num('grams'),
      fat: num('grams'),
      eggs: num('How many whole eggs are in it, otherwise 0'),
      micros: obj(Object.fromEntries(MICROS.map((m) => [m.id, num(m.unit === 'µg' ? 'micrograms' : m.unit === 'mg' ? 'milligrams' : 'grams')]))),
    }),
  },
  activities: {
    type: 'array',
    items: obj({
      name: { type: 'string', description: 'e.g. "Track workout"' },
      minutes: num('How long it lasted. If not said, a typical length'),
      met: num('Average MET over the whole session including rest breaks, 1 to 14'),
    }),
  },
});

const PROMPT = `You log food and exercise for a teenage athlete in Canada who is trying to gain weight in a healthy way.
List every separate food or drink as its own item, with nutrition for the whole amount eaten.
Use standard nutrition database values for cooked food. If no amount is given, assume one normal serving.
In a photo, judge portion size from the plate, bowl, cutlery or hands. Count sauces, oil and butter you can see or that the dish needs.
If the person tells you what the food is, trust them over the photo.
Put exercise in "activities", never in "foods". Never invent food or exercise that isn't there: return empty lists if there is none.
Only estimate. Do not comment on the person or their body.`;

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (status: number, error: string) => reply(status, { error });

/** Compares hashes, so the time it takes says nothing about how close a guess was. */
async function sameCode(a: string, b: string) {
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const key = env.OPENAI_API_KEY?.trim();
  const code = env.APP_CODE?.trim();
  // Says which secret needs fixing (never its value), so setup problems are easy to spot.
  if (!key) return fail(503, code ? 'setup-key' : 'setup');
  if (!code) return fail(503, 'setup-code');
  if (code.length < 8) return fail(503, 'setup-short');
  let given = '';
  try {
    given = decodeURIComponent(request.headers.get('x-app-code') ?? '').trim();
  } catch {
    // Not something the app sends: treat it as a wrong code.
  }
  if (!(await sameCode(given, code))) return fail(401, 'code');

  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return fail(413, 'too-big');
  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail(413, 'too-big');
  let body: { text?: unknown; image?: unknown };
  try {
    body = JSON.parse(raw) ?? {};
  } catch {
    return fail(400, 'bad-request');
  }
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1000) : '';
  const image = typeof body.image === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.image) ? body.image : '';
  if (!text && !image) return fail(400, 'bad-request');

  const content: unknown[] = [];
  if (image) content.push({ type: 'input_image', image_url: image });
  content.push({ type: 'input_text', text: image ? `Log what is in this photo.${text ? ` The person says: ${text}` : ''}` : `Log this: ${text}` });

  let res: Response;
  try {
    res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.OPENAI_MODEL?.trim() || MODEL,
        instructions: PROMPT,
        input: [{ role: 'user', content }],
        reasoning: { effort: 'low' },
        text: { format: { type: 'json_schema', name: 'food_log', strict: true, schema: SCHEMA } },
        max_output_tokens: 6000,
        store: false,
      }),
      signal: AbortSignal.timeout(50_000),
    });
  } catch {
    return fail(504, 'slow');
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    // Shows up in Cloudflare's function logs. Never includes the photo, the text or the key.
    console.error('OpenAI', res.status, detail?.error?.code ?? '');
    if (res.status === 401 || res.status === 403) return fail(502, 'key');
    if (res.status === 429) return fail(502, detail?.error?.code === 'insufficient_quota' ? 'credit' : 'busy');
    return fail(502, 'ai');
  }

  const out = (await res.json().catch(() => null)) as { status?: string; output?: { type: string; content?: { type: string; text?: string }[] }[] } | null;
  const answer = out?.output?.filter((o) => o.type === 'message').flatMap((o) => o.content ?? []).find((c) => c.type === 'output_text')?.text;
  if (!answer || out?.status !== 'completed') return fail(502, 'ai');
  try {
    return reply(200, JSON.parse(answer));
  } catch {
    return fail(502, 'ai');
  }
}
