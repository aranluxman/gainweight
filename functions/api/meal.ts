/** POST /api/meal: the chat on a meal. Answers questions, and spots food the person forgot to log. */
import { ask, describe, FOOD_SCHEMA, list, obj, route, safety, str, textOf } from '../../server/ai';

const SCHEMA = obj({
  reply: str('The answer, 1 to 4 short sentences'),
  foods: list(FOOD_SCHEMA, 'Only food the person says in their LAST message that they also ate in this meal and that is not on the list yet. Otherwise empty'),
});

const PROMPT = `You are the coach inside a food diary. The person is looking at one meal they logged and wants to know about it.
Answer the question about this meal: what it does in the body, how they may feel after, what is good about it, and one easy thing to add next time if it helps.
Be specific to the foods and numbers given. If the meal is missing something, say it once and kindly.
If they ask about something that isn't food, eating, energy, sleep or training, say in one sentence that you only help with food.
When they mention food they forgot, put it in "foods" with normal nutrition values and tell them they can add it with the button.`;

type Turn = { role: 'user' | 'assistant'; text: string };

export const onRequestPost = route({
  kind: 'chat',
  read: (b) => {
    const text = textOf(b.text, 600);
    const meal = textOf(b.meal, 2500);
    const history = (Array.isArray(b.history) ? b.history : []).slice(-10).flatMap((h: unknown): Turn[] => {
      const m = (h && typeof h === 'object' ? h : {}) as Record<string, unknown>;
      const t = textOf(m.text, 1500);
      return t && (m.role === 'user' || m.role === 'assistant') ? [{ role: m.role, text: t }] : [];
    });
    return text && meal ? { text, meal, history } : null;
  },
  run: ({ text, meal, history }, person, env) =>
    ask(env, {
      instructions: `${PROMPT}\n${describe(person)}\n${safety(person)}`,
      input: [{ role: 'user', content: `The meal I logged:\n${meal}` }, ...history.map((h) => ({ role: h.role, content: h.text })), { role: 'user', content: text }],
      name: 'meal_chat',
      schema: SCHEMA,
      maxTokens: 3000,
    }),
});
