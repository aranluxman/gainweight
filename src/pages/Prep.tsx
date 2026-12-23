import { useEffect, useState } from 'react';
import { BellRing, Check, ChevronRight, Clock, Leaf, Play, Refrigerator, RotateCcw, Timer } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { useCelebrate } from '../state/celebrate';
import { WHATS_IN, AISLES, inFridge, menuFor, PREP_MENUS, prepSunday, sessionOf, stockFridge, type PrepMenu, type PrepStep } from '../lib/prep';
import { formatLong, formatShort, fromKey } from '../lib/dates';
import { XP } from '../lib/game';
import type { DateKey, PrepState } from '../lib/types';
import { Sheet } from '../components/Sheet';
import { MealIcon } from '../components/FoodIcon';
import { Bar, Card, PrimaryButton, SecondaryButton, SectionTitle } from '../components/ui';

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function Prep({ today }: { today: DateKey }) {
  const { data, updatePrep, eatPortion } = useStore();
  const toast = useToast();
  const [cooking, setCooking] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const sunday = prepSunday(today);
  // Prepping early (say Saturday) uses the same session.
  const session = sessionOf(data.prep, sunday);
  const menu = menuFor(session, sunday);
  const fridge = inFridge(data.prep, today);
  const doneToday = data.prep.done.includes(today);
  const edit = (fn: (p: PrepState) => PrepState) => updatePrep((p) => fn(sessionOf(p, sunday)));
  const bought = menu.shopping.filter(([item]) => session.bought.includes(item)).length;

  return (
    <div>
      {fridge.length > 0 && (
        <>
          <h2 className="mb-3 flex items-center gap-2 px-1 text-[20px] font-bold tracking-[-0.02em]"><Refrigerator size={20} /> In the fridge</h2>
          <Card className="mb-8 divide-y divide-line overflow-hidden">
            {fridge.map((f) => (
              <div key={f.id} className="flex min-h-[76px] items-center gap-3.5 px-4 py-3">
                <MealIcon meal={f.meal} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] leading-snug font-semibold">{f.name}</p>
                  {f.meal === 'smoothie' && WHATS_IN[f.name] && <p className="mt-0.5 text-[14px] leading-snug text-muted">{WHATS_IN[f.name]}</p>}
                  <p className="num mt-0.5 text-[14px] text-muted">{f.left} left · eat by {fromKey(f.useBy).toLocaleDateString('en-CA', { weekday: 'short' })}, {formatShort(f.useBy)}</p>
                </div>
                <button
                  onClick={() => {
                    const undo = eatPortion(today, f);
                    toast({ message: `${f.name} logged`, action: { label: 'Undo', onClick: undo } });
                  }}
                  aria-label={`Ate one: ${f.name}`}
                  className="press h-11 shrink-0 rounded-full bg-fill px-4 text-[15px] font-semibold active:bg-fill-2"
                >
                  Eat
                </button>
              </div>
            ))}
          </Card>
        </>
      )}

      <Card className="p-5">
        <p className="text-[15px] text-muted">{sunday === today ? 'Today' : formatLong(sunday)}</p>
        <h2 className="title mt-1.5 text-[30px] font-bold text-balance">{menu.name}</h2>
        <p className="mt-2 text-[16px] leading-snug text-muted">{menu.blurb}</p>
        <p className="num mt-3 flex items-center gap-1.5 text-[15px] font-medium"><Clock size={16} /> About {menu.minutes} minutes, {menu.items.reduce((n, i) => n + i.count, 0)} portions</p>
        <PrimaryButton className="mt-5" onClick={() => setCooking(true)}>
          <Play size={18} fill="currentColor" /> {session.steps.length ? 'Keep cooking' : doneToday ? 'Cook it again' : 'Start cooking'}
        </PrimaryButton>
        <SecondaryButton className="mt-2.5 w-full" onClick={() => setChoosing(true)}>Pick a different menu</SecondaryButton>
      </Card>

      <SectionTitle>What you’ll have</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {menu.items.map((i) => (
          <div key={i.id} className="flex min-h-[72px] items-center gap-3.5 px-4 py-3">
            <MealIcon meal={i.meal} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[16px] leading-snug font-semibold">{i.name}{i.for === 'veg' && <Leaf size={15} className="shrink-0 text-accent-text" aria-label="Veggie" />}</p>
              {i.what && <p className="mt-0.5 text-[14px] leading-snug">{i.what}</p>}
              <p className="num mt-0.5 text-[14px] text-muted">{i.calories} cal · {i.protein} g protein{i.for === 'veg' ? ' · Thursday' : ''}</p>
            </div>
            <span className="num text-[17px] font-bold">×{i.count}</span>
          </div>
        ))}
      </Card>

      <SectionTitle right={<span className="num text-[15px] text-muted">{bought} of {menu.shopping.length}</span>}>Shopping list</SectionTitle>
      <Card className="overflow-hidden px-4 pb-1">
        {AISLES.filter((a) => menu.shopping.some(([, x]) => x === a)).map((aisle) => (
          <section key={aisle}>
            <h3 className="pt-4 text-[14px] font-medium text-muted">{aisle}</h3>
            {menu.shopping.filter(([, x]) => x === aisle).map(([item]) => {
              const on = session.bought.includes(item);
              return (
                <button key={item} role="checkbox" aria-checked={on} onClick={() => edit((p) => ({ ...p, bought: flip(p.bought, item) }))} className="flex min-h-12 w-full items-center gap-3 text-left">
                  <Tick on={on} />
                  <span className={`text-[16px] transition-opacity ${on ? 'line-through opacity-50' : ''}`}>{item}</span>
                </button>
              );
            })}
          </section>
        ))}
      </Card>

      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Pick a menu">
        <p className="mb-3 text-[15px] text-muted">It changes every week by itself. Every menu has a veggie box for Thursday.</p>
        <div className="divide-y divide-line">
          {PREP_MENUS.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                edit((p) => (m.id === menu.id ? p : { ...p, menuId: m.id, bought: [], steps: [], timers: {} }));
                setChoosing(false);
              }}
              className="flex min-h-[76px] w-full items-center gap-3 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{m.name}</span>
                <span className="block text-[14px] text-muted">{m.blurb} About {m.minutes} min.</span>
              </span>
              {m.id === menu.id ? <Check size={20} strokeWidth={2.6} className="text-accent-text" /> : <ChevronRight size={18} className="text-faint" />}
            </button>
          ))}
        </div>
      </Sheet>
      <CookSheet open={cooking} onClose={() => setCooking(false)} today={today} menu={menu} session={session} edit={edit} />
    </div>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span className={`grid size-[26px] shrink-0 place-items-center rounded-full border-2 ${on ? 'tick-on border-transparent bg-accent text-accent-ink' : 'border-fill-2'}`}>
      {on && <Check size={15} strokeWidth={3.4} />}
    </span>
  );
}

