/** POST /api/coach: reads the last days of eating and writes the diet report. Saved, so it's there on every phone. */
import { ask, describe, list, obj, route, safety, saveReport, str, textOf, userIdOf } from '../../server/ai';

const SCHEMA = obj({
  summary: str('Two sentences: the main thing going well and the main thing to change'),
  doingWell: list(str('One short sentence'), '1 to 3 things'),
  getMore: list(
    obj({
      name: str('The nutrient or food group, e.g. "Fibre"'),
      why: str('One sentence with their number, e.g. "You get about 45% of what you need."'),
      impact: str('One or two sentences: what it does in the body and what they may notice after a few weeks of getting enough'),
      foods: list(str('A food rich in it that fits how they eat, with an amount, e.g. "1 cup of lentils"'), '3 to 5 foods'),
    }),
    'The 2 to 4 biggest gaps, most important first. Empty if there are none',
  ),
  easeOff: list(
    obj({
      name: str('What there is a lot of, e.g. "White rice"'),
      why: str('One sentence: how much there is and what it does'),
      swap: str('One easy swap'),
    }),
    '0 to 3 things they have too much of or repeat too often',
  ),
  plan: list(str('One small, specific action for this week'), 'Exactly 3 actions'),
});

const PROMPT = `You are the diet coach inside a food diary. You get a summary of what someone logged over the last days. Write their report.
Use the numbers you are given. Do not invent foods they ate. Look at balance across the days: nutrients that are low, food that takes up too much of the plate, and variety.
Prefer adding foods over cutting them. Suggest foods that are easy to buy in Canada, cheap and quick, and that build on what they already eat.
If only a few days were logged, say that the picture will get better with more days.`;

export const onRequestPost = route({
  kind: 'report',
  read: (b) => {
    const diary = textOf(b.diary, 8000);
    return diary.length > 40 ? { diary } : null;
  },
  run: async ({ diary }, person, env, auth) => {
    const report = await ask(env, {
      instructions: `${PROMPT}\n${describe(person)}\n${safety(person)}`,
      input: [{ role: 'user', content: diary }],
      name: 'diet_report',
      schema: SCHEMA,
    });
    const saved = await saveReport(auth, person.today, report, userIdOf(auth)).catch(() => null);
    if (!saved?.ok) console.error('report not saved', saved?.status ?? 'network');
    return { date: person.today, report };
  },
});
