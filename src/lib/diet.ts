import type { DateKey, Diet, Settings } from './types';
import { fromKey } from './dates';

type DietSettings = Pick<Settings, 'vegDays' | 'vegEggs'>;

export const isVegDay = (s: DietSettings, date: DateKey) => s.vegDays.includes(fromKey(date).getDay());

/** Highest Diet value that fits the day: 2 on a normal day, 1 or 0 on a meat-free day. */
export const maxDiet = (s: DietSettings, date: DateKey): Diet => (isVegDay(s, date) ? (s.vegEggs ? 1 : 0) : 2);

const NOT_MEAT = /meat[- ]?(less|free)|no meat|coconut meat|veggie|vegetarian|vegan|kidney beans?|goat cheese|goldfish/gi;
const MEAT =
  /\b(beef|steak|veal|chicken|turkey|duck|pork|ham|bacon|sausages?|salami|pepperoni|hot ?dogs?|burgers?|meats?|meatballs?|lamb|mutton|goat|jerky|gelatin|fish|tuna|salmon|cod|tilapia|sardines?|anchov\w+|shrimp|prawns?|crab|lobster|squid|calamari|seafood|nuggets|wings)\b/i;
const EGG = /\b(eggs?|omelettes?|omelets?|mayo|mayonnaise)\b/i;

/** Best guess from a name and ingredients, for recipes and foods you type in yourself. */
export function guessDiet(...text: string[]): Diet {
  const s = text.join(' \n ').replace(NOT_MEAT, ' ');
  return MEAT.test(s) ? 2 : EGG.test(s) ? 1 : 0;
}

export const dietOf = (item: { diet?: Diet; name: string; ingredients?: string[] }): Diet =>
  item.diet ?? guessDiet(item.name, ...(item.ingredients ?? []));
