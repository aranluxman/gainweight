// Source for src/data/recipes.json and src/data/prep.json.
// `parts` are [food name in foods.json, grams]. Calories and macros are added up from them, never typed by hand.
const egg = (n) => ['Boiled egg', 50 * n];
const fried = (n) => ['Fried egg', 50 * n];
const scr = (n) => ['Scrambled eggs', 60 * n];
const toast = (n) => ['Whole wheat toast', 28 * n];
const bread = (n) => ['Whole wheat bread', 32 * n];
const pb = (tbsp) => ['Peanut butter', 16 * tbsp];
const milk = (cups) => ['Whole milk', 244 * cups];
const rice = (cups) => ['White rice, cooked', 163 * cups];
const pasta = (cups) => ['Pasta, cooked', 140 * cups];
const butter = (tbsp) => ['Butter', 14 * tbsp];
const oil = (tbsp) => ['Olive oil', 14 * tbsp];
const sauce = (cups) => ['Pasta sauce', 260 * cups];
const cheddar = (g) => ['Cheddar cheese', g];
const banana = (n) => ['Banana', 118 * n];
const oats = (cups) => ['Oats, dry', 40 * cups * 2];
const honey = (tbsp) => ['Honey', 21 * tbsp];
const tortilla = (n) => ['Flour tortilla', 72 * n];
const chickpeas = (cups) => ['Chickpeas, canned', 160 * cups];
const greek = (cups) => ['Greek yogurt, plain', 230 * cups];

/** Parts for the original v1 recipes: only carbs, fat and the veg/egg/meat flag come from here. */
export const V1_PARTS = {
  'r-eggs-toast': [egg(3), toast(2)],
  'r-egg-wrap': [scr(2), tortilla(1), cheddar(21)],
  'r-pb-oatmeal': [oats(0.5), milk(1), pb(2), banana(0.5)],
  'r-pb-banana-toast': [toast(2), pb(2), banana(1)],
  'r-chicken-rice': [rice(1.5), ['Chicken breast, cooked', 150], ['Corn', 80], butter(0.33)],
  'r-tuna-sandwich': [['Tuna, canned in water', 120], ['Mayonnaise', 14], bread(2), ['Chocolate milk', 250]],
  'r-paneer-wrap': [['Paneer', 100], tortilla(1), oil(0.33)],
  'r-egg-fried-rice': [rice(1.5), scr(2), oil(1), ['Green peas', 80]],
  'r-butter-rice-chicken': [rice(1.5), butter(1), ['Chicken breast, cooked', 150], ['Broccoli, steamed', 156]],
  'r-lentil-curry': [['Lentils, cooked', 200], rice(1.5), oil(1), sauce(0.5)],
  'r-pasta-meat': [pasta(2), ['Ground beef, cooked', 100], sauce(0.5), ['Mozzarella cheese', 10]],
  'r-pb-sandwich': [bread(2), pb(2)],
  'r-apple-pb': [['Apple', 182], pb(2)],
  'r-carrots-hummus': [['Carrots, raw', 140], ['Hummus', 60], ['Whole wheat bread', 40]],
  'r-trail-mix': [['Trail mix', 75]],
  'r-yogurt-granola': [greek(0.75), ['Granola', 55], honey(1)],
  'r-daily-gainer': [milk(1), banana(1), oats(0.5), pb(2)],
  'r-choc-pb': [['Chocolate milk', 250], banana(1), pb(2), oats(0.25)],
  'r-berry-yogurt': [milk(1), greek(0.75), ['Strawberries', 150], banana(1), honey(1)],
};

const GREEN = '#22C55E', ORANGE = '#F97316', BLUE = '#3B82F6', PURPLE = '#A855F7', PINK = '#EC4899', YELLOW = '#EAB308', TEAL = '#14B8A6', RED = '#EF4444';
const r = (id, category, name, prepMinutes, color, tags, ingredients, steps, parts, tip) => ({ id: `r-${id}`, category, name, prepMinutes, color, tags, ingredients, steps, parts, tip });

