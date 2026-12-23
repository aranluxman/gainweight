// Builds src/data/foods.json from two free, public-domain USDA downloads.
// Usage: node scripts/build-foods.mjs <fndds-csv-dir> <sr-legacy-csv-dir>
// Get the CSV zips from https://fdc.nal.usda.gov/download-datasets
//   FNDDS survey foods (2024-10-31): everyday foods with household portions + ingredients
//   SR Legacy (2018-04): used only for fast food, restaurant food and packaged snacks
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PICKS } from './food-picks.mjs';

const [fnddsDir, srDir] = process.argv.slice(2);
if (!fnddsDir || !srDir) {
  console.error('Usage: node scripts/build-foods.mjs <fndds-csv-dir> <sr-legacy-csv-dir>');
  process.exit(1);
}

function csv(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

/* ---------- groups shown as filter chips in the app ---------- */
const GROUPS = ['Protein', 'Rice & pasta', 'Bread & cereal', 'Dairy & eggs', 'Fruit', 'Veg & potatoes', 'Nuts & beans', 'Meals', 'Fast food', 'Snacks & sweets', 'Drinks', 'Sauces & spreads'];
const G = Object.fromEntries(GROUPS.map((g, i) => [g, i]));

function groupFor(c) {
  if (c >= 1002 && c <= 1208) return G['Dairy & eggs'];
  if (c === 1402) return G.Drinks;
  if (c >= 1602 && c <= 1822) return G['Dairy & eggs'];
  if (c === 1902) return G.Drinks;
  if (c === 1904) return G['Dairy & eggs'];
  if (c === 2010) return null; // organ meats
  if (c >= 2002 && c <= 2404) return G.Protein;
  if (c === 2502) return G['Dairy & eggs'];
  if (c >= 2602 && c <= 2608) return G.Protein;
  if (c === 2802 || c === 2804) return G['Nuts & beans'];
  if (c === 2806) return G.Protein;
  if (c >= 3002 && c <= 3808) return G.Meals;
  if (c === 4002 || c === 4004) return G['Rice & pasta'];
  if (c >= 4202 && c <= 4804) return G['Bread & cereal'];
  if (c >= 5002 && c <= 5806) return G['Snacks & sweets'];
  if (c >= 6002 && c <= 6024) return G.Fruit;
  if (c >= 6402 && c <= 6806) return G['Veg & potatoes'];
  if (c >= 7002 && c <= 7008) return G.Drinks;
  if (c === 7202 || c === 7204 || c === 7206 || c === 7208 || c === 7220 || c === 7304) return G.Drinks;
  if (c >= 8002 && c <= 8412) return G['Sauces & spreads'];
  if (c === 8802 || c === 8806) return G['Sauces & spreads'];
  if (c === 9802) return G.Protein;
  return null; // alcohol, coffee, diet drinks, water, baby food, sweeteners, uncategorised
}

/* ---------- meat / egg detection ---------- */
const NOT_MEAT = /meatless|without meat( or noodles)?|no meat|coconut (meat|milk|cream)[^)]*|grated meat|hamburger or hot ?dog|vegetarian|vegan|veggie|imitation bacon|bacon bits, meatless|meat substitute|meat extender|kidney bean|beans, kidney|crab ?apple|swedish fish|goldfish|cheese, goat|goat cheese|milk, goat|goat milk|goat's milk|hamburger (or|bun|roll)|(rolls?|buns?),? (for )?(hamburger|hot ?dog|frankfurter)|beefsteak tomato|oyster mushroom|mushrooms?, oyster/gi;
const MEAT = /\b(beef|steaks?|veal|chicken|turkey|duck|goose|quail|pheasant|poultry|pork|ham|bacon|sausages?|salami|pepperoni|prosciutto|bologna|pastrami|frankfurters?|hot ?dogs?|corn ?dogs?|bratwurst|chorizo|kielbasa|hamburgers?|cheeseburgers?|meats?|meatballs?|meatloaf|lamb|mutton|goat|venison|bison|deer|rabbit|jerky|gizzard|liver|lard|gelatins?|gelatin desserts?|marshmallows?|marshmallow|fish|tuna|salmon|cod|haddock|halibut|tilapia|trout|bass|catfish|perch|pike|snapper|swordfish|mackerel|herring|sardines?|anchov(y|ies)|eel|flounder|sole|pollock|whiting|mullet|carp|surimi|roe|caviar|shrimp|prawns?|crabs?|lobsters?|crayfish|clams?|mussels?|oysters?|scallops?|squid|octopus|calamari|seafood|shellfish|sushi with|pepper steak|carnitas|barbacoa|ribs|wings?|drumsticks?|nuggets|chick-n|whopper|big mac|quarter pounder|mcdouble|mcchicken|filet-o|mcrib)\b/i;
const EGG = /\b(eggs?|omelets?|omelettes?|quiche|frittata|mayonnaise|souffle|egg ?nog|meringues?)\b/i;
const isMeat = (s) => MEAT.test(s.replace(NOT_MEAT, ' '));
const isEgg = (s) => EGG.test(s.replace(/egg(less|plant)\b/gi, ' '));

