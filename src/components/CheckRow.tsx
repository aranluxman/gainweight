import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

interface Props {
  icon: ReactNode;
  label: string;
  sub?: string;
  checked: boolean;
  onToggle: () => void;
  /** Meals open their details from the row. Without it, the whole row ticks the box. */
  onOpen?: () => void;
}

export function CheckRow({ icon, label, sub, checked, onToggle, onOpen }: Props) {
  const text = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-[16px] leading-snug font-semibold">{label}{onOpen && <ChevronRight size={16} className="shrink-0 text-faint" />}</span>
        {sub && <span className="mt-0.5 block text-[14px] leading-snug text-muted">{sub}</span>}
      </span>
    </>
  );
  const tick = (
    <span className={`grid size-[30px] shrink-0 place-items-center rounded-full border-2 transition-colors duration-150 ${checked ? 'tick-on border-transparent bg-accent' : 'border-fill-2'}`}>
      {checked && (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" stroke="var(--color-accent-ink)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
  if (!onOpen)
    return (
      <button role="checkbox" aria-checked={checked} onClick={onToggle} className="flex min-h-[70px] w-full items-center gap-3.5 px-4 py-2.5 text-left active:bg-fill">
        {text} {tick}
      </button>
    );
  return (
    <div className="flex items-stretch">
      <button onClick={onOpen} aria-label={`${label}, see details`} className="flex min-h-[70px] min-w-0 flex-1 items-center gap-3.5 py-2.5 pl-4 text-left active:bg-fill">{text}</button>
      <button role="checkbox" aria-checked={checked} aria-label={`${label} done`} onClick={onToggle} className="grid w-[62px] shrink-0 place-items-center active:bg-fill">{tick}</button>
    </div>
  );
}
