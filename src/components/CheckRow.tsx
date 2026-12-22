import { useState, type ReactNode } from 'react';
import { Star } from 'lucide-react';

interface Props {
  icon: ReactNode;
  label: string;
  sub?: string;
  checked: boolean;
  /** The non negotiable */
  star?: boolean;
  xp: number;
  onToggle: () => void;
}

export function CheckRow({ icon, label, sub, checked, star, xp, onToggle }: Props) {
  // Bumped on every tick, so the "+10 XP" replays.
  const [burst, setBurst] = useState(0);
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      onClick={() => {
        if (!checked) setBurst((b) => b + 1);
        onToggle();
      }}
      className={`relative flex min-h-[70px] w-full items-center gap-3.5 px-4 py-2.5 text-left active:bg-fill ${star ? 'bg-orange-soft' : ''}`}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[16px] leading-snug font-semibold">
          {label} {star && <Star size={14} fill="currentColor" className="shrink-0 text-orange" aria-label="Non negotiable" />}
        </span>
        {sub && <span className={`mt-0.5 block text-[14px] leading-snug ${star ? 'text-orange-text' : 'text-muted'}`}>{sub}</span>}
      </span>
      {burst > 0 && checked && (
        <span key={burst} aria-hidden className={`xp-rise num absolute right-3 top-0 text-[13px] font-bold ${star ? 'text-orange-text' : 'text-accent-text'}`}>
          +{xp} XP
        </span>
      )}
      <span
        className={`grid size-[30px] shrink-0 place-items-center rounded-full border-2 transition-colors duration-150 ${
          checked ? `tick-on border-transparent ${star ? 'bg-orange' : 'bg-accent'}` : star ? 'border-orange/60' : 'border-fill-2'
        }`}
      >
        {checked && (
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke={star ? 'var(--color-orange-ink)' : 'var(--color-accent-ink)'} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </button>
  );
}
