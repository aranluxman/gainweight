import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Avocado, CalendarClock, Check, ChevronRight, ChefHat, CupSoda, Drumstick, Dumbbell, Egg, Flame, Minus, Moon, Plus, Quote, Salad, Shuffle, Wheat, X, Zap } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CHECKLIST, MEALS, QUOTES } from '../lib/seed';
import { bestStreak, levelFor, totalXp, XP } from '../lib/game';
import { burned, computeStreak, dayGoal, dayTotals, daysSinceWeighIn, macroGoals, requiredItems, weeklyEggs } from '../lib/logic';
import { daysBetween, formatLong, fromKey, weekDays, weekStart } from '../lib/dates';
import { isVegDay, maxDiet } from '../lib/diet';
import { challengeFor } from '../lib/challenges';
import { inFridge } from '../lib/prep';
import type { ChecklistId, DateKey, MealId } from '../lib/types';
import { WeekStrip } from '../components/WeekStrip';
import { CheckRow } from '../components/CheckRow';
import { MealIcon } from '../components/FoodIcon';
import { SendBox } from '../components/AiSheet';
import { NutritionCard } from '../components/NutritionCard';
import { Bar, Card, IconTile, Num, Ring, SectionTitle, VegTag } from '../components/ui';

interface Props {
  today: DateKey;
  date: DateKey;
  onDate: (d: DateKey) => void;
  onAdd: (meal?: MealId) => void;
  /** The "what did you eat or do" box. */
  typed: string;
  onTyped: (v: string) => void;
  onTell: () => void;
  onGo: (to: 'progress' | 'prep' | 'profile') => void;
}

