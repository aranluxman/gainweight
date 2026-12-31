/** POST /api/log: turns up to 3 photos of a meal or a sentence into foods and workouts. */
import { ask, describe, FOOD_SCHEMA, imageOf, imagesOf, list, num, obj, photoParts, PLAIN_FOOD, PORTIONS, route, str, textOf } from '../../server/ai';

const SCHEMA = obj({
  foods: list(
    obj({
      dish: str('What it is served as, the same for every part of it, e.g. "Nachos" for the chips, the cheese and the salsa. For a food eaten by itself, its own name'),
      ...FOOD_SCHEMA.properties,
      options: list(PLAIN_FOOD, 'Empty when you are sure. When you cannot tell what this food is, exactly 2 different foods it could be, most likely first. The first one has the same name and numbers as this food'),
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
If the person tells you what the food is or how much there was, trust them over the photo.
${PORTIONS}
Food that looks alike:
- Use the person's food background to choose between foods that look the same. Thin white rice noodles are probably rice vermicelli for someone Chinese or Vietnamese, but string hoppers (idiyappam) for someone Sri Lankan or Tamil. Flat round bread may be roti, tortilla or pita. Use the name their family would use. If the photo clearly shows something else, go with the photo.
- Do not guess in silence. When two foods are both likely and you cannot tell from the photo, or you are not sure what something is, fill in "options" so the app can ask. Only do this for a food where the answer changes the name or the calories, and for 3 foods at most. Never do it for something the person already told you.
Put exercise in "activities", never in "foods". Never invent food or exercise that isn't there: return empty lists if there is none.
Only estimate. Do not comment on the person or their body.`;

const FIX = `The person is correcting a list you made. You get the list and what they said.
Return the whole list again with only their correction applied. Keep every other food exactly as it is, with the same numbers. Remove what they say they didn't eat, change amounts and names as they say, and add what they say is missing. Leave "options" empty for any food they just told you about.`;

export const onRequestPost = route({
  kind: 'scan',
  read: (b) => {
    const text = textOf(b.text, 1000);
    // What's on the screen, when this is a correction.
    const current = textOf(b.current, 4000);
    // `image` is what phones send until they pick up the version with several photos.
    const images = b.image === undefined ? imagesOf(b.images) : [imageOf(b.image)].filter(Boolean);
    if (!images || (b.images !== undefined && !Array.isArray(b.images)) || (b.image !== undefined && !images.length)) return null;
    if (current && !text) return null;
    return text || images.length ? { text, images, current } : null;
  },
  run: ({ text, images, current }, person, env) => {
    const photo = images.length > 1 ? `these ${images.length} photos of one meal` : 'this photo';
    const said = current
      ? `The list on the screen now:\n${current}\n\nThe person says: ${text}`
      : images.length ? `Log what is in ${photo}.${text ? ` The person says: ${text}` : ''}` : `Log this: ${text}`;
    return ask(env, {
      instructions: `${PROMPT}\n${current ? `${FIX}\n` : ''}${describe(person)}`,
      input: [{ role: 'user', content: [...photoParts(images), { type: 'input_text', text: said }] }],
      name: 'food_log',
      schema: SCHEMA,
      maxTokens: 9000,
    });
  },
});
