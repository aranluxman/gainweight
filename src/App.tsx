import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';
import { Today } from './pages/Today';
import { FoodLog } from './pages/FoodLog';
import { Recipes } from './pages/Recipes';
import { Tips } from './pages/Tips';
import { SettingsSheet } from './pages/Settings';
import { useToday } from './state/useToday';

// Recharts is heavy, so the Progress page loads as its own chunk (still precached for offline).
const Progress = lazy(() => import('./pages/Progress').then((m) => ({ default: m.Progress })));

const TABS: Tab[] = ['today', 'food', 'recipes', 'progress', 'tips'];
const fromHash = (): Tab => {
  const h = window.location.hash.replace('#', '') as Tab;
  return TABS.includes(h) ? h : 'today';
};

export default function App() {
  const today = useToday();
  const [tab, setTab] = useState<Tab>(fromHash);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const change = useCallback((t: Tab) => {
    setTab(t);
    history.replaceState(null, '', t === 'today' ? window.location.pathname : `#${t}`);
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <>
      <main
        className="mx-auto w-full max-w-[520px] px-5"
        style={{ paddingTop: 'var(--safe-t)', paddingBottom: 'calc(var(--tabbar-h) + var(--safe-b) + 16px)' }}
      >
        <div key={tab} className="fade-up">
          {tab === 'today' && <Today today={today} onOpenSettings={() => setSettingsOpen(true)} />}
          {tab === 'food' && <FoodLog today={today} />}
          {tab === 'recipes' && <Recipes today={today} />}
          {tab === 'progress' && (
            <Suspense fallback={<div className="h-[60vh]" />}>
              <Progress today={today} />
            </Suspense>
          )}
          {tab === 'tips' && <Tips />}
        </div>
      </main>
      <TabBar tab={tab} onChange={change} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