// Tags: no-cook, microwave, one-pot, pantry (shelf food), freezer, prep (good cold or reheated)
export const RECIPES = [
  // ---------- Breakfast ----------
  r('eggs-pb-toast', 'breakfast', 'Boiled eggs + PB toast', 12, GREEN, ['prep'],
    ['2 boiled eggs', '2 slices whole wheat bread', '2 tbsp peanut butter', '1 glass whole milk'],
    ['Peel 2 eggs from your Sunday batch.', 'Toast the bread, spread the peanut butter.', 'Eat it all with the milk.'],
    [egg(2), toast(2), pb(2), milk(1)], 'With pre-boiled eggs this takes 3 minutes.'),
  r('cheesy-eggs-bagel', 'breakfast', 'Cheesy egg bagel', 6, YELLOW, [],
    ['1 bagel', '2 eggs', '1 slice cheddar', '1 tsp butter'],
    ['Toast the bagel.', 'Fry the eggs in butter, cheese on top until it melts.', 'Stack it, squash it, eat it.'],
    [['Bagel', 95], fried(2), cheddar(21), butter(0.33)]),
  r('overnight-oats', 'breakfast', 'Overnight oats', 3, PURPLE, ['no-cook', 'prep'],
    ['1/2 cup oats', '3/4 cup whole milk', '1/2 cup Greek yogurt', '1 tbsp honey', '1 banana'],
    ['Put oats, milk, yogurt and honey in a jar.', 'Shake it, put it in the fridge overnight.', 'In the morning, slice the banana on top.'],
    [oats(0.5), milk(0.75), greek(0.5), honey(1), banana(1)], 'Make 3 jars on Sunday. They keep 3 to 4 days.'),
  r('choc-oats', 'breakfast', 'Nutella banana oatmeal', 3, ORANGE, ['microwave'],
    ['3/4 cup oats', '1 1/4 cups whole milk', '1 tbsp Nutella', '1 banana'],
    ['Oats and milk in a big bowl.', 'Microwave 2 to 3 minutes, stir halfway.', 'Stir in Nutella, slice the banana on top.'],
    [oats(0.75), milk(1.25), ['Nutella', 18], banana(1)]),
  r('mug-eggs', 'breakfast', '2 minute mug eggs', 3, TEAL, ['microwave'],
    ['3 eggs', '2 tbsp milk', '1 handful shredded cheddar', '2 slices toast', '1 tbsp butter'],
    ['Whisk eggs, milk and cheese in a big mug.', 'Microwave 45 seconds, stir, then 30 to 45 more until set.', 'Eat with buttered toast.'],
    [scr(3), cheddar(28), toast(2), butter(0.66)], 'Eggs puff up, so use a big mug.'),
  r('french-toast', 'breakfast', 'Lazy French toast', 10, RED, [],
    ['3 slices bread', '2 eggs', '1/4 cup milk', '1 tbsp butter', '2 tbsp honey or maple syrup'],
    ['Whisk eggs and milk on a plate.', 'Dip the bread on both sides.', 'Fry in butter 2 minutes a side, syrup on top.'],
    [bread(3), egg(2), milk(0.25), butter(1), honey(2)], 'Good Saturday breakfast before a long day.'),
  r('cereal-bowl', 'breakfast', 'Big granola bowl', 1, PINK, ['no-cook'],
    ['1 cup granola', '1 cup whole milk', '1 banana'],
    ['Pour, slice, eat. That is it.'],
    [['Granola', 110], milk(1), banana(1)], 'For the mornings you woke up late. Never skip.'),
  r('avocado-egg-toast', 'breakfast', 'Avocado egg toast', 8, GREEN, [],
    ['2 slices whole wheat bread', '1/2 avocado', '2 eggs', '1 tsp butter', 'Salt, pepper'],
    ['Toast the bread, mash the avocado on it.', 'Fry the eggs in butter, slide them on top.', 'Salt and pepper.'],
    [toast(2), ['Avocado', 75], fried(2), butter(0.33)]),
  r('paneer-paratha', 'breakfast', 'Paratha with paneer', 8, ORANGE, ['freezer'],
    ['2 frozen parathas', '75 g paneer, crumbled', '1/4 cup yogurt', 'Pickle or ketchup'],
    ['Heat the parathas in a dry pan, 2 minutes a side.', 'Warm the paneer in the same pan with a pinch of salt.', 'Scoop paneer with paratha, dip in yogurt.'],
    [['Paratha', 158], ['Paneer', 75], greek(0.25)], 'Great veggie Thursday breakfast.'),

  // ---------- Lunch ----------
  r('chickpea-pasta', 'lunch', 'Chickpea pasta', 12, RED, ['pantry', 'prep'],
    ['2 cups cooked pasta', '1/2 can chickpeas, rinsed', '3/4 cup pasta sauce', '1 handful shredded cheese'],
    ['Boil the pasta (about 10 minutes).', 'Heat the sauce with the chickpeas in the same pot.', 'Mix, cheese on top, done.'],
    [pasta(2), chickpeas(0.75), sauce(0.75), ['Mozzarella cheese', 28]], 'Everything here lives in the basement or fridge for weeks. Works cold at school too.'),
  r('broccoli-egg-pasta', 'lunch', 'Pasta, broccoli and boiled egg', 14, GREEN, ['one-pot', 'prep'],
    ['2 cups cooked pasta', '1 cup frozen broccoli', '2 boiled eggs', '1 tbsp butter', '1 handful shredded cheese'],
    ['Boil the pasta. Drop the broccoli in for the last 3 minutes.', 'Drain, stir in butter and cheese.', 'Slice the boiled eggs on top.'],
    [pasta(2), ['Broccoli, steamed', 156], egg(2), butter(1), cheddar(28)]),
  r('chicken-wrap', 'lunch', 'Leftover chicken wrap', 5, BLUE, ['prep'],
    ['1 large tortilla', '1 cup cooked chicken', '1 handful shredded cheese', '1 tbsp mayo', 'Lettuce or cucumber'],
    ['Mayo on the tortilla.', 'Chicken, cheese and veg in the middle.', 'Roll tight, wrap in foil for school.'],
    [tortilla(1), ['Chicken breast, cooked', 130], cheddar(28), ['Mayonnaise', 14]]),
  r('grilled-cheese-soup', 'lunch', 'Grilled cheese + milk', 7, YELLOW, [],
    ['2 slices bread', '2 slices cheddar', '1 tbsp butter', '1 glass whole milk'],
    ['Butter the outsides of the bread, cheese inside.', 'Fry on medium 3 minutes a side.', 'Milk on the side.'],
    [bread(2), cheddar(50), butter(1), milk(1)]),
  r('rice-beans-cheese', 'lunch', 'Rice, beans and cheese bowl', 4, PURPLE, ['microwave', 'pantry'],
    ['1 1/2 cups cooked rice', '1/2 can black beans, rinsed', '1 handful shredded cheese', 'Salsa', '1/2 avocado (optional)'],
    ['Rice and beans in a bowl, microwave 2 minutes.', 'Cheese and salsa on top.', 'Add avocado if you have it.'],
    [rice(1.5), ['Black beans', 130], cheddar(28), ['Avocado', 75]], 'Rice + beans together give complete protein with no meat.'),
  r('chickpea-wrap', 'lunch', 'Smashed chickpea wrap', 5, TEAL, ['no-cook', 'pantry'],
    ['1/2 can chickpeas, rinsed', '1 tbsp mayo', '1 large tortilla', '1 slice cheddar', 'Salt, pepper, squeeze of lemon'],
    ['Smash the chickpeas with a fork.', 'Mix with mayo, salt, pepper and lemon.', 'Tortilla, cheese, chickpeas. Roll.'],
    [chickpeas(0.75), ['Mayonnaise', 14], tortilla(1), cheddar(21)]),
  r('ramen-upgrade', 'lunch', 'Upgraded ramen', 7, ORANGE, ['one-pot', 'pantry'],
    ['1 pack instant ramen', '2 eggs', '1/2 cup frozen peas or corn', '1 slice cheese (trust me)'],
    ['Cook the ramen with the frozen veg.', 'Crack in the eggs, 2 to 3 minutes, no stirring.', 'Melt the cheese on top.'],
    [['Instant ramen', 500], egg(2), ['Green peas', 80], cheddar(21)], 'Use half the flavour pack: a full one is very salty.'),
  r('tuna-pasta', 'lunch', 'Cold tuna pasta', 12, BLUE, ['pantry', 'prep'],
    ['2 cups cooked pasta', '1 can tuna, drained', '2 tbsp mayo', '1/2 cup canned corn'],
    ['Cook the pasta, rinse it cold.', 'Mix in tuna, mayo and corn.', 'Pack in a container with an ice pack.'],
    [pasta(2), ['Tuna, canned in water', 120], ['Mayonnaise', 28], ['Corn', 82]]),
  r('naan-pizza', 'lunch', 'Naan pizza', 10, RED, [],
    ['1 naan', '1/4 cup pasta sauce', '1/2 cup shredded mozzarella', 'Any leftover veg'],
    ['Sauce, cheese and veg on the naan.', 'Oven or toaster oven at 425 F for 8 minutes.', 'Fold it like a real one.'],
    [['Naan', 90], sauce(0.25), ['Mozzarella cheese', 56]]),
  r('quesadilla', 'lunch', 'Bean and cheese quesadilla', 6, ORANGE, ['pantry'],
    ['1 large tortilla', '1/2 cup shredded cheese', '1/2 cup kidney or black beans', '1 tsp oil', 'Salsa'],
    ['Cheese and beans on half the tortilla, fold it.', 'Fry in oil 2 to 3 minutes a side.', 'Cut in 3, dip in salsa.'],
    [tortilla(1), cheddar(56), ['Kidney beans', 90], oil(0.33)]),

  // ---------- Dinner ----------
  r('one-pot-pasta', 'dinner', 'Pasta + jar sauce + chickpeas + egg', 14, RED, ['pantry'],
    ['2 cups cooked pasta', '1 cup pasta sauce', '1/2 can chickpeas', '1 cup broccoli', '1 boiled egg'],
    ['Boil the pasta. Boil the egg and steam the broccoli over the same pot.', 'Heat the sauce with the chickpeas.', 'Pour everything together, egg on top.'],
    [pasta(2), sauce(1), chickpeas(0.75), ['Broccoli, steamed', 156], egg(1)], 'Your exact idea: broccoli, egg, chickpeas, pasta, sauce. One big bowl.'),
  r('sheet-pan-chicken', 'dinner', 'Sheet pan chicken and potatoes', 35, GREEN, ['prep'],
    ['2 chicken thighs', '1 large potato, cubed', '1 cup broccoli', '1 1/2 tbsp oil', 'Salt, garlic powder, paprika'],
    ['Oven to 425 F. Everything on one tray with oil and spices.', 'Bake 30 minutes. Add the broccoli for the last 12.', 'Chicken is done at 165 F (74 C) inside.'],
    [['Chicken thigh, cooked', 150], ['Baked potato', 250], ['Broccoli, steamed', 156], oil(1.5)], '5 minutes of work, 30 minutes of homework while it cooks.'),
  r('beef-rice-bowl', 'dinner', 'Ground beef rice bowl', 12, ORANGE, ['prep'],
    ['1 1/2 cups cooked rice', '120 g ground beef', '1 tbsp soy sauce', '1 tsp honey', '1/2 cup frozen peas', '1 fried egg'],
    ['Brown the beef 6 minutes until no pink is left.', 'Add peas, soy sauce and honey, 2 more minutes.', 'Over rice, fried egg on top.'],
    [rice(1.5), ['Ground beef, cooked', 100], honey(0.33), ['Green peas', 80], fried(1)]),
  r('chickpea-curry', 'dinner', 'Chickpea curry with rice', 14, YELLOW, ['one-pot', 'pantry', 'prep'],
    ['1/2 can chickpeas', '1/2 cup pasta sauce or canned tomato', '2 tsp curry powder', '1 tbsp oil', '1 1/2 cups cooked rice', '1/4 cup yogurt'],
    ['Heat the oil, stir in the curry powder for 30 seconds.', 'Add chickpeas and sauce, simmer 8 minutes.', 'Over rice, yogurt on top.'],
    [chickpeas(0.75), sauce(0.5), oil(1), rice(1.5), greek(0.25)]),
  r('salmon-rice', 'dinner', 'Salmon, butter rice and peas', 16, PINK, [],
    ['1 salmon fillet', '1 1/2 cups cooked rice', '1 tbsp butter', '1/2 cup frozen peas', 'Soy sauce or lemon'],
    ['Oven at 400 F, salmon in for 12 to 14 minutes.', 'Microwave the rice and peas with the butter.', 'Salmon on top, splash of soy sauce.'],
    [['Salmon, baked', 130], rice(1.5), butter(1), ['Green peas', 80]]),
  r('mac-chicken', 'dinner', 'Mac and cheese + chicken + peas', 12, YELLOW, ['one-pot'],
    ['1 1/2 cups mac and cheese (boxed)', '1 cup cooked chicken', '1/2 cup frozen peas'],
    ['Make the box. Add the peas for the last 2 minutes of boiling.', 'Stir in the chicken.'],
    [['Mac and cheese', 345], ['Chicken breast, cooked', 100], ['Green peas', 80]]),
  r('dal-roti', 'dinner', 'Dal with roti and rice', 15, ORANGE, ['pantry', 'prep'],
    ['1 1/2 cups dal', '2 rotis', '1 cup cooked rice', '1 tsp butter or ghee'],
    ['Heat the dal (home made or leftover).', 'Warm the rotis with butter.', 'Rice first, then mop up with roti.'],
    [['Dal', 300], ['Roti (chapati)', 90], rice(1), butter(0.33)]),
  r('paneer-peas-rice', 'dinner', 'Paneer, peas and rice', 14, GREEN, ['one-pot'],
    ['120 g paneer, cubed', '1/2 cup frozen peas', '1/2 cup pasta sauce', '1 tsp curry powder', '1 tbsp oil', '1 1/2 cups cooked rice'],
    ['Fry the paneer in oil until golden.', 'Add peas, sauce and curry powder, 6 minutes.', 'Over rice.'],
    [['Paneer', 120], ['Green peas', 80], sauce(0.5), oil(1), rice(1.5)], 'High protein with no meat: a perfect Thursday dinner.'),
  r('nuggets-plate', 'dinner', 'Freezer night: nuggets, fries, peas', 20, RED, ['freezer'],
    ['8 chicken nuggets', '1 plate frozen fries', '1/2 cup frozen peas', '1 glass whole milk'],
    ['Everything frozen on one tray, 20 minutes at 425 F.', 'Microwave the peas.', 'Milk on the side.'],
    [['Chicken nuggets', 128], ['French fries, frozen', 120], ['Green peas', 80], milk(1)], 'Not every night. But a tired-night dinner beats a skipped dinner.'),
  r('loaded-potato', 'dinner', 'Loaded baked potato', 9, PURPLE, ['microwave'],
    ['1 large potato', '1/2 cup baked beans', '1/2 cup shredded cheddar', '1 tbsp butter'],
    ['Poke holes in the potato, microwave 7 to 8 minutes.', 'Split it, butter and salt.', 'Hot beans and cheese on top.'],
    [['Baked potato', 299], ['Baked beans, vegetarian', 127], cheddar(56), butter(1)]),

  // ---------- Snacks ----------
  r('eggs-cheese-crackers', 'snacks', '2 eggs + cheese string + banana', 1, GREEN, ['no-cook', 'prep'],
    ['2 boiled eggs (Sunday batch)', '1 cheese string', '1 banana'],
    ['Grab from the fridge, throw in your bag with an ice pack.'],
    [egg(2), ['Cheese string', 21], banana(1)]),
  r('roasted-chickpeas', 'snacks', 'Crunchy roasted chickpeas', 30, ORANGE, ['pantry', 'prep'],
    ['1/2 can chickpeas', '1 tbsp oil', 'Salt, paprika'],
    ['Rinse and dry the chickpeas really well.', 'Toss in oil, salt and paprika on a tray.', '425 F for 25 minutes, shake once.'],
    [chickpeas(0.75), oil(1)], 'Dry = crunchy. Wet = sad.'),
  r('pb-banana-wrap', 'snacks', 'PB banana wrap', 2, YELLOW, ['no-cook'],
    ['1 large tortilla', '2 tbsp peanut butter', '1 banana', '1 tsp honey'],
    ['Peanut butter and honey on the tortilla.', 'Whole banana in the middle, roll.', 'Cut in half for your bag.'],
    [tortilla(1), pb(2), banana(1), honey(0.33)]),
  r('choc-milk-granola', 'snacks', 'Chocolate milk + 2 granola bars', 1, PURPLE, ['no-cook'],
    ['1 cup chocolate milk', '2 granola bars'],
    ['Best 30 seconds of recovery after practice.'],
    [['Chocolate milk', 250], ['Granola bar', 70]]),
  r('energy-bites', 'snacks', 'No-bake energy bites', 10, TEAL, ['no-cook', 'prep'],
    ['1 cup oats', '1/2 cup peanut butter', '1/4 cup honey', '1/4 cup chocolate chips'],
    ['Mix everything in one bowl.', 'Roll into 12 balls.', 'Fridge 20 minutes. One serving is 3 balls.'],
    [oats(0.25), pb(2), honey(1), ['Dark chocolate', 11]], 'One bowl on Sunday = snacks for 4 days.'),
  r('pb-toast-milk', 'snacks', 'PB toast + milk', 3, RED, [],
    ['2 slices bread', '2 tbsp peanut butter', '1 glass whole milk'],
    ['Toast, spread, drink.'],
    [toast(2), pb(2), milk(1)], 'The best bedtime snack: slow protein from milk while you sleep.'),
  r('hummus-pita', 'snacks', 'Hummus and pita', 2, GREEN, ['no-cook'],
    ['1 large pita', '1/4 cup hummus', '1 cheese string'],
    ['Tear the pita, scoop the hummus.'],
    [['Pita', 60], ['Hummus', 62], ['Cheese string', 21]]),
  r('popcorn-nuts', 'snacks', 'Popcorn and peanuts', 3, YELLOW, ['microwave'],
    ['3 cups popcorn', '1 big handful peanuts'],
    ['Pop it, mix in the peanuts.'],
    [['Popcorn', 33], ['Peanuts', 40]], 'Movie snack that actually helps you gain.'),

  // ---------- Smoothies ----------
  r('big-gainer', 'smoothies', 'The Big Gainer', 4, ORANGE, ['no-cook'],
    ['1 1/2 cups whole milk', '1 banana', '3/4 cup oats', '3 tbsp peanut butter', '1 tbsp honey'],
    ['Oats first, blend them dry for 10 seconds.', 'Everything else in, blend 1 minute.'],
    [milk(1.5), banana(1), oats(0.75), pb(3), honey(1)], 'For days you missed a meal. Split it in two glasses.'),
  r('mango-lassi', 'smoothies', 'Mango lassi', 3, YELLOW, ['no-cook'],
    ['1 cup frozen mango', '1 cup Greek yogurt', '1/2 cup whole milk', '2 tbsp honey'],
    ['Blend until thick and smooth.'],
    [['Mango', 165], greek(1), milk(0.5), honey(2)]),
  r('banana-oat', 'smoothies', 'Banana oat milkshake', 3, TEAL, ['no-cook'],
    ['1 1/2 cups whole milk', '2 bananas', '1/2 cup oats', '1 tbsp honey'],
    ['Blend 1 minute. No nuts, so it is safe for a nut-free school.'],
    [milk(1.5), banana(2), oats(0.5), honey(1)]),
  r('avocado-choc', 'smoothies', 'Chocolate avocado shake', 3, GREEN, ['no-cook'],
    ['1 1/2 cups chocolate milk', '1/2 avocado', '1 banana'],
    ['Blend until silky. You cannot taste the avocado.'],
    [['Chocolate milk', 375], ['Avocado', 75], banana(1)]),
  r('nutella-shake', 'smoothies', 'Nutella banana shake', 3, RED, ['no-cook'],
    ['1 1/2 cups whole milk', '1 banana', '2 tbsp Nutella', '1/2 cup Greek yogurt'],
    ['Blend 45 seconds.'],
    [milk(1.5), banana(1), ['Nutella', 37], greek(0.5)]),
];

