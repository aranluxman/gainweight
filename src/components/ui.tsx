import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Leaf, type LucideIcon } from 'lucide-react';
import { useStore } from '../state/store';
import { Avatar } from './Photo';

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function PageHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="flex min-h-[76px] items-end justify-between gap-3 pt-5 pb-4">
      <h1 className="title text-[32px] font-bold">{title}</h1>
      {right}
    </header>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="section-title mt-8 mb-3 flex min-h-7 items-center justify-between gap-3 px-1">
      <h2 className="text-[20px] font-bold tracking-[-0.02em]">{children}</h2>
      {right}
    </div>
  );
}

/** A section title you tap to fold the section away. */
export function FoldTitle({ children, open, onToggle, controls, right }: { children: ReactNode; open: boolean; onToggle: () => void; controls: string; right?: ReactNode }) {
  return (
    <div className="section-title mt-8 mb-3 flex min-h-7 items-center justify-between gap-3 px-1">
      <h2 className="min-w-0 text-[20px] font-bold tracking-[-0.02em]">
        <button onClick={onToggle} aria-expanded={open} aria-controls={controls} className="press -my-2 flex h-11 items-center gap-1.5">
          {children} <Chevron open={open} size={20} />
        </button>
      </h2>
      {right}
    </div>
  );
}

export function Chevron({ open, size = 18 }: { open: boolean; size?: number }) {
  return <ChevronDown size={size} aria-hidden className={`shrink-0 text-faint transition-transform duration-300 ease-[var(--ease-out-quint)] ${open ? 'rotate-180' : ''}`} />;
}