const left = (end: number, now: number) => {
  const s = Math.max(0, Math.ceil((end - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function CookSheet({ open, onClose, today, menu, session, edit }: { open: boolean; onClose: () => void; today: DateKey; menu: PrepMenu; session: PrepState; edit: (fn: (p: PrepState) => PrepState) => void }) {
  const { updatePrep } = useStore();
  const celebrate = useCelebrate();
  const [now, setNow] = useState(Date.now);
  const running = Object.values(session.timers).some((t) => t > now);
  const allDone = menu.steps.every((s) => session.steps.includes(s.id));

  useEffect(() => {
    if (!open || !Object.keys(session.timers).length) return;
    let last = Date.now();
    setNow(last);
    const id = window.setInterval(() => {
      const t = Date.now();
      if (Object.values(session.timers).some((end) => end > last && end <= t)) ring();
      last = t;
      setNow(t);
    }, 500);
    return () => window.clearInterval(id);
  }, [open, session.timers]);

  // Keep the screen awake while cooking, so timers can ring and you don't unlock with greasy hands.
  useEffect(() => {
    if (!open || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let off = false;
    const get = () =>
      document.visibilityState === 'visible' &&
      navigator.wakeLock.request('screen').then((l) => (off ? void l.release() : void (lock = l)), () => {});
    get();
    document.addEventListener('visibilitychange', get);
    return () => {
      off = true;
      document.removeEventListener('visibilitychange', get);
      lock?.release().catch(() => {});
    };
  }, [open]);

  const start = (s: PrepStep) => {
    unlockSound();
    edit((p) => ({ ...p, timers: { ...p.timers, [s.id]: Date.now() + s.timer! * 60_000 } }));
  };
  const clear = (id: string) => edit((p) => ({ ...p, timers: Object.fromEntries(Object.entries(p.timers).filter(([k]) => k !== id)) }));
  const finish = () => {
    const first = !session.done.includes(today);
    updatePrep((p) => ({ ...stockFridge(p, menu, today), steps: [], bought: [] }));
    onClose();
    celebrate({ title: 'Fridge is stocked', sub: `${menu.items.reduce((n, i) => n + i.count, 0)} portions ready. Lunches are done until Thursday.`, icon: 'chef', extras: first ? [{ icon: 'bolt', label: `+${XP.prep} XP` }] : undefined });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={menu.name}
      tall
      footer={
        <PrimaryButton onClick={finish} disabled={!allDone}>
          {allDone ? 'Put it in the fridge' : `${menu.steps.length - menu.steps.filter((s) => session.steps.includes(s.id)).length} steps to go`}
        </PrimaryButton>
      }
    >
      <Bar value={menu.steps.filter((s) => session.steps.includes(s.id)).length / menu.steps.length} />
      <p className="mt-3 text-[14px] leading-relaxed text-muted">Do them in order. While something cooks, start the next one.{running ? ' Keep the app open so the timer can ring.' : ''}</p>
      <ol className="mt-2 divide-y divide-line">
        {menu.steps.map((s) => {
          const on = session.steps.includes(s.id);
          const end = session.timers[s.id];
          const rang = end !== undefined && end <= now;
          return (
            <li key={s.id} className="py-4">
              <button role="checkbox" aria-checked={on} onClick={() => { edit((p) => ({ ...p, steps: flip(p.steps, s.id) })); if (!on && end) clear(s.id); }} className="flex min-h-11 w-full gap-3.5 text-left">
                <Tick on={on} />
                <span className={`min-w-0 transition-opacity ${on ? 'opacity-50' : ''}`}>
                  <span className="block text-[17px] leading-[1.5] font-semibold">{s.title}</span>
                  {!on && <span className="mt-1 block text-[15px] leading-relaxed text-muted">{s.body}</span>}
                </span>
              </button>
              {s.timer && !on && (
                <div className="mt-3 pl-10">
                  {end === undefined ? (
                    <button onClick={() => start(s)} className="press flex h-11 items-center gap-2 rounded-full bg-fill px-4 text-[15px] font-semibold active:bg-fill-2"><Timer size={17} /> Start {s.timer} min</button>
                  ) : (
                    <div className={`flex h-14 items-center gap-3 rounded-full pr-1.5 pl-5 ${rang ? 'bg-orange text-orange-ink' : 'bg-solid text-on-solid'}`} role="timer">
                      {rang ? <BellRing size={20} /> : <Timer size={20} />}
                      <span className="num flex-1 text-[20px] font-bold">{rang ? 'Time’s up' : left(end, now)}</span>
                      <button onClick={() => clear(s.id)} aria-label="Reset timer" className="press grid size-11 place-items-center rounded-full"><RotateCcw size={18} /></button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}

let audio: AudioContext | null = null;
/** iPhones only allow sound that was unlocked by a tap, so do it when the timer starts. */
function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // No sound: the timer still turns orange.
  }
}
function ring() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (let i = 0; i < 4; i++) {
    const t = audio.currentTime + i * 0.32;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = i % 2 ? 1175 : 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }
}