/* ------------------------------------------------------------------ *
 * Sunday meal prep: about an hour, covers Monday to Thursday.
 * Box items have `for`: 'main' (3 regular days) or 'veg' (the meat-free day).
 * ------------------------------------------------------------------ */
const eggsItem = { id: 'eggs', name: 'Boiled eggs (3)', meal: 'breakfast', count: 4, for: 'any', keepDays: 7, parts: [egg(3)] };
const smoothiePacks = { id: 'smoothie', name: 'Daily Gainer smoothie pack', meal: 'smoothie', count: 4, for: 'any', keepDays: 30, exact: [600, 22], parts: V1_PARTS['r-daily-gainer'] };
const eggStep = (extra) => ({ id: 'eggs', title: 'Boil 12 eggs', body: `Cover with cold water, bring to a boil, then set the timer for 9 minutes. ${extra ?? 'Cool in cold water, leave the shells on.'}`, timer: 9 });
const smoothieStep = { id: 'smoothie', title: 'Fill 4 smoothie bags', body: 'Each freezer bag: 1 sliced banana, 1/2 cup oats, 2 tbsp peanut butter. Freeze flat. On the day, add 1 cup milk and blend.' };
const coolStep = { id: 'cool', title: 'Cool, label, put away', body: 'Leave the lids open 20 to 30 minutes, then straight into the fridge (within 1 hour for rice). Freeze the Wednesday and Thursday boxes, and move each one to the fridge the night before.', timer: 25 };
const shopBase = [['12 eggs', 'Fridge'], ['Whole milk, 2 L', 'Fridge'], ['4 bananas', 'Fruit and veg'], ['Quick oats', 'Pantry'], ['Peanut butter', 'Pantry']];

