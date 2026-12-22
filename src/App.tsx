import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { AddFoodSheet } from './components/AddFoodSheet';
import { Home, useSelectedDay } from './pages/Home';
import { Meals, type MealsView } from './pages/Meals';
import { Profile } from './pages/Profile';
import { useToday } from './state/useToday';
import { useTheme } from './state/useTheme';
import { useWins } from './state/celebrate';
import { useStore } from './state/store';
import type { MealId } from './lib/types';

// Recharts is heavy, so the Progress page loads as its own chunk (still precached for offline).
const Progress = lazy(() => import('./pages/Progress').then((m) => ({ default: m.Progress })));

/** Old v1 links still land somewhere sensible. */
const HASHES: Record<string, [Tab, MealsView?]> = {
  meals: ['meals'], prep: ['meals', 'prep'], progress: ['progress'], profile: ['profile'],
  food: ['home'], recipes: ['meals'], tips: ['profile'],
};
const fromHash = () => HASHES[window.location.hash.replace('#', '')] ?? (['home'] as [Tab]);

export default function App() {
  const today = useToday();
  const { data } = useStore();
  useTheme(data.settings.theme);
  useWins(today);
  const [tab, setTab] = useState<Tab>(() => fromHash()[0]);
  const [view, setView] = useState<MealsView>(() => fromHash()[1] ?? 'recipes');
  const [date, setDate] = useSelectedDay(today);
  const [add, setAdd] = useState<{ open: boolean; meal?: MealId; n: number }>({ open: false, n: 0 });

  useEffect(() => {
    const onHash = () => {
      const [t, v] = fromHash();
      setTab(t);
      if (v) setView(v);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((t: Tab, v?: MealsView) => {
    setTab(t);
    if (v) setView(v);
    history.replaceState(null, '', t === 'home' ? window.location.pathname : `#${v === 'prep' ? 'prep' : t}`);
    window.scrollTo({ top: 0 });
  }, []);
  const openAdd = (meal?: MealId) => setAdd((a) => ({ open: true, meal, n: a.n + 1 }));
  // Adding from another page always means today.
  const addDate = tab === 'home' ? date : today;

  return (
    <>
      <div className="sky" aria-hidden />
      <main
        className="relative mx-auto w-full max-w-[520px] px-5"
        style={{ paddingTop: 'var(--safe-t)', paddingBottom: 'calc(var(--tabbar-h) + var(--safe-b) + 40px)' }}
      >
        <div key={tab} className="fade-up">
          {tab === 'home' && (
            <Home today={today} date={date} onDate={setDate} onAdd={openAdd} onGo={(to) => (to === 'prep' ? go('meals', 'prep') : go(to))} />
          )}
          {tab === 'meals' && <Meals today={today} view={view} onView={(v) => go('meals', v)} />}
          {tab === 'progress' && (
            <Suspense fallback={<div className="h-[60vh]" />}>
              <Progress today={today} />
            </Suspense>
          )}
          {tab === 'profile' && <Profile today={today} />}
        </div>
      </main>
      <TabBar tab={tab} onChange={go} onAdd={() => openAdd()} />
      <AddFoodSheet key={add.n} open={add.open} onClose={() => setAdd((a) => ({ ...a, open: false }))} date={addDate} today={today} meal={add.meal} />
    </>
  );
}
