/** POST /api/log: turns a photo or a sentence into foods and workouts. */
import { ask, describe, FOOD_SCHEMA, imageOf, list, num, obj, route, str, textOf } from '../../server/ai';

const SCHEMA = obj({
  foods: list(FOOD_SCHEMA),
  activities: list(
    obj({
      name: str('e.g. "Track workout"'),
      minutes: num('How long it lasted. If not said, a typical length'),
      met: num('Average MET over the whole session including rest breaks, 1 to 14'),
    }),
  ),
});

const PROMPT = `You log food and exercise for someone using a food diary.
List every separate food or drink as its own item, with nutrition for the whole amount eaten.
Use standard nutrition database values for cooked food. If no amount is given, assume one normal serving.
In a photo, judge portion size from the plate, bowl, cutlery or hands. Count sauces, oil and butter you can see or that the dish needs.
If the person tells you what the food is, trust them over the photo.
Put exercise in "activities", never in "foods". Never invent food or exercise that isn't there: return empty lists if there is none.
Only estimate. Do not comment on the person or their body.`;

export const onRequestPost = route({
  kind: 'scan',
  read: (b) => {
    const text = textOf(b.text, 1000);
    const image = imageOf(b.image);
    return text || image ? { text, image } : null;
  },
  run: ({ text, image }, person, env) =>
    ask(env, {
      instructions: `${PROMPT}\n${describe(person)}`,
      input: [
        {
          role: 'user',
          content: [
            ...(image ? [{ type: 'input_image', image_url: image }] : []),
            { type: 'input_text', text: image ? `Log what is in this photo.${text ? ` The person says: ${text}` : ''}` : `Log this: ${text}` },
          ],
        },
      ],
      name: 'food_log',
      schema: SCHEMA,
    }),
});