export const PREP_MENUS = [
  {
    id: 'chicken-rice', name: 'Chicken rice bowls', blurb: 'The classic. One tray, one pot.', minutes: 60, color: GREEN,
    items: [
      { id: 'main', name: 'Chicken rice bowl', meal: 'lunch', count: 3, for: 'main', keepDays: 4, parts: [['Chicken breast, cooked', 140], rice(1.5), ['Broccoli, steamed', 100], butter(1)] },
      { id: 'veg', name: 'Chickpea curry rice bowl', meal: 'lunch', count: 1, for: 'veg', keepDays: 4, parts: [chickpeas(1), sauce(0.5), rice(1.5), oil(1)] },
      eggsItem, smoothiePacks,
    ],
    shopping: [['600 g chicken breast or thighs', 'Fridge'], ['Broccoli, fresh or frozen', 'Fruit and veg'], ['White rice', 'Pantry'], ['1 can chickpeas', 'Pantry'], ['Jar of pasta sauce', 'Pantry'], ['Butter', 'Fridge'], ...shopBase],
    steps: [
      { id: 'oven', title: 'Oven on, 425 F', body: 'Chicken on a tray with oil, salt, garlic powder and paprika.' },
      { id: 'rice', title: 'Start the rice', body: '2 cups dry rice with 3 cups water. Rice cooker, or pot with the lid on, low for 15 minutes.', timer: 15 },
      { id: 'chicken', title: 'Chicken in the oven', body: '22 to 25 minutes. It is done at 165 F (74 C) in the thickest part, with no pink.', timer: 22 },
      eggStep(),
      { id: 'veg', title: 'Chickpea curry (Thursday box)', body: 'In a small pot: 1 tbsp oil, 2 tsp curry powder, chickpeas, 1/2 cup sauce. Simmer 8 minutes. Keep it away from the chicken.', timer: 8 },
      { id: 'broccoli', title: 'Steam the broccoli', body: 'Microwave with a splash of water, lid on, for 3 minutes.', timer: 3 },
      { id: 'pack', title: 'Pack 4 boxes', body: 'Rice with butter first. 3 boxes get chicken and broccoli, 1 gets the chickpea curry.' },
      smoothieStep, coolStep,
    ],
  },
  {
    id: 'pasta-week', name: 'Big pasta week', blurb: 'Two pots. Hardest part is stirring.', minutes: 50, color: RED,
    items: [
      { id: 'main', name: 'Pasta with meat sauce', meal: 'lunch', count: 3, for: 'main', keepDays: 4, parts: [pasta(2), ['Ground beef, cooked', 90], sauce(0.5), ['Mozzarella cheese', 20]] },
      { id: 'veg', name: 'Chickpea tomato pasta', meal: 'lunch', count: 1, for: 'veg', keepDays: 4, parts: [pasta(2), chickpeas(0.75), sauce(0.5), ['Mozzarella cheese', 28]] },
      eggsItem, smoothiePacks,
    ],
    shopping: [['400 g lean ground beef or turkey', 'Fridge'], ['Shredded mozzarella', 'Fridge'], ['Pasta, 900 g bag', 'Pantry'], ['2 jars pasta sauce', 'Pantry'], ['1 can chickpeas', 'Pantry'], ...shopBase],
    steps: [
      { id: 'water', title: 'Big pot of water on', body: 'Salt it. Lid on so it boils faster.' },
      eggStep(),
      { id: 'veg', title: 'Chickpea sauce first (Thursday box)', body: 'Heat 1/2 cup sauce with the chickpeas for 5 minutes. Set it aside before you cook any meat.', timer: 5 },
      { id: 'pasta', title: 'Boil the pasta', body: 'About 500 g dry. Stop 1 minute early, because it softens again when you reheat it.', timer: 9 },
      { id: 'beef', title: 'Brown the beef', body: 'Medium-high for 7 minutes until no pink is left, pour in the rest of the sauce, simmer 5 more.', timer: 12 },
      { id: 'pack', title: 'Pack 4 boxes', body: '2 cups of pasta each. 3 with meat sauce, 1 with chickpeas. Cheese on top.' },
      smoothieStep, coolStep,
    ],
  },
  {
    id: 'burritos', name: 'Burrito batch', blurb: 'Freezer friendly. Eat it with one hand.', minutes: 55, color: ORANGE,
    items: [
      { id: 'main', name: 'Chicken rice burrito', meal: 'lunch', count: 3, for: 'main', keepDays: 4, parts: [tortilla(1), ['Chicken breast, cooked', 110], rice(0.75), ['Black beans', 60], cheddar(28)] },
      { id: 'veg', name: 'Bean and cheese burrito', meal: 'lunch', count: 1, for: 'veg', keepDays: 4, parts: [tortilla(1), ['Black beans', 150], rice(0.75), cheddar(40)] },
      eggsItem, smoothiePacks,
      { id: 'trail', name: 'Trail mix bag', meal: 'snack', count: 4, for: 'any', keepDays: 30, parts: [['Trail mix', 56]] },
    ],
    shopping: [['450 g chicken breast', 'Fridge'], ['Shredded cheddar', 'Fridge'], ['Large tortillas', 'Pantry'], ['1 can black beans', 'Pantry'], ['White rice', 'Pantry'], ['Salsa', 'Pantry'], ['Trail mix', 'Pantry'], ...shopBase],
    steps: [
      { id: 'rice', title: 'Start the rice', body: '1 cup dry rice, 1 1/2 cups water, 15 minutes on low with the lid on.', timer: 15 },
      eggStep(),
      { id: 'veg', title: 'Beans, then the Thursday burrito', body: 'Warm the beans. Roll the bean, rice and cheese burrito first, before any chicken is on the board.' },
      { id: 'chicken', title: 'Pan-fry the chicken', body: 'Cut it small so it cooks fast: 8 to 10 minutes until 165 F (74 C) with no pink.', timer: 9 },
      { id: 'roll', title: 'Roll 3 chicken burritos', body: 'Rice, beans, chicken, cheese, salsa. Fold the sides in, roll tight, wrap in foil.' },
      { id: 'trail', title: 'Bag the trail mix', body: '4 small bags, a big handful each. Put one in your backpack now.' },
      smoothieStep, coolStep,
    ],
  },
  {
    id: 'lazy', name: 'Super lazy week', blurb: 'Store-bought chicken. 35 minutes.', minutes: 35, color: BLUE,
    items: [
      { id: 'main', name: 'Rotisserie chicken rice box', meal: 'lunch', count: 3, for: 'main', keepDays: 4, parts: [['Rotisserie chicken', 130], rice(1.5), ['Green peas', 80], butter(1)] },
      { id: 'veg', name: 'Lentil rice box', meal: 'lunch', count: 1, for: 'veg', keepDays: 4, parts: [['Lentils, cooked', 200], rice(1.5), sauce(0.25), oil(1)] },
      eggsItem, smoothiePacks,
    ],
    shopping: [['1 rotisserie chicken', 'Fridge'], ['Frozen peas', 'Freezer'], ['1 can lentils', 'Pantry'], ['White rice', 'Pantry'], ['Jar of pasta sauce', 'Pantry'], ['Butter', 'Fridge'], ...shopBase],
    steps: [
      { id: 'rice', title: 'Start the rice', body: '2 cups dry rice with 3 cups water, 15 minutes on low with the lid on.', timer: 15 },
      eggStep(),
      { id: 'veg', title: 'Lentils (Thursday box)', body: 'Rinse the can. Microwave with 1/4 cup sauce, 1 tbsp oil and a pinch of curry powder for 2 minutes.', timer: 2 },
      { id: 'chicken', title: 'Pull the chicken', body: 'Take the meat off with your hands or two forks.' },
      { id: 'pack', title: 'Pack 4 boxes', body: 'Buttered rice and frozen peas (they thaw by themselves). 3 with chicken, 1 with lentils.' },
      smoothieStep, coolStep,
    ],
  },
];
