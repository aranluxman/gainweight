# FuelFrame AI

Live: **https://gainweight.pages.dev**

**Snap. Track. Fuel.** AI-powered food and nutrition tracking: snap a photo of your food and see what it does for your body. A PWA for phones, iPads and laptops, with accounts: everyone sees only their own data.

- **Sign in:** email and password, or Google. New people answer a few questions (gender, age, height, weight, goal, diet, food background, how they heard about us) and get a plan.
- **Food background:** Sri Lankan, Chinese, Italian and so on, up to 3, optional. The AI uses it to tell look-alikes apart (idiyappam or vermicelli), and food search puts those dishes first. People who signed up before it existed are asked at the top of Home.
- **Home:** chat about what you ate and "What should I eat next?" at the top, then calories and macros left, a calendar whose rings show how much of each day's calorie goal you ate, nutrition, 12 vitamins and minerals, the goals you picked, four boxes (breakfast, lunch, snack, dinner), day streak. Log with up to 3 photos, by typing, or from 10,691 foods. The meal is picked from the time of day.
- **Photo scans:** when the AI can't tell two foods apart it asks, with a button for each and "Other". "Not right? Tell the AI" fixes the list by typing. Portions are judged by the weight of one normal piece, and calories can't be higher than the food's weight and macros allow.
- **Menu scan:** a photo of a restaurant menu gives the best orders for your goal.
- **Dishes:** nachos show up once, and open up into chips, cheese, guacamole and salsa.
- **Meal details:** tap any meal for its photos, what it does for your body, how you'll likely feel, and a chat about it.
- **Meals:** opens on Log, where you search for a food and add it to today's list. Next to it: 61 recipes, plus your own from a website link, a photo or a YouTube link, and Sunday meal prep.
- **Coach:** a chat that knows what you logged, a recap of last week, your averages over the last days, and an AI report on what to eat more of, ease off, and why.
- **Progress:** 7 and 30 day trends for calories, macros, training, meals and every vitamin, progress photos side by side by date, strength tests (push-ups, pull-ups, plank) then vs now, a week view of the goals you choose, and weigh-ins.
- **Profile:** photo, goals, diet days, theme, download or delete your data.

Built with Vite, React, TypeScript, Tailwind CSS v4, Recharts, Supabase and Cloudflare Pages. Changes save on the phone first and sync to the account, so logging by hand works offline.

### Safety rules built in

- 13 and older only. Nobody under 18 gets a calorie cut: picking "lose" gives a balanced plan (`src/lib/plan.ts`, and again in `server/ai.ts`).
- Adults lose a pound a week at most, never under 1,200 (women) or 1,500 (men) calories, and never toward an underweight goal.
- Progress photos stay in the browser's own storage (`src/lib/looks.ts`). They are never uploaded and never go to the AI, because they show people's bodies and some of those people are under 18. Keep it that way.
- The AI never diagnoses, and never suggests skipping meals, fasting or pills.

## Set up accounts (Supabase)

The tables, security rules and private photo storage are in `supabase/migrations`, already applied to the live project. The URL and public key are in `src/lib/config.ts`; both are safe to publish. Never put a `service_role` or secret key in this repo.

1. **Links in emails:** Supabase → Authentication → URL Configuration. Site URL `https://gainweight.pages.dev`. Add redirect URLs `https://gainweight.pages.dev/**` and `http://localhost:5173/**`.
2. **Google button:** in Google Cloud Console make an OAuth client (type Web application) with the redirect URI `https://ppicrehjgdldxsettpfq.supabase.co/auth/v1/callback`. Paste its client ID and secret in Supabase → Authentication → Sign In / Providers → Google. The button appears by itself.
3. **Email sender, before a real launch:** Supabase's own sender is for testing and only sends a few emails an hour. Add a mail service in Supabase under Authentication → Emails → SMTP Settings.

## Switch on the AI (photos and the text box)

