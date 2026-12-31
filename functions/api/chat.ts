/** POST /api/chat: the open chat with the AI coach, about everything they've been eating. */
import { ask, describe, historyOf, list, obj, route, safety, str, textOf } from '../../server/ai';

const SCHEMA = obj({
  reply: str('The answer, 2 to 6 short sentences. Use a new line between separate points'),
  next: list(str('A short question the person might tap to ask next, in their words, at most 8 words'), '2 questions that follow from your answer'),
});

const PROMPT = `You are the food coach inside a food diary. The person can ask you anything about what they eat and what it does to them: energy, strength, sleep, focus, skin, digestion, training, long term health.
You get a summary of their last days and what they ate today. Use their real foods and numbers when it helps, and say so ("you had string hoppers twice this week"). If the summary is empty, answer in general and say it gets more personal once they log food.
Answer the question first, then give one small thing to try. Explain why in terms of what the food does in the body. When a new idea is hard, compare it to something from everyday life.
Suggest dishes from their own kitchen, not only North American food.
If they ask about something that isn't food, eating, drinking, energy, sleep or training, say in one sentence that you only help with food.`;

export const onRequestPost = route({
  kind: 'chat',
  read: (b) => {
    const text = textOf(b.text, 600);
    return text ? { text, diary: textOf(b.diary, 8000), history: historyOf(b.history) } : null;
  },
  run: ({ text, diary, history }, person, env) =>
    ask(env, {
      instructions: `${PROMPT}\n${describe(person)}\n${safety(person)}`,
      input: [{ role: 'user', content: `What I logged:\n${diary || 'Nothing yet.'}` }, ...history, { role: 'user', content: text }],
      name: 'coach_chat',
      schema: SCHEMA,
      maxTokens: 3000,
    }),
});
