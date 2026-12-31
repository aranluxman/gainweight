/** POST /api/next: three ideas for what to eat now, from what's left today, the time and their own kitchen. */
import { ask, describe, list, obj, PLAIN_FOOD, PORTIONS, route, safety, str, textOf } from '../../server/ai';

const SCHEMA = obj({
  ideas: list(
    obj({ why: str('One short sentence: why this fits right now, e.g. "Gets you 30 g of the protein you still need."'), minutes: { type: 'number', description: 'Minutes to make it, 0 if there is nothing to make' }, ...PLAIN_FOOD.properties }),
    'Exactly 3 different ideas, best first',
  ),
});

const PROMPT = `You suggest what to eat next inside a food diary. You get the time, the meal it is, what the person ate today and what is left of their goals.
Give 3 ideas for this meal that fit what is left and fill the biggest gap. Make them different: one that takes under 5 minutes, one proper home dish from their own kitchen, and one that uses other ingredients.
Use normal portions of food that is easy to buy in Canada and cheap. Don't repeat what they already ate today.
If they already reached their calories, suggest something light with vitamins, protein or fibre. Never tell them to skip the meal.
Each idea is one dish with its amount, and its numbers are for that amount.`;

export const onRequestPost = route({
  kind: 'chat',
  read: (b) => {
    const now = textOf(b.now, 3000);
    return now ? { now } : null;
  },
  run: ({ now }, person, env) =>
    ask(env, { instructions: `${PROMPT}\n${PORTIONS}\n${describe(person)}\n${safety(person)}`, input: [{ role: 'user', content: now }], name: 'eat_next', schema: SCHEMA, maxTokens: 4000 }),
});
