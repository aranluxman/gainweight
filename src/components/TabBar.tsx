import { ChartNoAxesColumn, ChefHat, House, Plus, UserRound, type LucideIcon } from 'lucide-react';

export type Tab = 'home' | 'meals' | 'progress' | 'profile';

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'meals', label: 'Meals', icon: ChefHat },
  { id: 'progress', label: 'Progress', icon: ChartNoAxesColumn },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

export function TabBar({ tab, onChange, onAdd }: { tab: Tab; onChange: (t: Tab) => void; onAdd: () => void }) {
  const i = TABS.findIndex((t) => t.id === tab);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4" style={{ paddingBottom: 'max(14px, calc(var(--safe-b) - 6px))' }}>
      <div className="mx-auto flex max-w-[488px] items-center gap-3">
        <nav aria-label="Main" className="glass pointer-events-auto relative flex h-[var(--tabbar-h)] flex-1 rounded-full p-1.5">
          <span
            aria-hidden
            className="absolute inset-y-1.5 left-1.5 rounded-full bg-fill"
            style={{ width: 'calc((100% - 12px) / 4)', transform: `translateX(${i * 100}%)`, transition: 'transform 380ms var(--ease-out-quint)' }}
          />
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = id === tab;
            return (
              <button
                key={id}
                onClick={() => onChange(id)}
                aria-current={active ? 'page' : undefined}
                className={`press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[12px] ${active ? 'font-semibold text-ink' : 'font-medium text-muted'}`}
              >
                <Icon size={22} strokeWidth={active ? 2.4 : 1.9} />
                {label}
              </button>
            );
          })}
        </nav>
        <button
          onClick={onAdd}
          aria-label="Add food"
          className="press pointer-events-auto grid size-[var(--tabbar-h)] shrink-0 place-items-center rounded-full bg-solid text-on-solid"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          <Plus size={28} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
