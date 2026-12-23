// Adds up calories and macros for every recipe and prep box from foods.json.
// Usage: node scripts/build-recipes.mjs   (run after build-foods.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { PREP_MENUS, RECIPES, V1_PARTS } from './recipe-source.mjs';

const { foods } = JSON.parse(readFileSync('src/data/foods.json', 'utf8'));
const byName = new Map(foods.map((f) => [f[0], f]));
// Not in the picks as dry weight: rolled oats, standard label values per 100 g.
// Vitamins and minerals: USDA SR Legacy, "Cereals, oats, regular and quick, not fortified, dry".
byName.set('Oats, dry', ['Oats, dry', 0, 0, 379, 13.2, 67.7, 6.5, [], 0, [10.1, 0, 0, 0, 0.42, 0, 32, 52, 4.25, 138, 362, 3.64]]);
const tidy = (n) => (n < 1 ? Math.round(n * 100) / 100 : n < 10 ? Math.round(n * 10) / 10 : Math.round(n));

function total(parts, label) {
  const t = { calories: 0, protein: 0, carbs: 0, fat: 0, diet: 0 };
  const micros = Array(12).fill(0);
  let eggs = 0;
  for (const [name, g] of parts) {
    if (name === 'Boiled egg' || name === 'Fried egg') eggs += g / 50;
    if (name === 'Scrambled eggs') eggs += g / 60;
    const f = byName.get(name);
    if (!f) throw new Error(`${label}: "${name}" is not in foods.json`);
    t.calories += (f[3] * g) / 100;
    t.protein += (f[4] * g) / 100;
    t.carbs += (f[5] * g) / 100;
    t.fat += (f[6] * g) / 100;
    t.diet = Math.max(t.diet, f[2]);
    f[9].forEach((v, i) => { micros[i] += (v * g) / 100; });
  }
  return { calories: Math.round(t.calories / 5) * 5, protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat), diet: t.diet, micros: micros.map(tidy), ...(eggs ? { eggs: Math.round(eggs) } : {}) };
}

const V1_TAGS = { 'r-eggs-toast': ['prep'], 'r-pb-oatmeal': ['microwave'], 'r-pb-banana-toast': [], 'r-chicken-rice': ['microwave', 'prep'], 'r-tuna-sandwich': ['no-cook', 'pantry'], 'r-lentil-curry': ['pantry', 'prep'], 'r-pasta-meat': ['prep'], 'r-pb-sandwich': ['no-cook'], 'r-apple-pb': ['no-cook'], 'r-carrots-hummus': ['no-cook'], 'r-trail-mix': ['no-cook'], 'r-yogurt-granola': ['no-cook'], 'r-daily-gainer': ['no-cook', 'prep'], 'r-choc-pb': ['no-cook'], 'r-berry-yogurt': ['no-cook'] };
const v1 = JSON.parse(readFileSync('scripts/recipes-v1.json', 'utf8')).map((r) => {
  const t = total(V1_PARTS[r.id], r.id);
  // Keep the calories and protein you already know; only add what was missing.
  if (Math.abs(t.calories - r.calories) > r.calories * 0.2) console.warn(`check ${r.id}: listed ${r.calories}, adds up to ${t.calories}`);
  return { ...r, carbs: t.carbs, fat: t.fat, diet: t.diet, micros: t.micros, ...(t.eggs ? { eggs: t.eggs } : {}), tags: V1_TAGS[r.id] ?? [] };
});
const added = RECIPES.map(({ parts, tip, ...r }) => ({ ...r, ...total(parts, r.id), ...(tip ? { tip } : {}) }));
const ids = new Set();
for (const r of [...v1, ...added]) {
  if (ids.has(r.id)) throw new Error(`Duplicate id ${r.id}`);
  ids.add(r.id);
}
writeFileSync('src/data/recipes.json', JSON.stringify([...v1, ...added]));

const menus = PREP_MENUS.map((m) => ({
  ...m,
  items: m.items.map(({ parts, exact, ...i }) => {
    const t = total(parts, `${m.id}/${i.id}`);
    if (exact) [t.calories, t.protein] = exact;
    if (i.for === 'veg' && t.diet > 0) throw new Error(`${m.id}/${i.id} is not meat- and egg-free`);
    // What's actually in it, e.g. "Milk, banana, oats, peanut butter".
    const what = parts.length > 1 ? parts.map(([n]) => n.split(',')[0].toLowerCase()).join(', ') : undefined;
    return { ...i, ...t, ...(what ? { what: what[0].toUpperCase() + what.slice(1) } : {}) };
  }),
}));
writeFileSync('src/data/prep.json', JSON.stringify(menus));

for (const r of [...v1, ...added]) console.log(`${r.category.padEnd(10)} ${String(r.calories).padStart(4)} cal ${String(r.protein).padStart(3)}g P ${String(r.carbs).padStart(3)}g C ${String(r.fat).padStart(3)}g F  d${r.diet} ${String(r.prepMinutes).padStart(2)}m  ${r.name}`);
for (const m of menus) console.log(m.name, '|', m.items.map((i) => `${i.count}x ${i.name} ${i.calories}cal ${i.protein}g d${i.diet}`).join(' | '));
console.log(ids.size, 'recipes');
