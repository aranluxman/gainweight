interface Props {
  label: string;
  sub?: string;
  checked: boolean;
  highlight?: boolean;
  onToggle: () => void;
}

export function CheckRow({ label, sub, checked, highlight, onToggle }: Props) {
  const base = highlight
    ? checked
      ? 'bg-orange-soft ring-1 ring-orange/40'
      : 'bg-orange-soft ring-1 ring-orange/25'
    : 'bg-card';
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className={`press flex min-h-[68px] w-full items-center gap-4 rounded-2xl px-4 py-3 text-left ${base} active:brightness-110`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-[11px] transition-colors duration-200 ${
          checked
            ? highlight
              ? 'tick-on bg-orange'
              : 'tick-on bg-accent'
            : highlight
              ? 'border-2 border-orange/60'
              : 'border-2 border-white/20'
        }`}
      >
        {checked && (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke={highlight ? '#2a1203' : '#052e14'} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[17px] font-semibold transition-colors ${checked ? 'text-ink' : 'text-ink'}`}>{label}</span>
        {sub && <span className={`mt-0.5 block text-[13px] ${highlight ? 'text-orange/80' : 'text-muted'}`}>{sub}</span>}
      </span>
    </button>
  );
}