export function Home({ today, date, onDate, onAdd, typed, onTyped, onTell, onGo }: Props) {
  const { data, toggleCheck, changeEggs, eatPortion } = useStore();
  const toast = useToast();
  const { settings: s, days } = data;
  const day = days[date];
  const required = requiredItems(s);
  const streak = computeStreak(days, required, today);
  const veg = isVegDay(s, date);
  const items = CHECKLIST.filter((c) => s.checklist[c.id]);
  const done = items.filter((c) => day?.checks[c.id]).length;
  const isToday = date === today;
  const challengeDone = !!days[today]?.challenge && days[today]!.challenge === challengeFor(today, s, days[today]).id;
  const fridge = isToday ? inFridge(data.prep, today).filter((f) => f.diet <= maxDiet(s, today)) : [];

  const sub = (c: (typeof CHECKLIST)[number]) => {
    if (c.id === 'breakfast' && veg && !s.vegEggs) return 'Oats or peanut butter toast';
    const cals = day?.food.filter((f) => f.meal === c.id).reduce((n, f) => n + f.calories, 0) ?? 0;
    return cals ? `${cals.toLocaleString('en-CA')} calories logged` : (veg && c.vegSub) || c.sub;
  };

  return (
    <div>
      <header className="flex items-center justify-between pt-4 pb-4">
        <h1 className="flex items-center gap-2 text-[26px] font-bold tracking-[-0.035em]">
          <Logo /> GainTrack
        </h1>
        <button onClick={() => onGo('progress')} aria-label={`${streak} day streak. See progress`} className="press flex h-11 items-center gap-1.5 rounded-full bg-card px-4 text-[18px] font-semibold shadow-[0_1px_4px_rgb(0_0_0/0.06)]">
          <Flame key={streak} size={21} className={`text-orange ${streak ? 'flame-burst' : 'opacity-50'}`} fill="currentColor" strokeWidth={1.5} />
          <span className="num"><Num value={streak} /></span>
        </button>
      </header>

      <WeekStrip today={today} date={date} days={days} settings={s} onPick={onDate} />
      <div className="mt-5">
        <Carousel labels={['Today’s fuel', 'Level and week']}>
          <Fuel date={date} />
          <LevelPage today={today} streak={streak} onOpen={() => onGo('profile')} />
        </Carousel>
      </div>

      <form className="mt-1" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onTell(); }}>
        <Card className="p-4">
          <p className="mb-2.5 px-1 text-[16px] font-semibold">What did you eat or do?</p>
          <SendBox value={typed} onChange={onTyped} label="Type what you ate or did" placeholder="3 eggs, rice, ran track" send="Log it" />
        </Card>
      </form>

      <div className="mt-6"><QuoteLine today={today} /></div>
      {isToday && <Nudge today={today} onGo={onGo} />}
      {isToday && !challengeDone && <ChallengeCard today={today} />}

      <SectionTitle>{isToday ? 'Today’s nutrition' : 'Nutrition'}</SectionTitle>
      <NutritionCard key={date} day={day} maxDiet={maxDiet(s, date)} />

      <SectionTitle right={veg ? <VegTag label={`Veggie ${fromKey(date).toLocaleDateString('en-CA', { weekday: 'long' })}`} /> : <span className="num text-[15px] text-muted">{done} of {items.length}</span>}>
        {isToday ? 'Today’s boxes' : formatLong(date)}
      </SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {items.map((c) => (
          <CheckRow
            key={c.id}
            icon={<ItemIcon id={c.id} />}
            label={c.label}
            sub={sub(c)}
            star={c.id === 'smoothie'}
            checked={!!day?.checks[c.id]}
            xp={c.id === 'smoothie' ? XP.smoothie : c.id === 'workout' || c.id === 'sleep' ? XP.workout : XP.meal}
            onToggle={() => toggleCheck(date, c.id)}
          />
        ))}
      </Card>

      <Card className="mt-3 flex items-center gap-3.5 p-4">
        <IconTile color="#e2a93b" size={44}><Egg size={21} /></IconTile>
        <div className="min-w-0 flex-1">
          <p className="num text-[16px] font-semibold">{day?.eggs ?? 0} of {s.eggGoalDay} eggs</p>
          <p className="num mt-0.5 mb-2 text-[14px] text-muted">This week {weeklyEggs(days, date)} of {s.eggGoalWeek}</p>
          <Bar value={weeklyEggs(days, date) / s.eggGoalWeek} color="#e2a93b" />
        </div>
        <button onClick={() => changeEggs(date, -1)} disabled={!day?.eggs} aria-label="Remove an egg" className="press grid size-12 place-items-center rounded-full bg-fill disabled:opacity-35"><Minus size={20} strokeWidth={2.4} /></button>
        <button onClick={() => changeEggs(date, 1)} aria-label="Add an egg" className="press grid size-12 place-items-center rounded-full bg-solid text-on-solid"><Plus size={20} strokeWidth={2.4} /></button>
      </Card>

      {fridge.length > 0 && (
        <>
          <SectionTitle right={<TextLink onClick={() => onGo('prep')}>See all</TextLink>}>Ready in the fridge</SectionTitle>
          <div className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5">
            {fridge.map((f) => (
              <div key={f.id} className="card w-[172px] shrink-0 snap-start p-4">
                <MealIcon meal={f.meal} size={40} />
                <p className="mt-3 line-clamp-2 min-h-[42px] text-[15px] leading-snug font-semibold">{f.name}</p>
                <p className="num mt-1 text-[14px] text-muted">{f.calories} cal · {f.left} left</p>
                <button
                  onClick={() => {
                    const undo = eatPortion(date, f);
                    toast({ message: `${f.name} logged`, action: { label: 'Undo', onClick: undo } });
                  }}
                  className="press mt-3 h-11 w-full rounded-full bg-fill text-[15px] font-semibold active:bg-fill-2"
                >
                  I ate it
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <Eaten date={date} isToday={isToday} onAdd={onAdd} />
      <Training date={date} />
      {isToday && challengeDone && <ChallengeDone today={today} />}
    </div>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--color-solid)" />
      <path d="M7.5 22.5l6-6 4 3.2 7-8.2" fill="none" stroke="var(--color-accent)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.6 10.8h5.2V16" fill="none" stroke="var(--color-accent)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TextLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="press -my-2 flex h-11 items-center gap-0.5 text-[15px] font-medium text-muted">
      {children} <ChevronRight size={17} />
    </button>
  );
}

function ItemIcon({ id }: { id: ChecklistId }) {
  if (id === 'workout') return <IconTile color="#3f9d6b" size={44}><Dumbbell size={21} /></IconTile>;
  if (id === 'sleep') return <IconTile color="#5b6fc4" size={44}><Moon size={21} /></IconTile>;
  return <MealIcon meal={id} />;
}

function Carousel({ children, labels }: { children: ReactNode[]; labels: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  return (
    <>
      <div
        ref={box}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar relative -mx-5 flex snap-x snap-mandatory overflow-x-auto"
      >
        {children.map((c, i) => (
          <div key={i} className="w-full shrink-0 snap-center px-5" aria-hidden={page !== i} inert={page !== i}>{c}</div>
        ))}
      </div>
      <div className="mt-1 flex justify-center">
        {children.map((_, i) => (
          <button key={i} aria-label={labels[i]} aria-current={page === i} onClick={() => box.current?.scrollTo({ left: i * box.current.clientWidth, behavior: 'smooth' })} className="grid h-11 w-8 place-items-center">
            <span className={`size-2 rounded-full ${page === i ? 'bg-solid' : 'border border-faint'}`} />
          </button>
        ))}
      </div>
    </>
  );
}

function Fuel({ date }: { date: DateKey }) {
  const { data } = useStore();
  const [showEaten, setShowEaten] = useState(false);
  const t = dayTotals(data.days[date]);
  const goal = dayGoal(data.settings, data.days[date]);
  const extra = burned(data.days[date]);
  const g = macroGoals({ ...data.settings, calorieGoal: goal });
  const hit = t.calories >= goal;
  const macros: [string, number, number, string, typeof Wheat][] = [
    ['Protein', t.protein, g.protein, 'var(--color-protein)', Drumstick],
    ['Carbs', t.carbs, g.carbs, 'var(--color-carbs)', Wheat],
    ['Fats', t.fat, g.fat, 'var(--color-fat)', Avocado],
  ];
  const flip = () => setShowEaten((v) => !v);
  return (
    <button onClick={flip} aria-label={`${Math.round(t.calories)} of ${goal} calories eaten. Tap to switch between left and eaten`} className="block w-full text-left">
      <Card className="flex items-center justify-between p-6 pr-5">
        <div>
          <p className="num title text-[52px] font-bold"><Num value={showEaten ? t.calories : Math.max(0, goal - t.calories)} /></p>
          <p className="mt-1.5 text-[16px] text-muted">
            {hit && !showEaten ? <b className="font-semibold text-accent-text">Goal hit. Nice work.</b> : <>Calories <b className="font-semibold text-ink">{showEaten ? 'eaten' : 'left'}</b></>}
          </p>
          {extra > 0 && <p className="num mt-0.5 text-[14px] text-muted">Goal up {extra} from training</p>}
        </div>
        <Ring value={t.calories / goal} size={116} stroke={10}>
          <span className="grid size-14 place-items-center rounded-[20px] bg-soft"><Flame size={23} fill="currentColor" className={hit ? 'text-orange' : ''} /></span>
        </Ring>
      </Card>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {macros.map(([name, v, max, color, Icon]) => (
          <Card key={name} className="p-3.5 pb-4">
            <p className="num text-[22px] font-bold tracking-[-0.03em]"><Num value={Math.round(showEaten ? v : Math.max(0, max - v))} />g</p>
            <p className="text-[13px] tracking-[-0.02em] whitespace-nowrap text-muted">{name} <b className="font-semibold text-ink">{showEaten ? 'eaten' : 'left'}</b></p>
            <div className="mt-3.5 grid place-items-center">
              <Ring value={v / max} size={68} stroke={6.5} color={color}><Icon size={21} style={{ color }} /></Ring>
            </div>
          </Card>
        ))}
      </div>
    </button>
  );
}

function LevelPage({ today, streak, onOpen }: { today: DateKey; streak: number; onOpen: () => void }) {
  const { data } = useStore();
  const { settings: s, days } = data;
  const l = levelFor(totalXp(data));
  const week = weekDays(weekStart(today));
  const smoothies = week.filter((k) => days[k]?.checks.smoothie).length;
  const eggs = weeklyEggs(days, today);
  const best = Math.max(streak, bestStreak(days, s));
  const cells: [string, string, number, string, typeof Egg, number][] = [
    ['Eggs', 'this week', eggs / s.eggGoalWeek, '#e2a93b', Egg, eggs],
    ['Smoothies', 'this week', smoothies / 7, 'var(--color-orange)', CupSoda, smoothies],
    ['Best streak', 'in days', best ? streak / best : 0, 'var(--color-protein)', Flame, best],
  ];
  return (
    <button onClick={onOpen} className="block w-full text-left">
      <Card className="flex items-center justify-between p-6 pr-5">
        <div>
          <p className="title num text-[52px] font-bold">{l.level}</p>
          <p className="mt-1.5 text-[16px] text-muted">Level · <b className="font-semibold text-ink">{l.title}</b></p>
          <p className="num mt-0.5 text-[14px] text-muted">{l.need - l.into} XP to level {l.level + 1}</p>
        </div>
        <Ring value={l.pct} size={116} stroke={10} color="var(--color-orange)">
          <span className="grid size-14 place-items-center rounded-[20px] bg-soft"><Zap size={23} fill="currentColor" className="text-orange" /></span>
        </Ring>
      </Card>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {cells.map(([name, unit, pct, color, Icon, v]) => (
          <Card key={name} className="p-3.5 pb-4">
            <p className="num text-[22px] font-bold">{v}</p>
            <p className="text-[14px] leading-[1.35] text-muted"><b className="block font-semibold whitespace-nowrap text-ink">{name}</b>{unit}</p>
            <div className="mt-3.5 grid place-items-center"><Ring value={pct} size={68} stroke={6.5} color={color}><Icon size={21} style={{ color }} /></Ring></div>
          </Card>
        ))}
      </div>
    </button>
  );
}

function QuoteLine({ today }: { today: DateKey }) {
  const [skip, setSkip] = useState(0);
  const n = QUOTES.length;
  const q = QUOTES[(((daysBetween('2026-01-01', today) + skip) % n) + n) % n];
  return (
    <button onClick={() => setSkip((v) => v + 1)} aria-label="Next quote" className="press mt-3 flex w-full gap-3 px-1 text-left">
      <Quote size={18} fill="currentColor" strokeWidth={0} className="mt-1 shrink-0 text-orange" />
      <span key={skip} className="fade-up">
        <span className="block text-[18px] leading-snug font-medium tracking-[-0.01em] text-balance">{q.text}</span>
        {q.by && <span className="mt-1 block text-[14px] text-muted">{q.by}</span>}
      </span>
    </button>
  );
}

/** At most one reminder, and only when it matters. */
function Nudge({ today, onGo }: { today: DateKey; onGo: Props['onGo'] }) {
  const { data } = useStore();
  const sunday = fromKey(today).getDay() === 0;
  const weigh = daysSinceWeighIn(data.settings, data.weighIns, today) >= 7 && !data.weighIns.some((w) => w.date === today);
  const prep = sunday && !data.prep.done.includes(today);
  if (!weigh && !prep) return null;
  const [Icon, title, sub, to] = weigh
    ? ([CalendarClock, 'Time to weigh in', 'Morning, before eating. Takes 20 seconds.', 'progress'] as const)
    : ([ChefHat, 'It’s prep day', 'One hour now, lunches done until Thursday.', 'prep'] as const);
  return (
    <button onClick={() => onGo(to)} className="card press mt-6 flex w-full items-center gap-3.5 p-4 text-left">
      <IconTile color="#6593dd" size={44}><Icon size={21} /></IconTile>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        <span className="block text-[14px] text-muted">{sub}</span>
      </span>
      <ChevronRight size={18} className="text-faint" />
    </button>
  );
}

function ChallengeCard({ today }: { today: DateKey }) {
  const { data, setChallenge, swapChallenge } = useStore();
  const toast = useToast();
  const c = challengeFor(today, data.settings, data.days[today]);
  const finish = () => {
    setChallenge(today, c.id);
    toast({ message: 'Challenge done', action: { label: 'Undo', onClick: () => setChallenge(today, undefined) } });
  };
  return (
    <Card className="mt-6 p-5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-[14px] font-medium text-muted"><Zap size={16} fill="currentColor" className="text-orange" /> Daily challenge</p>
        <button onClick={() => swapChallenge(today)} aria-label="Swap for another challenge" className="press -my-3 -mr-2 grid size-11 place-items-center rounded-full text-muted"><Shuffle size={18} /></button>
      </div>
      <div key={c.id} className="fade-up">
        <p className="mt-2 text-[20px] leading-tight font-bold tracking-[-0.02em] text-balance">{c.title}</p>
        <p className="mt-1.5 text-[15px] leading-snug text-muted">{c.why}</p>
      </div>
      <button onClick={finish} className="press mt-4 flex h-12 w-full items-center justify-center rounded-full bg-fill text-[16px] font-semibold active:bg-fill-2">
        Done it (+{XP.challenge} XP)
      </button>
    </Card>
  );
}

/** Finished: out of the way, at the bottom of the page. */
function ChallengeDone({ today }: { today: DateKey }) {
  const { data, setChallenge } = useStore();
  const c = challengeFor(today, data.settings, data.days[today]);
  return (
    <Card className="mt-6 flex items-center gap-3.5 py-3 pr-2 pl-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text"><Check size={18} strokeWidth={3} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] text-muted">Challenge done</p>
        <p className="text-[15px] leading-snug font-semibold">{c.title}</p>
      </div>
      <button onClick={() => setChallenge(today, undefined)} className="press h-11 shrink-0 px-3 text-[15px] font-medium text-muted">Undo</button>
    </Card>
  );
}

/** Workouts you typed in. */
function Training({ date }: { date: DateKey }) {
  const { data, removeActivity } = useStore();
  const toast = useToast();
  const list = data.days[date]?.activities ?? [];
  if (!list.length) return null;
  return (
    <>
      <SectionTitle right={<span className="num text-[15px] text-muted">+{burned(data.days[date])} cal to eat</span>}>Training</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {list.map((a) => (
          <div key={a.id} className="flex min-h-[70px] items-center gap-3.5 py-2.5 pr-2 pl-4">
            <IconTile color="#3f9d6b" size={44}><Dumbbell size={21} /></IconTile>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] leading-snug font-semibold">{a.name}</p>
              <p className="num mt-0.5 text-[14px] text-muted">{a.minutes} min · about {a.calories} cal burned</p>
            </div>
            <button
              onClick={() => {
                const undo = removeActivity(date, a.id);
                toast({ message: `${a.name} removed`, action: { label: 'Undo', onClick: undo } });
              }}
              aria-label={`Remove ${a.name}`}
              className="press grid size-11 place-items-center rounded-full text-faint"
            ><X size={17} /></button>
          </div>
        ))}
      </Card>
    </>
  );
}

function Eaten({ date, isToday, onAdd }: { date: DateKey; isToday: boolean; onAdd: Props['onAdd'] }) {
  const { data, removeFood } = useStore();
  const toast = useToast();
  const food = data.days[date]?.food ?? [];
  const meals = MEALS.filter((m) => food.some((f) => f.meal === m.id));
  return (
    <>
      <SectionTitle right={food.length > 0 && <TextLink onClick={() => onAdd()}>Add</TextLink>}>{isToday ? 'Eaten today' : 'Eaten'}</SectionTitle>
      {!food.length && (
        <button onClick={() => onAdd()} className="press block w-full rounded-[26px] border border-line bg-soft px-6 pt-8 pb-7">
          <span aria-hidden className="relative mx-auto block h-[74px] w-[220px]">
            <span className="absolute inset-x-6 bottom-[-12px] h-10 rounded-[18px] border border-line bg-card" />
            <span className="absolute inset-x-3 bottom-[-6px] h-10 rounded-[18px] border border-line bg-card" />
            <span className="absolute inset-0 flex items-center gap-3.5 rounded-[20px] border border-line bg-card px-3.5">
              <IconTile color="#22c55e" size={46} round><Salad size={24} /></IconTile>
              <span className="flex-1 space-y-2.5"><span className="block h-1.5 rounded-full bg-track" /><span className="block h-1.5 w-3/5 rounded-full bg-track" /></span>
            </span>
          </span>
          <span className="mt-8 block text-[16px] text-muted">Tap + to add your first meal{isToday ? ' of the day' : ''}</span>
        </button>
      )}
      <div className="space-y-3">
        {meals.map((m) => {
          const list = food.filter((f) => f.meal === m.id);
          return (
            <Card key={m.id} className="overflow-hidden">
              <div className="flex items-center gap-3 py-2 pr-2 pl-4">
                <h3 className="flex-1 text-[16px] font-semibold">{m.label}</h3>
                <span className="num text-[15px] text-muted">{list.reduce((n, f) => n + f.calories, 0).toLocaleString('en-CA')} cal</span>
                <button onClick={() => onAdd(m.id)} aria-label={`Add to ${m.label}`} className="press grid size-11 place-items-center rounded-full"><Plus size={20} /></button>
              </div>
              <ul className="divide-y divide-line border-t border-line">
                {list.map((f) => (
                  <li key={f.id} className="flex min-h-[60px] items-center gap-2 py-2 pr-2 pl-4">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-snug font-medium">{f.name}</span>
                      <span className="num block text-[14px] text-muted">{Math.round(f.protein)} g protein{f.portion ? ` · ${f.portion}` : ''}</span>
                    </span>
                    <span className="num text-[16px] font-semibold">{f.calories}</span>
                    <button
                      onClick={() => {
                        const undo = removeFood(date, f.id);
                        toast({ message: `${f.name} removed`, action: { label: 'Undo', onClick: undo } });
                      }}
                      aria-label={`Remove ${f.name}`}
                      className="press grid size-11 place-items-center rounded-full text-faint"
                    ><X size={17} /></button>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </>
  );
}

/** Keeps the picked day sensible when midnight passes. */
export function useSelectedDay(today: DateKey) {
  const [date, setDate] = useState(today);
  const last = useRef(today);
  useEffect(() => {
    if (last.current !== today) setDate((d) => (d === last.current ? today : d));
    last.current = today;
  }, [today]);
  return [date, setDate] as const;
}
