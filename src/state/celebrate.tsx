import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PrimaryButton } from '../components/ui';
import { BadgeGlyph } from '../components/BadgeGlyph';
import type { BadgeIcon } from '../lib/game';
import { badges, levelFor, totalXp } from '../lib/game';
import { computeStreak, dayGoal, dayTotals, isDayComplete, requiredItems } from '../lib/logic';
import type { AppData, DateKey } from '../lib/types';
import { useStore } from './store';

export interface Celebration {
  title: string;
  sub: string;
  icon: BadgeIcon;
  extras?: { icon: BadgeIcon; label: string }[];
}

const Ctx = createContext<(c: Celebration) => void>(() => {});
export const useCelebrate = () => useContext(Ctx);

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Celebration[]>([]);
  const show = useCallback((c: Celebration) => setQueue((q) => [...q, c]), []);
  const current = queue[0];
  return (
    <Ctx.Provider value={show}>
      {children}
      {current && <Party key={current.title} c={current} onClose={() => setQueue((q) => q.slice(1))} />}
    </Ctx.Provider>
  );
}

function Party({ c, onClose }: { c: Celebration; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    navigator.vibrate?.(30);
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 px-6" onClick={onClose}>
      <Confetti />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={c.title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="party-in relative w-full max-w-[340px] rounded-[32px] bg-card p-6 text-center outline-none"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <span className="medal mx-auto grid size-24 place-items-center rounded-full bg-orange-soft text-orange">
          <BadgeGlyph icon={c.icon} size={46} />
        </span>
        <h2 className="title mt-5 text-[28px] font-bold">{c.title}</h2>
        <p className="mt-2 text-[16px] leading-snug text-muted">{c.sub}</p>
        {c.extras?.map((x) => (
          <p key={x.label} className="mt-3 flex items-center justify-center gap-2 rounded-full bg-fill px-4 py-2.5 text-[15px] font-semibold">
            <BadgeGlyph icon={x.icon} size={18} /> {x.label}
          </p>
        ))}
        <PrimaryButton className="mt-6" onClick={onClose}>
          Keep going
        </PrimaryButton>
      </div>
    </div>,
    document.body,
  );
}

const COLORS = ['#22c55e', '#f97316', '#6593dd', '#e0676a', '#eab308', '#a855f7'];

/** One burst from both bottom corners, then it's gone. Skipped with reduced motion. */
function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = (canvas.width = innerWidth * dpr);
    const h = (canvas.height = innerHeight * dpr);
    const bits = Array.from({ length: 130 }, (_, i) => {
      const left = i % 2 === 0;
      const angle = (left ? -1 : -Math.PI + 1) + (Math.random() - 0.5) * 0.9;
      const speed = h * (0.7 + Math.random() * 0.85);
      return { x: left ? 0 : w, y: h * 0.82, vx: Math.cos(angle) * speed * 0.55, vy: Math.sin(angle) * speed, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: (6 + Math.random() * 6) * dpr, c: COLORS[i % COLORS.length], round: i % 3 === 0 };
    });
    let last = performance.now();
    const t0 = last;
    let raf = requestAnimationFrame(function step(t) {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (3200 - (t - t0)) / 700));
      for (const b of bits) {
        b.vy += h * 1.15 * dt;
        b.vx *= 1 - 0.9 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.r += b.vr * dt;
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.r);
        g.scale(1, Math.cos(b.r * 1.7));
        g.fillStyle = b.c;
        if (b.round) {
          g.beginPath();
          g.arc(0, 0, b.s / 2, 0, 7);
          g.fill();
        } else g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
        g.restore();
      }
      if (t - t0 < 3200) raf = requestAnimationFrame(step);
      else g.clearRect(0, 0, w, h);
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}

function snapshot(data: AppData, today: DateKey) {
  const day = data.days[today];
  const required = requiredItems(data.settings);
  return {
    complete: isDayComplete(day, required),
    fuelled: dayTotals(day).calories >= dayGoal(data.settings, day),
    goal: dayGoal(data.settings, day),
    level: levelFor(totalXp(data)),
    streak: computeStreak(data.days, required, today),
    days: Object.keys(data.days).length,
    settings: data.settings,
  };
}

/** Watches your log and throws one party per win: full day, calorie goal, level up, new badge. */
export function useWins(today: DateKey) {
  const { data, markBadges } = useStore();
  const celebrate = useCelebrate();
  const prev = useRef<{ date: DateKey; s: ReturnType<typeof snapshot> } | null>(null);
  const fired = useRef(new Set<string>());

  useEffect(() => {
    const s = snapshot(data, today);
    const before = prev.current;
    prev.current = { date: today, s };
    const fresh = badges(data).filter((b) => b.earned && !data.badges.includes(b.id));
    if (fresh.length) markBadges(fresh.map((b) => b.id));
    // First load, a new day, an import, a reset or a settings change is not a win.
    if (!before || before.date !== today || before.s.settings !== s.settings || Math.abs(before.s.days - s.days) > 1) return;

    const once = (key: string) => !fired.current.has(key) && !!fired.current.add(key);
    const wins: Celebration[] = [];
    if (s.complete && !before.s.complete && once(`day-${today}`))
      wins.push({ title: 'Full day done', sub: s.streak > 1 ? `Every meal and the smoothie. That’s ${s.streak} days in a row.` : 'Every meal and the smoothie. This is how it’s built.', icon: 'flame' });
    // Deleting a workout lowers the goal: that's not a win.
    if (s.fuelled && !before.s.fuelled && s.goal >= before.s.goal && once(`fuel-${today}`))
      wins.push({ title: 'Calorie goal hit', sub: `${dayGoal(data.settings, data.days[today]).toLocaleString('en-CA')} calories in. The delivery truck showed up.`, icon: 'target' });
    if (s.level.level > before.s.level.level && once(`level-${s.level.level}`))
      wins.push({ title: `Level ${s.level.level}`, sub: `You’re a ${s.level.title} now.`, icon: 'bolt' });
    for (const b of fresh) if (once(b.id)) wins.push({ title: b.name, sub: `New badge: ${b.how.toLowerCase()}.`, icon: b.icon });
    if (!wins.length) return;
    // Several wins from one tap share one card.
    const [main, ...rest] = wins;
    celebrate({ ...main, extras: rest.map((w) => ({ icon: w.icon, label: w.sub.startsWith('New badge') ? `Badge: ${w.title}` : w.title })) });
  }, [data, today, celebrate, markBadges]);
}
