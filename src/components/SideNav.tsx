import { Plus } from 'lucide-react';
import { useStore } from '../state/store';
import { Avatar } from './Photo';
import { TABS, type Tab } from './TabBar';
import { Logo } from './ui';

/** On a laptop or a sideways iPad the tabs move to the left, where there's room. */
export function SideNav({ tab, onChange, onAdd }: { tab: Tab; onChange: (t: Tab) => void; onAdd: () => void }) {
  const { settings: s } = useStore().data;
  const item = (on: boolean) => `press flex h-12 w-full items-center gap-3.5 rounded-[16px] px-3.5 text-left text-[16px] ${on ? 'bg-fill-2 font-semibold' : 'font-medium text-muted hover:bg-fill'}`;
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--side-w)] flex-col border-r border-line bg-card px-4 pt-6 pb-5 lg:flex">
      <p className="mb-6 flex items-center gap-2.5 px-2 text-[19px] font-bold tracking-[-0.03em] whitespace-nowrap"><Logo size={32} /> FuelFrame AI</p>
      <button onClick={onAdd} className="press mb-4 flex h-12 items-center justify-center gap-2 rounded-full bg-solid text-[16px] font-semibold text-on-solid"><Plus size={20} strokeWidth={2.4} /> Add food</button>
      <nav aria-label="Main" className="space-y-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onChange(id)} aria-current={tab === id ? 'page' : undefined} className={item(tab === id)}><Icon size={21} strokeWidth={tab === id ? 2.4 : 1.9} /> {label}</button>
        ))}
      </nav>
      <button onClick={() => onChange('profile')} aria-current={tab === 'profile' ? 'page' : undefined} className={`${item(tab === 'profile')} mt-auto !h-14`}>
        <Avatar path={s.avatar} name={s.name} size={34} /> <span className="min-w-0 truncate">{s.name}</span>
      </button>
    </aside>
  );
}