/* ---------- names ---------- */
// Things that don't suit a teenager trying to GAIN weight, or that nobody would search for.
const DROP = /\bNS as to\b|diet\b|dietetic|low calorie|reduced calorie|sugar free|sugar-free|sugar substitute|fat free|fat-free|nonfat|lowfat|low fat|light\b|\blite\b|reduced (fat|sugar|sodium|calorie)|low sodium|unsalted|lightly salted|no salt|herbalife|slim ?fast|south beach|alcohol|wine|beer|liquor|rum\b|whiskey|vodka|bourbon|brandy|margarita|energy drink|baby|infant|toddler|human|breast milk|school lunch|squirrel|opossum|raccoon|beaver|armadillo|muskrat|turtle|frog|bear\b|caribou|moose|tripe|chitterlings|brains?|tongue|tail\b|feet|head cheese|blood|stomach|kidney,|gizzard|animal fat or meat drippings|cooking spray|margarine|skin and breading removed|skin from|from all pieces|made with olestra|dry mix|whale|seal\b|puerto rican|excluding\s+carr?or?r?ts|groundhog|wild pig|fat back|scrapple|lambsquarter|porcupine|poke greens|coffee|espresso|caffein|cappuccino|latte|mocha|artificial|as ingredient|for use (on|with)|on a sandwich|puerto rico/i;

const BRANDS = {
  "McDONALD'S": "McDonald's", 'BURGER KING': 'Burger King', "WENDY'S": "Wendy's", SUBWAY: 'Subway', KFC: 'KFC', POPEYES: 'Popeyes',
  'TACO BELL': 'Taco Bell', 'PIZZA HUT': 'Pizza Hut', "DOMINO'S": "Domino's", 'LITTLE CAESARS': 'Little Caesars', "PAPA JOHN'S": "Papa John's",
  'CHICK-FIL-A': 'Chick-fil-A', "ARBY'S": "Arby's", DIGIORNO: 'DiGiorno', "DENNY'S": "Denny's", "APPLEBEE'S": "Applebee's", 'OLIVE GARDEN': 'Olive Garden',
  "T.G.I. FRIDAY'S": "TGI Friday's", 'CRACKER BARREL': 'Cracker Barrel', "CARRABBA'S ITALIAN GRILL": "Carrabba's", 'ON THE BORDER': 'On The Border',
};