/** Folds its content away. A tap halfway through turns it around from where it is. */
export function Collapse({ open, id, children }: { open: boolean; id?: string; children: ReactNode }) {
  return (
    <div id={id} inert={!open} className="grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-out-quint)]" style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** Small grey heading over a grouped list. */
export function GroupLabel({ children }: { children: ReactNode }) {
  return <h2 className="mt-7 mb-2 px-1 text-[15px] font-medium text-muted">{children}</h2>;
}

/** Counts from the number on screen to the new one, so you see the change happen. */
export function Num({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(value);
  const live = useRef(value);
  useEffect(() => {
    const from = live.current;
    if (from === value) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      live.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / 550));
      live.current = from + (value - from) * (1 - (1 - p) ** 4);
      setShown(live.current);
      if (p < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown.toLocaleString('en-CA', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

/** Draws exactly `pct` of a circle. Round line ends stick out half a line each, so that comes off the length. */
export function arc(pct: number, c: number, stroke: number) {
  if (pct >= 1) return { strokeDasharray: `${c} ${c}`, strokeDashoffset: 0 };
  return { strokeDasharray: `${Math.max(0.01, pct * c - stroke)} ${c}`, strokeDashoffset: -stroke / 2 };
}

export function Ring({
  value,
  size = 76,
  stroke = 9,
  color = 'var(--color-accent)',
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          {...arc(pct, c, stroke)}
          style={{ transition: 'stroke-dasharray 700ms var(--ease-out-quint), stroke-dashoffset 700ms var(--ease-out-quint), opacity 200ms', opacity: pct > 0 ? 1 : 0 }}
        />
      </svg>
      {children}
    </div>
  );
}

export function Bar({ value, color = 'var(--color-accent)', className = '' }: { value: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-track ${className}`}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color, transition: 'width 700ms var(--ease-out-quint)' }} />
    </div>
  );
}

export function Field({ label, hint, group, children }: { label: string; hint?: string; group?: boolean; children: ReactNode }) {
  if (group) {
    return (
      <div role="group" aria-label={label}>
        <span className="mb-1.5 block text-[14px] font-medium text-muted">{label}</span>
        {children}
      </div>
    );
  }
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[13px] text-faint">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-2xl border border-line bg-soft px-4 py-3 text-[16px] text-ink placeholder:text-faint outline-none focus:border-ink/40';

export function PrimaryButton({
  children,
  onClick,
  tone = 'solid',
  type = 'button',
  disabled,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: 'solid' | 'orange';
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`press flex h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold disabled:opacity-40 ${
        tone === 'solid' ? 'bg-solid text-on-solid' : 'bg-orange text-orange-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, onClick, className = '', danger, expanded }: { children: ReactNode; onClick?: () => void; className?: string; danger?: boolean; /** For buttons that open something below them */ expanded?: boolean }) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={`press flex h-12 items-center justify-center gap-2 rounded-full bg-fill px-5 text-[15px] font-semibold active:bg-fill-2 ${danger ? 'text-danger' : 'text-ink'} ${className}`}
    >
      {children}
    </button>
  );
}

/** Icon on a soft tint of its own colour. */
export function IconTile({ color, children, size = 48, round }: { color: string; children: ReactNode; size?: number; round?: boolean }) {
  return (
    <span
      className="grid shrink-0 place-items-center"
      style={{
        width: size,
        height: size,
        borderRadius: round ? 999 : size * 0.32,
        background: `color-mix(in srgb, ${color} 14%, var(--card))`,
        color: `color-mix(in srgb, ${color} 82%, var(--ink))`,
      }}
    >
      {children}
    </span>
  );
}

export function Chip({ active, onClick, children, role }: { active: boolean; onClick: () => void; children: ReactNode; role?: 'tab' }) {
  return (
    <button
      type="button"
      role={role}
      aria-selected={role === 'tab' ? active : undefined}
      aria-pressed={role ? undefined : active}
      onClick={onClick}
      className={`press flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium whitespace-nowrap ${
        active ? 'border-transparent bg-solid text-on-solid' : 'border-line bg-card text-ink'
      }`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const i = options.findIndex((o) => o.id === value);
  return (
    <div role="tablist" aria-label={label} className="relative flex rounded-full bg-fill p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-thumb shadow-[0_1px_3px_rgb(0_0_0/0.14)]"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${i * 100}%)`, transition: 'transform 320ms var(--ease-out-quint)' }}
      />
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={o.id === value}
          onClick={() => onChange(o.id)}
          className={`relative h-10 flex-1 rounded-full text-[15px] font-semibold ${o.id === value ? 'text-ink' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="-my-2 grid h-12 w-[52px] shrink-0 place-items-center"
    >
      <span className={`relative h-[31px] w-[51px] rounded-full transition-colors duration-200 ${checked ? 'bg-accent' : 'bg-fill-2'}`}>
        <span
          className="absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-md"
          style={{ transform: checked ? 'translateX(20px)' : 'none', transition: 'transform 300ms cubic-bezier(0.32,0.72,0,1)' }}
        />
      </span>
    </button>
  );
}

/** One line in a grouped settings card. */
export function Row({ icon: Icon, label, value, onClick, right, danger }: { icon: LucideIcon; label: string; value?: ReactNode; onClick?: () => void; right?: ReactNode; danger?: boolean }) {
  const body = (
    <>
      <Icon size={21} strokeWidth={1.9} className={`shrink-0 ${danger ? 'text-danger' : 'text-ink'}`} />
      <span className={`min-w-0 flex-1 text-[16px] ${danger ? 'text-danger' : ''}`}>{label}</span>
      {value !== undefined && <span className="num shrink-0 text-[15px] text-muted">{value}</span>}
      {right ?? (onClick && <ChevronRight size={18} className="shrink-0 text-faint" />)}
    </>
  );
  const cls = 'flex min-h-[56px] w-full items-center gap-3.5 px-4 text-left';
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} active:bg-fill`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function VegTag({ label = 'Veggie' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent-text">
      <Leaf size={12} strokeWidth={2.4} /> {label}
    </span>
  );
}

/** The app icon itself, so a new icon shows up everywhere at once. */
export function Logo({ size = 32 }: { size?: number }) {
  return <img src="/pwa-192.png" alt="" width={size} height={size} style={{ borderRadius: size * 0.27 }} />;
}

/** Your picture, top right on every page. Opens Profile. */
export function ProfileLink() {
  const { settings } = useStore().data;
  return (
    <a href="#profile" aria-label="Open your profile" className="press block rounded-full ring-2 ring-card lg:hidden">
      <Avatar path={settings.avatar} name={settings.name} />
    </a>
  );
}