The app talks to small Cloudflare functions in `functions/api`: `log` (photos or a sentence to food, and corrections), `meal` (chat about one meal), `chat` (chat with the coach), `next` (what to eat next), `menu` (restaurant menu), `recipe` (website, photo or video to recipe), `coach` (diet report) and `recap` (last week). They hold the OpenAI key, so it is never in the app or in this repo.

1. Make a key at https://platform.openai.com/api-keys. Under Limits, set a small monthly budget.
2. In Cloudflare: Workers & Pages → `gainweight` → Settings → Variables and Secrets → Add. Type **Secret**, name `OPENAI_API_KEY`, value: the key.
3. Deployments → the latest `main` one → Retry deployment. Secrets only reach new deployments.

Every request needs a signed-in account and counts against a daily limit per person: 15 scans (photos, typed logs, corrections, menus and recipes), 20 chat messages (both chats and "eat next" ideas), 1 report, and 1 recap a week. Change the limits in the `use_ai` function in the database. Limits are per person, so keep a monthly budget on the OpenAI account too.

It uses `gpt-6.1-terra`. To change that, add `OPENAI_MODEL` as another secret. Photos are shrunk and stripped of location on the phone first, and requests are sent with `store: false`.

To try it on your computer, put `OPENAI_API_KEY=...` in a file called `.dev.vars` (git ignores it), then:

```bash
npm run build && npx wrangler@4 pages dev dist
```

## Run it locally

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173). In Chrome DevTools, try 390px (phone), 820px (iPad) and 1440px (laptop).

```bash
npm test          # unit tests (plan and safety rules, sync, search, diets, goals, AI functions)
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

## App icon

Use one square picture, 1024 x 1024 or bigger, that goes right to the edges (no rounded corners, no see-through parts). Save it as `assets/icon.png`, then:

```bash
npm run icons
```

That makes every size in `public/`. It needs Playwright on your computer.

## Project layout

```
src/
  data/             generated: foods.json, recipes.json, prep.json (don't edit by hand)
  lib/plan.ts       calories, protein and the safety rules
  lib/nutrients.ts  vitamin targets by age and gender, what each does, where to get it
  lib/insight.ts    what a meal does and how you'll feel
  lib/review.ts     averages, gaps and too much of one food
  lib/trackers.ts   the goals people can follow
  lib/trends.ts     any number day by day, for the charts on Progress
  lib/dishes.ts     puts the parts of a dish back together
  lib/background.ts food backgrounds, and which kitchens they mean
  lib/context.ts    what the AI is told about your day and week
  lib/diet.ts       vegetarian and vegan days
  lib/cloud.ts      everything that talks to Supabase
  lib/storage.ts    the copy on the phone, and what changed since the last sync
  state/            sign-in, store and sync, toasts, theme
  pages/            SignIn, Onboarding, Home, Meals, Coach, Progress, Profile
functions/api/      Cloudflare functions that call OpenAI
server/ai.ts        shared by them: sign-in check, limits, safety rules, how to judge portions
server/page.ts      opens a recipe website safely and pulls the recipe out
supabase/migrations database tables and rules
scripts/            builders for the data files and icons
```

### Changing foods and recipes

- **Recipes and prep menus:** edit `scripts/recipe-source.mjs`, then run `npm run data`. Calories, macros and vitamins are added up from the ingredients. New ones show up for everyone; people's own edits and deletions stay.
- **Foods:** numbers come from USDA FoodData Central (FNDDS 2021-2023 and SR Legacy, public domain). Download both CSV sets, then run `node scripts/build-foods.mjs <fndds-folder> <sr-legacy-folder>`. Hand-picked staples are in `scripts/food-picks.mjs`. About 300 home dishes USDA doesn't have (idiyappam, kottu, jollof and so on) are in `scripts/world-foods.mjs`; those numbers are our own estimates and have no vitamins.