function clean(name) {
  let n = name;
  for (const [k, v] of Object.entries(BRANDS)) if (n.startsWith(k)) n = n.replace(k, v).replace(/^([^,]+?), /, '$1 ');
  n = n
    .replace(/^Restaurant, (\w+), /, '$1 restaurant ')
    .replace(/^Restaurant, family style, /, 'Restaurant ')
    .replace(/^Fast foods?, |^Fast Foods?, /, 'Fast food ')
    .replace(/^Snacks, /, '')
    .replace(/, NFS\b/g, '')
    .replace(/ including carrots, broccoli,?( and\/or| or| and)? dark[- ]green leafy/g, '')
    .replace(/cream sauce, white sauce, or mushroom sauce|cream, white, or soup-based sauce/g, 'cream sauce')
    .replace(/chicken or turkey/gi, 'chicken')
    .replace(/dark[- ]green (leafy )?vegetables/g, 'greens')
    .replace(/tomatoes and\/or tomato-based sauce/g, 'tomato sauce')
    .replace(/tomato-based sauce/g, 'tomato sauce')
    .replace(/soy-based? sauce/g, 'soy sauce')
    .replace(/; no potatoes/g, '')
    .replace(/fast food \/ restaurant/g, 'restaurant')
    .replace(/skin \/ coating eaten/g, 'with skin')
    .replace(/skin \/ coating not eaten|skin not eaten/g, 'no skin')
    .replace(/skin eaten/g, 'with skin')
    .replace(/, from raw\b/g, '')
    .replace(/from pre-cooked/g, 'pre-cooked')
    .replace(/baked, broiled, or roasted|baked or broiled|baked or roasted/g, 'baked')
    .replace(/Hot chocolate \/ cocoa/g, 'Hot chocolate')
    .replace(/chappatti or roti/g, 'roti (chapati)')
    .replace(/, no added fat/g, ', plain')
    .replace(/, fat added/g, ', with butter or oil')
    .replace(/(garden salad[^,]*), .*$/i, '$1')
    .replace(/lettuce, salad with (.*), with or without other vegetables, no dressing/i, 'Salad with $1')
    .replace(/, and\/or/g, ' or').replace(/ and\/or /g, ' or ')
    .replace(/ready-to-eat/g, 'ready to eat')
    .replace(/M&M MARS, |MARS SNACKFOOD US, /g, '')
    .replace(/;/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/,+/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/, plain, plain/g, ', plain')
    .trim();
  // Shouted brand words inside SR names (CLIF BAR, KASHI GOLEAN)
  n = n.replace(/\b[A-Z][A-Z'&]{3,}\b/g, (w) => w[0] + w.slice(1).toLowerCase());
  return n[0].toUpperCase() + n.slice(1);
}

/* ---------- portions ---------- */
const POOR = /fl oz|cubic inch|linear inch|\binch\b|\boz\b|ounce|thin slice|surface/i;
function tidyPortions(list, group) {
  const seen = new Set();
  const all = list
    .filter((p) => p.g >= 2 && p.g <= 1500 && p.label && !/quantity not specified|guideline|yield|individual school|package yields/i.test(p.label))
    .map((p) => ({ label: p.label.replace(/\s+/g, ' ').replace(/, NFS/g, '').replace(/serving serving.*/, 'serving').replace(/, any size.*/, '').replace(/tablespoon/, 'tbsp').replace(/teaspoon/, 'tsp').replace(/"/g, '″').trim().slice(0, 44), g: Math.round(p.g * 10) / 10 }))
    .filter((p) => !seen.has(p.label) && seen.add(p.label));
  const spoon = group === G['Sauces & spreads'] ? all.findIndex((p) => /tbsp/i.test(p.label)) : -1;
  const best = spoon >= 0 ? spoon : all.findIndex((p) => !POOR.test(p.label) && p.g >= 12);
  if (best > 0) all.unshift(...all.splice(best, 1));
  return all.slice(0, 4).map((p) => [p.label, p.g]);
}

/* ---------- vitamins and minerals, per 100 g ---------- */
// Same order as MICROS in src/lib/nutrients.ts:
// fibre g, vit A ug, vit C mg, vit D ug, vit E mg, B12 ug, folate ug, calcium mg, iron mg, magnesium mg, potassium mg, zinc mg
const FNDDS_MICROS = ['291', '320', '401', '328', '323', '418', '435', '301', '303', '304', '306', '309'];
const SR_MICROS = ['1079', '1106', '1162', '1114', '1109', '1178', '1190', '1087', '1089', '1090', '1092', '1095'];
const NO_MICROS = FNDDS_MICROS.map(() => 0);
/** Two decimals under 1 (B12, vitamin D), one under 10, whole numbers above. Keeps the file small. */
const tidy = (n) => (n < 1 ? Math.round(n * 100) / 100 : n < 10 ? Math.round(n * 10) / 10 : Math.round(n));

/* ---------- FNDDS ---------- */
const F = (f) => join(fnddsDir, f);
const S = (f) => join(srDir, f);
const nut = (dir, ids) => {
  const m = new Map();
  for (const r of csv(join(dir, 'food_nutrient.csv'))) {
    const i = ids.indexOf(r.nutrient_id);
    if (i < 0) continue;
    if (!m.has(r.fdc_id)) m.set(r.fdc_id, ids.map(() => 0));
    m.get(r.fdc_id)[i] = Number(r.amount) || 0;
  }
  return m;
};

const fFoods = csv(F('food.csv'));
const fNut = nut(fnddsDir, ['208', '203', '205', '204']);
const fMic = nut(fnddsDir, FNDDS_MICROS);
const codeOf = new Map(csv(F('survey_fndds_food.csv')).map((r) => [r.fdc_id, r.food_code]));
const idOfCode = new Map([...codeOf].map(([id, code]) => [code, id]));
const inputs = new Map();
for (const r of csv(F('input_food.csv'))) {
  if (!inputs.has(r.fdc_id)) inputs.set(r.fdc_id, []);
  inputs.get(r.fdc_id).push([r.sr_code, r.sr_description]);
}
/** 0 = vegetarian, 1 = has egg, 2 = has meat or fish. Looks through nested recipes. */
function dietOf(id, name, depth = 0) {
  if (isMeat(name)) return 2;
  let d = isEgg(name) ? 1 : 0;
  if (depth < 4)
    for (const [code, desc] of inputs.get(id) ?? []) {
      const nested = idOfCode.get(code);
      d = Math.max(d, nested && nested !== id ? dietOf(nested, desc, depth + 1) : isMeat(desc) ? 2 : isEgg(desc) ? 1 : 0);
      if (d === 2) return 2;
    }
  return d;
}
const fPort = new Map();
for (const r of csv(F('food_portion.csv'))) {
  if (!fPort.has(r.fdc_id)) fPort.set(r.fdc_id, []);
  fPort.get(r.fdc_id).push({ seq: Number(r.seq_num), label: r.portion_description, g: Number(r.gram_weight) });
}
fPort.forEach((l) => l.sort((a, b) => a.seq - b.seq));

const out = [];
const names = new Set();
const r1 = (n) => Math.round(n * 10) / 10;
function push(name, group, diet, n, portions, score, micros = NO_MICROS) {
  const key = name.toLowerCase();
  if (names.has(key)) return false;
  names.add(key);
  out.push([name, group, diet, Math.round(n[0]), r1(n[1]), r1(n[2]), r1(n[3]), portions, score, micros.map(tidy)]);
  return true;
}

// 1. Hand-picked athlete staples, with friendly names, on top.
const byDesc = new Map(fFoods.map((f) => [f.description, f]));
const missing = [];
for (const [name, source, group, portions, per100] of PICKS) {
  const f = byDesc.get(source);
  if (!f || !fNut.has(f.fdc_id)) { missing.push(source); continue; }
  if (!(group in G)) throw new Error(`Unknown group ${group}`);
  const diet = Math.max(dietOf(f.fdc_id, source), isMeat(name) ? 2 : 0);
  push(name, G[group], diet, per100 ?? fNut.get(f.fdc_id), portions ?? tidyPortions(fPort.get(f.fdc_id) ?? [], group), 3, fMic.get(f.fdc_id));
}
if (missing.length) {
  for (const m of missing) {
    const w = m.toLowerCase().split(/[ ,]+/).filter((x) => x.length > 3).slice(0, 2);
    console.error(`MISSING ${m}\n   try: ${fFoods.filter((f) => w.every((x) => f.description.toLowerCase().includes(x))).map((f) => f.description).slice(0, 7).join(' | ')}`);
  }
  process.exit(1);
}

// 2. Everything else that passes the filters.
const STAPLE = new Set([0, 1, 3, 4, 6]);
for (const f of fFoods) {
  const group = groupFor(Number(f.food_category_id));
  if (group === null || DROP.test(f.description) || !fNut.has(f.fdc_id)) continue;
  const n = fNut.get(f.fdc_id);
  if (n[0] < 5) continue;
  const portions = tidyPortions(fPort.get(f.fdc_id) ?? [], group);
  if (!portions.length) continue;
  push(clean(f.description), group, dietOf(f.fdc_id, f.description), n, portions, STAPLE.has(group) ? 1 : 0, fMic.get(f.fdc_id));
}
const fromFndds = out.length;

// 3. Fast food, restaurant and packaged snacks from SR Legacy.
const srNut = nut(srDir, ['1008', '1003', '1005', '1004']);
const srMic = nut(srDir, SR_MICROS);
const srPort = new Map();
for (const r of csv(S('food_portion.csv'))) {
  if (!srPort.has(r.fdc_id)) srPort.set(r.fdc_id, []);
  const amt = Number(r.amount) || 1;
  srPort.get(r.fdc_id).push({ seq: Number(r.seq_num), label: `${amt} ${r.modifier || r.portion_description}`.trim(), g: Number(r.gram_weight) });
}
srPort.forEach((l) => l.sort((a, b) => a.seq - b.seq));
for (const f of csv(S('food.csv'))) {
  const group = { 21: G['Fast food'], 25: G['Fast food'], 23: G['Snacks & sweets'] }[f.food_category_id];
  if (group === undefined || DROP.test(f.description) || !srNut.has(f.fdc_id)) continue;
  const portions = tidyPortions(srPort.get(f.fdc_id) ?? [], group);
  if (!portions.length) continue;
  push(clean(f.description), group, isMeat(f.description) ? 2 : isEgg(f.description) ? 1 : 0, srNut.get(f.fdc_id), portions, 0, srMic.get(f.fdc_id));
}

writeFileSync('src/data/foods.json', JSON.stringify({ groups: GROUPS, foods: out }));
const size = readFileSync('src/data/foods.json').length;
console.log(`${out.length} foods (${PICKS.length} picks, ${fromFndds - PICKS.length} everyday, ${out.length - fromFndds} fast food/snacks), ${(size / 1024).toFixed(0)} KB`);
console.log(GROUPS.map((g, i) => `${g}: ${out.filter((f) => f[1] === i).length}`).join(' · '));
console.log('veg/egg/meat:', [0, 1, 2].map((d) => out.filter((f) => f[2] === d).length).join('/'));
