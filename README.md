# GainTrack

A mobile-first PWA for healthy weight gain (about 0.5 lb a week). The scale only tells you if it's working: eating is what does it. So the app is built around a daily checklist you tick off, like push ups, plank and pull ups.

**Pages:** Today (checklist, streak, eggs, calories/protein, quotes) · Food Log · Recipes · Progress (weight chart, consistency grid, egg history) · Tips · Settings (gear icon on Today).

Built with Vite, React, TypeScript, Tailwind CSS v4 and Recharts. Data lives in `localStorage` on your phone: no login, no backend, no tracking. Works offline.

## Run it locally

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173). In Chrome DevTools, switch to a 390px phone view.

```bash
npm test          # unit tests (streak, eggs, average gain, not-moving rule)
npm run build     # type check + production build into dist/
npm run preview   # serve the production build, service worker included
```

## Deploy / redeploy to Cloudflare Pages

The Pages project builds straight from GitHub: every push to `main` redeploys automatically (build command `npm run build`, output `dist`).

To deploy by hand from your computer instead, one-time setup:

```bash
npx wrangler login
npx wrangler pages project create gaintrack --production-branch main
```

Every redeploy after that:

```bash
npm run deploy
```

That builds the app and uploads `dist/` to the `gaintrack` Pages project. `public/_redirects` (`/* /index.html 200`) makes page refreshes work.

## Install on your phone

Open the live URL in Safari, tap Share, then **Add to Home Screen**. It opens full screen and works without internet.

## Your data

Everything is saved on the phone you use. Back it up with Settings → Export, and restore with Import. Clearing Safari's website data deletes it, so export now and then.

## Project layout

```
src/
  lib/storage.ts   all persistence (swap in Supabase here later)
  lib/logic.ts     streak, eggs, gain stats, coach rule (+ logic.test.ts)
  lib/seed.ts      default plan, foods, recipes, tips, quotes
  state/           React store, toasts, "today" hook
  pages/           Today, FoodLog, Recipes, Progress, Tips, Settings
  components/      Sheet, TabBar, CheckRow, forms, UI bits
scripts/make-icons.mjs   regenerates PWA icons from public/favicon.svg
```

### Moving to Supabase later

Only `src/lib/storage.ts` touches storage. Write a `StorageAdapter` (`read`, `write`, `clear`) that talks to Supabase, then call `setStorageAdapter()` before the app renders.
