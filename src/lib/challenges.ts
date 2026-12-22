import type { DateKey, DayLog, Diet, Settings } from './types';
import { daysBetween, fromKey } from './dates';
import { maxDiet } from './diet';

export interface Challenge {
  id: string;
  title: string;
  why: string;
  diet: Diet;
}

const c = (id: string, title: string, why: string, diet: Diet = 0): Challenge => ({ id, title, why, diet });

export const CHALLENGES: Challenge[] = [
  c('milk-meal', 'Drink a full glass of milk with a meal', '+150 calories and 8 g protein, zero chewing.'),
  c('pb-extra', 'Add peanut butter to something today', '2 tablespoons is 190 calories. Easiest win there is.'),
  c('rice-scoop', 'Take one extra scoop of rice', 'Half a cup more is +100 calories.'),
  c('eat-early', 'Eat breakfast within 30 minutes of waking', 'An early start means more chances to eat.'),
  c('two-snacks', 'Eat two real snacks today', 'Around 300 calories each. A fruit pouch doesn’t count.'),
  c('butter-it', 'Add butter or oil to a carb', 'One tablespoon hides about 110 calories.'),
  c('bedtime', 'Have a snack 30 minutes before bed', 'Milk and toast feed your muscles while you sleep.'),
  c('protein-every', 'Get protein in every meal', 'Eggs, milk, yogurt, beans, chicken or paneer.'),
  c('new-recipe', 'Make one recipe you’ve never tried', 'Bored eaters under-eat.'),
  c('lunch-done', 'Bring home an empty lunch box', 'Finish all of it. Every bite is a rep.'),
  c('post-workout', 'Eat within an hour after training', 'Your muscles are asking for it right then.'),
  c('nuts', 'Eat a big handful of nuts or trail mix', '30 seconds, about 175 calories.'),
  c('pack-tonight', 'Pack tomorrow’s snack tonight', 'Future you wakes up at 6:40. Help them out.'),
  c('smoothie-plus', 'Upgrade your smoothie', 'Add honey, more oats or an extra spoon of peanut butter.'),
  c('cheese', 'Put cheese on something', 'A handful is +110 calories and 7 g protein.'),
  c('no-phone', 'Eat dinner with no phone', 'You eat more, and faster, when you pay attention.'),
  c('water', 'Drink water between meals, not before', 'Water right before food fills you up.'),
  c('beans', 'Eat chickpeas, beans or lentils', 'Cheap protein from the basement shelf.'),
  c('seconds', 'Go back for seconds at dinner', 'Even a small second plate counts.'),
  c('avocado', 'Eat half an avocado, or a handful of nuts', 'Good fats, big calories, small bite.'),
  c('colour', 'Eat two different fruits or vegetables', 'Vitamins keep you training, not sick on the couch.'),
  c('five-times', 'Eat 5 separate times today', 'Five medium meals beat two giant ones.'),
  c('lights-out', 'Get to bed on time tonight', 'Growth happens in your sleep. Literally.'),
  c('family', 'Eat a meal with your family', 'Home cooking, bigger plates, better mood.'),
  c('three-eggs', 'Eat 3 eggs today', '18 g of protein, two minutes of work.', 1),
  c('egg-snack', 'Use a boiled egg as a snack', 'Peel, salt, done.', 1),
  c('chicken-palm', 'Eat a palm of chicken or fish', '30 to 45 g protein in one go.', 2),
  c('double-protein', 'Double the protein at one meal', 'Two pieces of chicken instead of one.', 2),
];

const PREP: Challenge = c('prep', 'Do your Sunday meal prep', 'One hour now saves four lazy lunches.');
const WEIGH: Challenge = c('weigh', 'Log your Sunday weigh-in', 'Same morning, before eating. 20 seconds.');

/** Same challenge all day; changes at midnight. Meat ideas never land on a meat-free day. */
export function challengeFor(date: DateKey, settings: Pick<Settings, 'vegDays' | 'vegEggs'>, day?: Pick<DayLog, 'swaps' | 'challenge'>): Challenge {
  const max = maxDiet(settings, date);
  const pool = CHALLENGES.filter((x) => x.diet <= max);
  const all = fromKey(date).getDay() === 0 ? [PREP, WEIGH, ...pool] : pool;
  // Once done, keep showing the one you did.
  const finished = day?.challenge && all.find((x) => x.id === day.challenge);
  if (finished) return finished;
  const swaps = day?.swaps ?? 0;
  if (fromKey(date).getDay() === 0) return all[swaps % all.length];
  const n = daysBetween('2026-01-01', date) * 5 + swaps;
  return pool[((n % pool.length) + pool.length) % pool.length];
}
