# GainTrack

Live: **https://gainweight.pages.dev**

A mobile-first PWA for healthy weight gain (about 0.5 lb a week). The scale only tells you if it's working: eating is what does it. So the app is built around a few boxes you tick every day.

- **Home:** calories, protein, carbs and fat left, day strip, daily boxes, eggs, daily challenge, quote, food log, a nutrition pie and 12 vitamins and minerals. The + button takes a photo or searches 4,567 foods, with your starred ones on top. A box lets you type "3 eggs and 2 cups of rice" or "1 hour of track".
- **Meals:** 61 easy recipes, an "I'm hungry" picker, and Sunday meal prep (shopping list, step-by-step timers, portions left in the fridge).
- **Progress:** weigh-ins, chart against the goal line, consistency grid, eggs per week.
- **Profile:** level, badges, goals, veggie days, light/dark theme, tips, backup.

Built with Vite, React, TypeScript, Tailwind CSS v4 and Recharts. Data lives in `localStorage` on your phone: no login, no tracking. Works offline, food search included. Only the AI part (photos and typed sentences) needs internet.

## Switch on the AI (photos and the text box)

The phone sends the photo or sentence to `/api/log`, a small Cloudflare function (`functions/api/log.ts`). That function holds the OpenAI key, so the key is never in the app or in this repo.

1. Make a key at https://platform.openai.com/api-keys. Under Limits, set a small monthly budget.
2. In Cloudflare: Workers & Pages → `gainweight` → Settings → Variables and Secrets → Add. Choose type **Secret** for both:
   - `OPENAI_API_KEY`: the key.
   - `APP_CODE`: a password you make up, 8 or more characters. Without it, anyone who finds the site could spend your credit.
3. Deployments → the latest one → Retry deployment. Secrets only reach new deployments.
4. In the app, type something in the box on Home. It asks for the APP_CODE once per phone.

It uses `gpt-6.1-terra`. To change that, add `OPENAI_MODEL` as another secret. Photos are shrunk and stripped of location on the phone first, and requests are sent with `store: false`.

To try it on your computer, put both secrets in a file called `.dev.vars` (git ignores it), then:

```bash
npm run build && npx wrangler@4 pages dev dist
```

## Run it locally

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173). In Chrome DevTools, switch to a 390px phone view.

```bash
npm test          # unit tests (streak, eggs, gain, search, veggie days, XP, prep, save upgrades)
npm run build     # type check + production build into dist/
npm run preview   # serve the production build, service worker included
```

## Deploy / redeploy to Cloudflare Pages

The Pages project builds straight from GitHub: every push to `main` redeploys automatically (build command `npm run build`, output `dist`).

To deploy by hand from your computer instead, sign in once:

```bash
npx wrangler login
```

Every redeploy after that:

```bash
npm run deploy
```

That builds the app and uploads `dist/` to the `gainweight` Pages project. `public/_redirects` (`/* /index.html 200`) makes page refreshes work.

## Install on your phone

Open the live URL in Safari, tap Share, then **Add to Home Screen**. It opens full screen and works without internet.

## Your data

Everything is saved on the phone you use. Back it up with Profile → Export a backup, and restore it there too. Clearing Safari's website data deletes it, so export now and then.

## Project layout

```
src/
  data/            generated: foods.json, recipes.json, prep.json (don't edit by hand)
  lib/storage.ts   all persistence, plus upgrades for old saves
  lib/logic.ts     streak, eggs, totals, gain stats, coach rule
  lib/foods.ts     food database loading and search
  lib/nutrients.ts vitamin and mineral targets, pie split
  lib/ai.ts        talks to /api/log, cleans up its answers, shrinks photos
  lib/diet.ts      veggie-day rules
  lib/game.ts      XP, levels, badges
  lib/challenges.ts, lib/prep.ts, lib/seed.ts (tips, quotes, defaults)
  state/           store, toasts, celebrations, theme
  pages/           Home, Meals (Recipes, Prep), Progress, Profile
  components/      Sheet, TabBar, AddFoodSheet, WeekStrip, UI bits
functions/api/log.ts   Cloudflare function that calls OpenAI
scripts/           builders for the data files and icons
```

### Changing foods and recipes

- **Recipes and prep menus:** edit `scripts/recipe-source.mjs`, then run `npm run data`. Calories, macros and vitamins are added up from the ingredients. When you add recipes, raise `SEED` in `src/lib/storage.ts` and extend `upgradeSeeds`, so phones with an existing save get them.
- **Foods:** numbers come from USDA FoodData Central (FNDDS 2021-2023 and SR Legacy, public domain). Download both CSV sets, then run `node scripts/build-foods.mjs <fndds-folder> <sr-legacy-folder>`. Hand-picked staples are in `scripts/food-picks.mjs`.

### Moving to Supabase later

Only `src/lib/storage.ts` touches storage. Write a `StorageAdapter` (`read`, `write`, `clear`) that talks to Supabase, then call `setStorageAdapter()` before the app renders.
