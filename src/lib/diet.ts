import type { DateKey, Diet, Settings } from './types';
import { fromKey } from './dates';

type DietSettings = Pick<Settings, 'diet' | 'vegDays' | 'vegEggs'>;

/** Is this one of the days they eat vegetarian or vegan? */
export const isVegDay = (s: DietSettings, date: DateKey) => s.diet !== 'none' && s.vegDays.includes(fromKey(date).getDay());

/** Highest Diet value that fits the day: 2 on a normal day, 1 or 0 on a vegetarian day, -1 on a vegan one. */
export const maxDiet = (s: DietSettings, date: DateKey): Diet => (!isVegDay(s, date) ? 2 : s.diet === 'vegan' ? -1 : s.vegEggs ? 1 : 0);

/** "Vegan" or "Veggie", for labels. */
export const dietWord = (s: DietSettings) => (s.diet === 'vegan' ? 'Vegan' : 'Veggie');

const NOT_MEAT = /meat[- ]?(less|free)|no meat|coconut meat|veggie|vegetarian|vegan|kidney beans?|goat cheese|goldfish/gi;
const MEAT =
  /\b(beef|steak|veal|chicken|turkey|duck|pork|ham|bacon|sausages?|salami|pepperoni|hot ?dogs?|burgers?|meats?|meatballs?|lamb|mutton|goat|jerky|gelatin|bone broth|collagen|fish|tuna|salmon|cod|tilapia|sardines?|anchov\w+|shrimp|prawns?|crab|lobster|squid|calamari|seafood|nuggets|wings)\b/i;
const EGG = /\b(eggs?|omelettes?|omelets?|mayo|mayonnaise)\b/i;

/** Plant versions of dairy words, removed before looking for the real thing. */
const PLANT =
  /\b(almond|soy|soya|oat|coconut|cashew|rice|hemp|pea|plant|peanut|nut|sunflower( seed)?|seed|cocoa|cacao|shea|apple|vegan)[- ]?(based )?(milk|butter|cheese|cream|yogu?rt|creamer)|butternut|butter ?(beans?|lettuce)|dairy[- ]free|non[- ]?dairy|cream of tartar|creamed corn/gi;
/** Dairy, honey, and things usually made with milk or egg. When unsure, it counts as not vegan. */
const DAIRYISH =
  /\b(milk\w*|cheese\w*|cheddar|mozzarella|parmesan|feta|ricotta|paneer|yogh?urts?|curd|raita|lassi|kefir|butter\w*|ghee|cream\w*|custard|whey|casein|honey|chocolate|cakes?|cheesecake|cupcakes?|pancakes?|waffles?|muffins?|cookies?|brownies?|croissants?|dough?nuts?|pastr\w+|pies?|pudding|naan|pizza|alfredo|ranch|caesar|latte|cappuccino|mocha|chai|cocoa mix|milkshakes?|smoothies?|macaroni and|mac and|lasagna|ravioli|tortellini|quiche|poutine|protein (powder|shake|bar)|granola bars?|biscuits?|scones?|brioche|challah|french toast|ice|gelato|fudge|caramel|toffee|nutella|rasmalai|rasgulla|gulab jamun|jalebi|barfi|ladoo|laddu|halwa|payasam|pongal|kheer|kulfi|labneh|halloumi|knafeh|maamoul|makhani|tzatziki|champorado|halo-halo|brigadeiro|cannoli|coco bread|beaver tail|pandesal|roti canai|mandazi|bhatura|pierogi|double-double)\b/i;

export const looksVegan = (...text: string[]) => !DAIRYISH.test(text.join(' \n ').replace(PLANT, ' '));

/** Best guess from a name and ingredients, for recipes and foods you type in yourself. */
export function guessDiet(...text: string[]): Diet {
  const s = text.join(' \n ').replace(NOT_MEAT, ' ');
  return MEAT.test(s) ? 2 : EGG.test(s) ? 1 : looksVegan(...text) ? -1 : 0;
}

/** The stored flag only knows meat, egg or neither, so the vegan part is worked out from the words. */
export function dietOf(item: { diet?: Diet; name: string; ingredients?: string[] }): Diet {
  const words = [item.name, ...(item.ingredients ?? [])];
  if (item.diet === undefined) return guessDiet(...words);
  return item.diet === 0 && looksVegan(...words) ? -1 : item.diet;
}
