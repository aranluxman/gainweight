import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react';
import { ChartNoAxesColumn, House, Plus, Sparkles, Utensils, type LucideIcon } from 'lucide-react';
import { landing, rubber, spring } from '../lib/lens';

/** Profile isn't in the bar: it opens from your picture, top right. */
export type Tab = 'home' | 'meals' | 'coach' | 'progress' | 'profile';

export const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'meals', label: 'Meals', icon: Utensils },
  { id: 'coach', label: 'Coach', icon: Sparkles },
  { id: 'progress', label: 'Progress', icon: ChartNoAxesColumn },
];
const LAST = TABS.length - 1;
/** Pixels a finger may wobble and still count as a tap. */
const SLOP = 6;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Tap a tab, or press anywhere on the bar and slide: the lens follows and opens the tab you let go on. */
export function TabBar({ tab, onChange, onAdd }: { tab: Tab; onChange: (t: Tab) => void; onAdd: () => void }) {
  const at = TABS.findIndex((t) => t.id === tab);
  const nav = useRef<HTMLElement>(null);
  const lens = useRef({ p: Math.max(0, at), v: 0, to: Math.max(0, at), l: 0, lv: 0, lift: 0, frame: 0, time: 0 });
  const drag = useRef<{ id: number; startX: number; grab: number; moved: boolean; trail: [t: number, p: number][] } | null>(null);
  const skipClick = useRef(false);

  const draw = useCallback(() => {
    const s = lens.current;
    const el = nav.current;
    if (!el) return;
    // Faster means longer and flatter, like a drop of water.
    const rush = calm() ? 0 : Math.min(0.28, Math.abs(s.v) * 0.022);
    const grow = calm() ? 0 : s.l;
    el.style.setProperty('--p', s.p.toFixed(4));
    el.style.setProperty('--l', Math.max(0, Math.min(1, s.l)).toFixed(3));
    el.style.setProperty('--sx', (1 + grow * 0.1 + rush).toFixed(4));
    el.style.setProperty('--sy', (1 + grow * 0.16 - rush * 0.4).toFixed(4));
  }, []);

  /** Runs only while something is moving. Always starts from where the lens is now, so it can be caught mid-way. */
  const run = useCallback(() => {
    const s = lens.current;
    if (s.frame) return;
    s.time = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - s.time) / 1000));
      s.time = now;
      const held = drag.current;
      // Under a finger it catches up almost at once. Let go, it settles with a little bounce.
      [s.p, s.v] = spring(s.p, s.v, s.to, dt, held ? 0.12 : 0.36, held ? 1 : 0.78);
      [s.l, s.lv] = spring(s.l, s.lv, s.lift, dt, 0.26, 1);
      const still = Math.abs(s.p - s.to) < 0.001 && Math.abs(s.v) < 0.01 && Math.abs(s.l - s.lift) < 0.002 && Math.abs(s.lv) < 0.02;
      if (still || (calm() && !held)) Object.assign(s, { p: s.to, v: 0, l: s.lift, lv: 0 });
      draw();
      s.frame = still || (calm() && !held) ? 0 : requestAnimationFrame(step);
    };
    s.frame = requestAnimationFrame(step);
  }, [draw]);

  useLayoutEffect(draw, [draw]);
  useEffect(() => {
    if (at < 0 || drag.current) return;
    lens.current.to = at;
    run();
  }, [at, run]);
  useEffect(() => {
    const s = lens.current;
    return () => {
      cancelAnimationFrame(s.frame);
      s.frame = 0;
    };
  }, []);

  /** Where a finger is, counted in tabs. A tab's middle is a whole number. */
  const place = (x: number) => {
    const r = nav.current!.getBoundingClientRect();
    return (x - r.left - 6) / ((r.width - 12) / TABS.length) - 0.5;
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || drag.current) return;
    skipClick.current = false;
    const s = lens.current;
    const p = place(e.clientX);
    // Caught by the lens itself, it keeps its offset to the finger. Anywhere else, it comes to the finger.
    const grab = at >= 0 && Math.abs(p - s.p) < 0.5 ? s.p - p : 0;
    drag.current = { id: e.pointerId, startX: e.clientX, grab, moved: false, trail: [[e.timeStamp, p]] };
    if (at < 0) s.p = Math.max(0, Math.min(LAST, p));
    s.to = rubber(p + grab, LAST);
    s.lift = 1;
    run();
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.startX) < SLOP) return;
      d.moved = true;
      // Keep following when the finger leaves the bar.
      nav.current!.setPointerCapture(e.pointerId);
    }
    const p = place(e.clientX);
    d.trail = [...d.trail.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, p]];
    lens.current.to = rubber(p + d.grab, LAST);
    run();
  };
  const end = (e: PointerEvent, cancelled: boolean) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    const s = lens.current;
    s.lift = 0;
    s.to = Math.max(0, at);
    if (!cancelled && d.moved) {
      const [t0, p0] = d.trail[0];
      const [t1, p1] = d.trail[d.trail.length - 1];
      const speed = e.timeStamp - t1 < 60 && t1 > t0 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0;
      s.to = landing(p1 + d.grab, speed, LAST);
      // Some browsers also send a click after a slide.
      skipClick.current = true;
      window.setTimeout(() => (skipClick.current = false), 60);
      if (s.to !== at) onChange(TABS[s.to].id);
    }
    run();
  };

  const row = (active: boolean) =>
    TABS.map(({ id, label, icon: Icon }) => (
      <span key={id} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] whitespace-nowrap max-[359px]:text-[11px] ${active ? 'font-semibold text-ink' : 'font-medium text-muted'}`}>
        <Icon size={22} strokeWidth={active ? 2.4 : 1.9} />
        {label}
      </span>
    ));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 lg:hidden" style={{ paddingBottom: 'max(14px, calc(var(--safe-b) - 6px))' }}>
      <span aria-hidden className="edge-fade absolute inset-x-0 bottom-0 h-20" />
      <div className="relative mx-auto flex max-w-[488px] items-center gap-3">
        <nav
          ref={nav}
          aria-label="Main"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={(e) => end(e, false)}
          onPointerCancel={(e) => end(e, true)}
          onPointerLeave={(e) => !drag.current?.moved && end(e, true)}
          className={`glass tabs pointer-events-auto relative h-[var(--tabbar-h)] flex-1 rounded-full ${at < 0 ? 'tabs-none' : ''}`}
        >
          <span aria-hidden className="tabs-lens absolute inset-y-1.5 left-1.5 rounded-full" />
          <div aria-hidden className="tabs-under absolute inset-0 flex p-1.5">{row(false)}</div>
          <div aria-hidden className="tabs-through absolute inset-0"><div className="flex size-full p-1.5">{row(true)}</div></div>
          <div className="absolute inset-0 flex p-1.5">
            {TABS.map(({ id, label }) => (
              <button key={id} onClick={() => !skipClick.current && onChange(id)} aria-label={label} aria-current={id === tab ? 'page' : undefined} className="min-w-0 flex-1 rounded-full" />
            ))}
          </div>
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
