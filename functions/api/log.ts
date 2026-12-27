/** POST /api/log: turns up to 3 photos of a meal or a sentence into foods and workouts. */
import { ask, describe, FOOD_SCHEMA, imageOf, list, num, obj, route, str, textOf } from '../../server/ai';

const MAX_PHOTOS = 3;

const SCHEMA = obj({
  foods: list(
    obj({
      dish: str('What it is served as, the same for every part of it, e.g. "Nachos" for the chips, the cheese and the salsa. For a food eaten by itself, its own name'),
      ...FOOD_SCHEMA.properties,
    }),
  ),
  activities: list(
    obj({
      name: str('e.g. "Track workout"'),
      minutes: num('How long it lasted. If not said, a typical length'),
      met: num('Average MET over the whole session including rest breaks, 1 to 14'),
    }),
  ),
});

const PROMPT = `You log food and exercise for someone using a food diary.
List every food and drink, with nutrition for the whole amount eaten.
When something is served together as one dish, list its main parts (up to 8) and give them all the same "dish": nachos are tortilla chips, cheese, guacamole and salsa. Things that come separately, like a drink or a side, are their own dish. A plain food is not split up. Count sauce or oil in the part it is on.
Use standard nutrition database values for cooked food. If no amount is given, assume one normal serving.
If there are several photos, they show one meal: other angles, a label, or more of the food. Count each food once, and use the extra photos to get amounts right.
In a photo, judge portion size from the plate, bowl, cutlery or hands. Count sauces, oil and butter you can see or that the dish needs.
If the person tells you what the food is, trust them over the photo.
Put exercise in "activities", never in "foods". Never invent food or exercise that isn't there: return empty lists if there is none.
Only estimate. Do not comment on the person or their body.`;

export const onRequestPost = route({
  kind: 'scan',
  read: (b) => {
    const text = textOf(b.text, 1000);
    // `image` is what phones send until they pick up the version with several photos.
    const sent = Array.isArray(b.images) ? b.images : b.image === undefined ? [] : [b.image];
    const images = sent.map(imageOf);
    if (images.length > MAX_PHOTOS || images.includes('')) return null;
    return text || images.length ? { text, images } : null;
  },
  run: ({ text, images }, person, env) =>
    ask(env, {
      instructions: `${PROMPT}\n${describe(person)}`,
      input: [
        {
          role: 'user',
          content: [
            ...images.map((image_url) => ({ type: 'input_image', image_url })),
            { type: 'input_text', text: images.length ? `Log what is in ${images.length > 1 ? `these ${images.length} photos of one meal` : 'this photo'}.${text ? ` The person says: ${text}` : ''}` : `Log this: ${text}` },
          ],
        },
      ],
      name: 'food_log',
      schema: SCHEMA,
    }),
});
