import type { ReactNode } from 'react';

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-2xl bg-card shadow-[0_1px_0_rgb(255_255_255/0.04)_inset,0_8px_24px_rgb(0_0_0/0.25)] ${className}`}>{children}</div>;
}

export function PageHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pt-6 pb-4">
      <h1 className="title text-[34px] font-extrabold">{title}</h1>
      {right}
    </header>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mt-7 mb-2.5 flex items-center justify-between px-1">
      <h2 className="text-[13px] font-semibold tracking-[0.06em] text-muted uppercase">{children}</h2>
      {right}
    </div>
  );
}

export function Ring({ value, size = 76, stroke = 9 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        style={{ transition: 'stroke-dashoffset 700ms var(--ease-out-quint)' }}
      />
    </svg>
  );
}

export function Bar({ value, color = 'var(--color-accent)', className = '' }: { value: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={`h-2.5 overflow-hidden rounded-full bg-white/8 ${className}`}>
      <div
        className="h-full rounded-full"
        style={{ width: `${pct}%`, background: color, transition: 'width 700ms var(--ease-out-quint)' }}
      />
    </div>
  );
}

export function Field({ label, hint, group, children }: { label: string; hint?: string; group?: boolean; children: ReactNode }) {
  if (group) {
    return (
      <div role="group" aria-label={label}>
        <span className="mb-1.5 block text-[13px] font-semibold text-muted">{label}</span>
        {children}
      </div>
    );
  }
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-faint">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-line bg-white/[0.04] px-3.5 py-3 text-[16px] text-ink placeholder:text-faint outline-none focus:border-accent/60 focus:bg-white/[0.06]';

export function PrimaryButton({
  children,
  onClick,
  tone = 'green',
  type = 'button',
  disabled,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: 'green' | 'orange';
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  const bg = tone === 'green' ? 'bg-accent text-accent-ink' : 'bg-orange text-[#2a1203]';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`press flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[17px] font-bold disabled:opacity-40 ${bg} ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  className = '',
  danger,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/[0.06] px-4 text-[15px] font-semibold active:bg-white/10 ${
        danger ? 'text-danger' : 'text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

/** Coloured tile used as the recipe "photo". */
export function IconTile({ color, children, size = 52 }: { color: string; children: ReactNode; size?: number }) {
  return (
    <div
      className="grid shrink-0 place-items-center rounded-[14px]"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${color}, color-mix(in srgb, ${color} 70%, black))`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.25), 0 6px 16px color-mix(in srgb, ${color} 30%, transparent)`,
        color: 'white',
      }}
    >
      {children}
    </div>
  );
}
