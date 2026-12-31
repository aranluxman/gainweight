/** POST /api/recap: last week in a few sentences. One a week, saved, so it's there on every phone. */
import { ask, describe, obj, route, safety, saveRecap, str, textOf, userIdOf } from '../../server/ai';

const SCHEMA = obj({
  headline: str('At most 8 words, about their week'),
  well: str('One or two sentences: what went well, with a number or a food they really ate'),
  low: str('One or two sentences: what was low or missing, and what that may feel like'),
  try: str('One specific thing to do this week, starting with a verb, that builds on food they already eat'),
});

const PROMPT = `You write the weekly recap inside a food diary. You get a summary of what someone logged last week.
Be honest and kind, like a coach who saw the whole week. Use only the numbers and foods you are given.
If only a few days were logged, say so once and don't draw big conclusions.`;

/** Monday of the week that `today` is in. The database counts weeks the same way. */
export function mondayOf(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export const onRequestPost = route({
  kind: 'recap',
  read: (b) => {
    const diary = textOf(b.diary, 8000);
    return diary.length > 40 ? { diary } : null;
  },
  run: async ({ diary }, person, env, auth) => {
    const recap = await ask(env, { instructions: `${PROMPT}\n${describe(person)}\n${safety(person)}`, input: [{ role: 'user', content: diary }], name: 'weekly_recap', schema: SCHEMA, maxTokens: 3000 });
    const week = mondayOf(person.today);
    const saved = await saveRecap(auth, week, recap, userIdOf(auth)).catch(() => null);
    if (!saved?.ok) console.error('recap not saved', saved?.status ?? 'network');
    return { week, recap };
  },
});
