/** Everything that talks to Supabase: sign-in client, saving and loading, photos, chats and reports. */
import { createClient } from '@supabase/supabase-js';
import type { AppData, DateKey, DayLog, MealId } from './types';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { addDays, todayKey } from './dates';
import { uid } from './id';
import { fromDay, fromLibrary, fromRow, toLibrary, toRow, type Library, type ProfileRow } from './storage';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

/** Throws on a Supabase error, so callers can treat it like any failed request. */
function ok<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** Null when the person hasn't finished onboarding. */
export async function pullAll(userId: string): Promise<AppData | null> {
  const [profile, days, weighIns, library] = await Promise.all([
    supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('days').select('date, data').eq('user_id', userId).gte('date', addDays(todayKey(), -400)).order('date', { ascending: false }).limit(500),
    supabase.from('weigh_ins').select('date, weight_lb').eq('user_id', userId).order('date', { ascending: false }).limit(1000),
    supabase.from('library').select('data').eq('user_id', userId).maybeSingle(),
  ]);
  const row = ok(profile) as ProfileRow | null;
  const dayRows = ok(days) as { date: DateKey; data: Partial<DayLog> }[];
  const weights = ok(weighIns) as { date: DateKey; weight_lb: number }[];
  const lib = ok(library) as { data: Partial<Library> } | null;
  if (!row) return null;
  return {
    settings: fromRow(row),
    days: Object.fromEntries(dayRows.map((d) => [d.date, fromDay(d.data)])),
    weighIns: weights.map((w) => ({ id: w.date, date: w.date, weight: Number(w.weight_lb) })),
    ...fromLibrary(lib?.data),
  };
}

/** Sends the changed parts. Keys come from changedKeys(). */
export async function pushKeys(userId: string, data: AppData, keys: string[]) {
  const dates = (kind: string) => keys.filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
  // First, because the rest means nothing without it.
  if (keys.includes('profile')) ok(await supabase.from('profiles').upsert({ user_id: userId, ...toRow(data.settings) }));
  const days = dates('day').filter((d) => data.days[d]);
  const weigh = dates('weigh').map((date) => ({ date, weight: data.weighIns.find((w) => w.date === date)?.weight }));
  const set = weigh.filter((w) => w.weight !== undefined);
  const gone = weigh.filter((w) => w.weight === undefined);
  const jobs: PromiseLike<{ data: unknown; error: { message: string } | null }>[] = [];
  if (days.length) jobs.push(supabase.from('days').upsert(days.map((date) => ({ user_id: userId, date, data: data.days[date] }))));
  if (set.length) jobs.push(supabase.from('weigh_ins').upsert(set.map((w) => ({ user_id: userId, date: w.date, weight_lb: w.weight }))));
  if (gone.length) jobs.push(supabase.from('weigh_ins').delete().eq('user_id', userId).in('date', gone.map((w) => w.date)));
  if (keys.includes('library')) jobs.push(supabase.from('library').upsert({ user_id: userId, data: toLibrary(data) }));
  (await Promise.all(jobs)).forEach(ok);
}

/* ---------- Photos ---------- */

export type PhotoKind = 'meals' | 'recipes' | 'avatar';
const urls = new Map<string, { url: string; until: number }>();

const toBlob = (dataUrl: string) => fetch(dataUrl).then((r) => r.blob());

/** Gives the photo a place right away and uploads it in the background, so logging never waits for it. */
export function savePhoto(userId: string, kind: PhotoKind, dataUrl: string): { path: string; done: Promise<void> } {
  const path = `${userId}/${kind}/${uid()}.jpg`;
  urls.set(path, { url: dataUrl, until: Infinity });
  const done = (async () => {
    const blob = await toBlob(dataUrl);
    for (let tries = 0; ; tries++) {
      const { error } = await supabase.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (!error) return;
      if (tries === 3) throw new Error(error.message);
      await new Promise((r) => setTimeout(r, 1500 * 2 ** tries));
    }
  })();
  return { path, done };
}

/** A link to a private photo. Works for an hour, then a new one is made. */
export async function photoUrl(path: string): Promise<string> {
  const hit = urls.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { signedUrl } = ok(await supabase.storage.from('photos').createSignedUrl(path, 3600)) as { signedUrl: string };
  urls.set(path, { url: signedUrl, until: Date.now() + 50 * 60_000 });
  return signedUrl;
}

export async function deletePhotos(paths: string[]) {
  if (paths.length) ok(await supabase.storage.from('photos').remove(paths));
}

/* ---------- Chat on a meal, and AI reports ---------- */

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}
/** The snack also shows what was said when there was a smoothie and an evening box. */
export async function loadChat(date: DateKey, meal: MealId): Promise<ChatMessage[]> {
  return ok(await supabase.from('meal_chats').select('id, role, content').eq('date', date).in('meal', meal === 'snack' ? ['snack', 'smoothie', 'evening'] : [meal]).order('created_at').limit(200)) as ChatMessage[];
}
export async function saveChat(userId: string, date: DateKey, meal: MealId, messages: ChatMessage[]) {
  const now = Date.now();
  // A millisecond apart, so a question always sorts before its answer.
  ok(await supabase.from('meal_chats').insert(messages.map((m, i) => ({ ...m, user_id: userId, date, meal, content: m.content.slice(0, 4000), created_at: new Date(now + i).toISOString() }))));
}

/** The newest part of the chat with the coach, oldest first. */
export async function loadCoachChat(): Promise<ChatMessage[]> {
  const rows = ok(await supabase.from('coach_chats').select('id, role, content').order('created_at', { ascending: false }).limit(60)) as ChatMessage[];
  return rows.reverse();
}
export async function saveCoachChat(userId: string, messages: ChatMessage[]) {
  const now = Date.now();
  ok(await supabase.from('coach_chats').insert(messages.map((m, i) => ({ id: m.id, role: m.role, user_id: userId, content: m.content.slice(0, 4000), created_at: new Date(now + i).toISOString() }))));
}
export async function clearCoachChat(userId: string) {
  ok(await supabase.from('coach_chats').delete().eq('user_id', userId));
}

export interface WeekRecap {
  headline: string;
  well: string;
  low: string;
  try: string;
}
export async function latestRecap(): Promise<{ week: DateKey; recap: WeekRecap } | null> {
  return ok(await supabase.from('weekly_recaps').select('week, recap').order('week', { ascending: false }).limit(1).maybeSingle()) as { week: DateKey; recap: WeekRecap } | null;
}

export interface DietReport {
  summary: string;
  doingWell: string[];
  getMore: { name: string; why: string; impact: string; foods: string[] }[];
  easeOff: { name: string; why: string; swap: string }[];
  plan: string[];
}
export async function latestReport(): Promise<{ date: DateKey; report: DietReport } | null> {
  return ok(await supabase.from('diet_reports').select('date, report').order('date', { ascending: false }).limit(1).maybeSingle()) as { date: DateKey; report: DietReport } | null;
}

/** Photos first, because once the account is gone nobody may reach them any more. */
export async function deleteAccount(userId: string) {
  const bucket = supabase.storage.from('photos');
  for (const kind of ['meals', 'recipes', 'avatar'] satisfies PhotoKind[]) {
    for (;;) {
      const files = ok(await bucket.list(`${userId}/${kind}`, { limit: 100 })) as { name: string }[];
      if (!files.length) break;
      ok(await bucket.remove(files.map((f) => `${userId}/${kind}/${f.name}`)));
    }
  }
  ok(await supabase.rpc('delete_account'));
}
