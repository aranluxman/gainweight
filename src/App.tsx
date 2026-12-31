import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { AddFoodSheet } from './components/AddFoodSheet';
import { AddMenu } from './components/AddMenu';
import { AiSheet, type AiInput } from './components/AiSheet';
import { CoachChat } from './components/CoachChat';
import { EatNext, MenuScan } from './components/Ideas';
import { MealSheet } from './components/MealSheet';
import { SideNav } from './components/SideNav';
import { Home, useSelectedDay } from './pages/Home';
import { Coach } from './pages/Coach';
import { Meals, type MealsView } from './pages/Meals';
import { Profile } from './pages/Profile';
import { useToday } from './state/useToday';
import { useTheme } from './state/useTheme';
import { useStore } from './state/store';
import type { DateKey, MealId } from './lib/types';

// Recharts is heavy, so the Progress page loads as its own chunk (still precached for offline).
const Progress = lazy(() => import('./pages/Progress').then((m) => ({ default: m.Progress })));

/** Old v1 links still land somewhere sensible. */
const HASHES: Record<string, [Tab, MealsView?]> = {
  meals: ['meals', 'log'], recipes: ['meals', 'recipes'], prep: ['meals', 'prep'], coach: ['coach'], progress: ['progress'], profile: ['profile'],
  food: ['home'], tips: ['profile'],
};
const fromHash = () => HASHES[window.location.hash.replace('#', '')] ?? (['home'] as [Tab]);

export default function App() {
  const today = useToday();
  const { data } = useStore();
  useTheme(data.settings.theme);
  const [tab, setTab] = useState<Tab>(() => fromHash()[0]);
  const [view, setView] = useState<MealsView>(() => fromHash()[1] ?? 'log');
  const [date, setDate] = useSelectedDay(today);
  const [add, setAdd] = useState<{ open: boolean; meal?: MealId; n: number }>({ open: false, n: 0 });
  const [menu, setMenu] = useState<{ open: boolean; meal?: MealId }>({ open: false });
  const [ai, setAi] = useState<{ open: boolean; input: AiInput; meal?: MealId; n: number }>({ open: false, input: {}, n: 0 });
  const [order, setOrder] = useState<{ open: boolean; files: File[]; n: number }>({ open: false, files: [], n: 0 });
  const [talk, setTalk] = useState(false);
  const [ideas, setIdeas] = useState(false);
  const [typed, setTyped] = useState('');
  const [meal, setMeal] = useState<{ open: boolean; id: MealId; date: DateKey; chat?: boolean }>({ open: false, id: 'dinner', date: today });

  useEffect(() => {
    const onHash = () => {
      const [t, v] = fromHash();
      setTab(t);
      if (v) setView(v);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((t: Tab, v?: MealsView) => {
    setTab(t);
    // The Meals tab always starts at Log.
    if (t === 'meals') setView(v ?? 'log');
    history.replaceState(null, '', t === 'home' ? window.location.pathname : `#${v && v !== 'log' ? v : t}`);
    window.scrollTo({ top: 0 });
  }, []);
  const openAdd = (meal?: MealId) => {
    setMenu({ open: false });
    setAi((a) => ({ ...a, open: false }));
    setAdd((a) => ({ open: true, meal, n: a.n + 1 }));
  };
  const openAi = (input: AiInput, meal?: MealId) => {
    setMenu({ open: false });
    setAi((a) => ({ open: true, input, meal, n: a.n + 1 }));
  };
  const openMenu = (meal?: MealId) => setMenu({ open: true, meal });
  // Adding from another page always means today.
  const addDate = tab === 'home' ? date : today;

  return (
    <>
      <div className="sky" aria-hidden />
      <main
        className="page relative"
      >
        <div key={tab} className="fade-up">
          {tab === 'home' && (
            <Home today={today} date={date} onDate={setDate} onAdd={openMenu} onMeal={(id, chat) => setMeal({ open: true, id, date, chat })} typed={typed} onTyped={setTyped} onTell={() => openAi({ text: typed.trim() })} onNext={() => setIdeas(true)} onGo={(to) => (to === 'prep' ? go('meals', 'prep') : go(to))} />
          )}
          {tab === 'meals' && <Meals today={today} view={view} onView={(v) => go('meals', v)} />}
          {tab === 'coach' && <Coach today={today} onAdd={() => openMenu()} onChat={() => setTalk(true)} onNext={() => setIdeas(true)} />}
          {tab === 'progress' && (
            <Suspense fallback={<div className="h-[60vh]" />}>
              <Progress today={today} />
            </Suspense>
          )}
          {tab === 'profile' && <Profile today={today} />}
        </div>
      </main>
      <SideNav tab={tab} onChange={go} onAdd={() => openMenu()} />
      <TabBar tab={tab} onChange={go} onAdd={() => openMenu()} />
      <MealSheet
        key={`${meal.date}-${meal.id}`}
        open={meal.open}
        date={meal.date}
        today={today}
        meal={meal.id}
        chatFirst={meal.chat}
        onClose={() => setMeal((m) => ({ ...m, open: false }))}
        onAdd={() => openMenu(meal.id)}
      />
      <CoachChat open={talk} onClose={() => setTalk(false)} today={today} />
      <EatNext open={ideas} onClose={() => setIdeas(false)} today={today} />
      {order.n > 0 && <MenuScan key={`order${order.n}`} open={order.open} files={order.files} today={today} onClose={() => setOrder((o) => ({ ...o, open: false }))} />}
      <AddMenu open={menu.open} onClose={() => setMenu((m) => ({ ...m, open: false }))} onPhotos={(files) => openAi({ files }, menu.meal)} onMenu={(files) => { setMenu({ open: false }); setOrder((o) => ({ open: true, files, n: o.n + 1 })); }} onLog={() => openAdd(menu.meal)} />
      <AddFoodSheet key={add.n} open={add.open} onClose={() => setAdd((a) => ({ ...a, open: false }))} date={addDate} today={today} meal={add.meal} />
      {ai.n > 0 && (
        <AiSheet
          key={`ai${ai.n}`}
          open={ai.open}
          input={ai.input}
          meal={ai.meal}
          date={addDate}
          today={today}
          onClose={() => setAi((a) => ({ ...a, open: false }))}
          onDone={() => {
            if (ai.input.text) setTyped('');
            setAi((a) => ({ ...a, open: false }));
          }}
          onLogFood={() => openAdd(ai.meal)}
        />
      )}
    </>
  );
}
