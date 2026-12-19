import { ChefHat, Lightbulb, ListChecks, TrendingUp, Utensils, type LucideIcon } from 'lucide-react';

export type Tab = 'today' | 'food' | 'recipes' | 'progress' | 'tips';

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'today', label: 'Today', icon: ListChecks },
  { id: 'food', label: 'Food Log', icon: Utensils },
  { id: 'recipes', label: 'Recipes', icon: ChefHat },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'tips', label: 'Tips', icon: Lightbulb },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      className="glass fixed inset-x-0 bottom-0 z-40 border-t border-white/5"
      style={{ paddingBottom: 'var(--safe-b)' }}
      aria-label="Main"
    >
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-[520px] items-stretch px-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = id === tab;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`press flex flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                active ? 'text-accent' : 'text-muted active:text-ink'
              }`}
            >
              <Icon size={23} strokeWidth={active ? 2.4 : 2} />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
