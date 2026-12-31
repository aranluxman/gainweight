import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Avocado, CalendarClock, ChevronRight, ChefHat, Drumstick, Dumbbell, Flame, Lightbulb, MessageCircle, Plus, Quote, Salad, Wheat, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { mealNow, MEALS, QUOTES } from '../lib/seed';
import { burned, computeStreak, dayGoal, dayTotals, daysSinceWeighIn, macroGoals } from '../lib/logic';
import { daysBetween, formatLong, fromKey } from '../lib/dates';
import { dietWord, isVegDay, maxDiet } from '../lib/diet';
import { microGoals } from '../lib/nutrients';
import { inFridge } from '../lib/prep';
import type { DateKey, MealId } from '../lib/types';
import { AskBackground } from '../components/Background';
import { WeekStrip } from '../components/WeekStrip';
import { CheckRow } from '../components/CheckRow';
import { MealIcon } from '../components/FoodIcon';
import { SendBox } from '../components/AiSheet';
import { NutritionCard, VitaminsCard } from '../components/NutritionCard';
import { DishRow } from '../components/DishRow';
import { CustomizeGoals, GoalBars } from '../components/Goals';
import { mealPhotos } from '../components/MealSheet';
import { Photo } from '../components/Photo';
import { Card, Chevron, Chip, Collapse, FoldTitle, IconTile, Logo, Num, ProfileLink, Ring, SectionTitle, VegTag } from '../components/ui';
import { dishesOf } from '../lib/dishes';
import { useFold } from '../state/useFold';

interface Props {
  today: DateKey;
  date: DateKey;
  onDate: (d: DateKey) => void;
  onAdd: (meal?: MealId) => void;
  /** Opens one meal in full, or right at its chat. */
  onMeal: (meal: MealId, chat?: boolean) => void;
  /** The "what did you eat or do" box. */
  typed: string;
  onTyped: (v: string) => void;
  onTell: () => void;
  /** Opens the "what should I eat next" ideas. */
  onNext: () => void;
  onGo: (to: 'progress' | 'prep') => void;
}

export function Home({ today, date, onDate, onAdd, onMeal, typed, onTyped, onTell, onNext, onGo }: Props) {
  const { data, toggleCheck, eatPortion } = useStore();
  const [customize, setCustomize] = useState(false);
  const toast = useToast();
  const { settings: s, days } = data;
  const day = days[date];
  const streak = computeStreak(days, today);
  const veg = isVegDay(s, date);
  const done = MEALS.filter((c) => day?.checks[c.id]).length;
  const isToday = date === today;
  const fridge = isToday ? inFridge(data.prep, today).filter((f) => f.diet <= maxDiet(s, today)) : [];

  const sub = (c: (typeof MEALS)[number]) => {
    const cals = day?.food.filter((f) => f.meal === c.id).reduce((n, f) => n + f.calories, 0) ?? 0;
    return cals ? `${Math.round(cals).toLocaleString('en-CA')} calories logged` : c.sub;
  };

  return (
    <div>
      <header className="flex items-center justify-between pt-4 pb-4">
        <h1 className="hidden text-[28px] font-bold tracking-[-0.03em] lg:block">Hi, {s.name}</h1>
        <h1 className="flex items-center gap-2 text-[22px] font-bold tracking-[-0.035em] whitespace-nowrap max-[359px]:gap-1.5 max-[359px]:text-[17px] lg:hidden">
          <Logo size={32} /> FuelFrame AI
        </h1>
        <div className="flex items-center gap-2.5">
        <button onClick={() => onGo('progress')} aria-label={`${streak} day streak. See progress`} className="press flex h-11 items-center gap-1.5 rounded-full bg-card px-4 text-[18px] font-semibold shadow-[0_1px_4px_rgb(0_0_0/0.06)]">
          <Flame key={streak} size={21} className={`text-orange ${streak ? 'flame-burst' : 'opacity-50'}`} fill="currentColor" strokeWidth={1.5} />
          <span className="num"><Num value={streak} /></span>
        </button>
        <ProfileLink />
        </div>
      </header>

      <AskBackground />
      <WeekStrip today={today} date={date} days={days} settings={s} onPick={onDate} />
      <div className="two mt-5 md:grid-rows-[auto_1fr]">
      <div>
      <TalkCard meals={MEALS.filter((m) => day?.food.some((f) => f.meal === m.id))} onPick={(m) => onMeal(m, true)} onNext={isToday ? onNext : undefined} />

      <Fuel date={date} />

      <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onTell(); }}>
        <Card className="p-4">
          <p className="mb-2.5 px-1 text-[16px] font-semibold">What did you eat or do?</p>
          <SendBox value={typed} onChange={onTyped} label="Type what you ate or did" placeholder="3 eggs, rice, ran track" send="Log it" />
        </Card>
      </form>

      {isToday && <Nudge today={today} onGo={onGo} />}
      </div>

      <div className="side md:row-span-2 md:row-start-1">
      <SectionTitle>{isToday ? 'Today’s nutrition' : 'Nutrition'}</SectionTitle>
      <NutritionCard day={day} />
      <div className="mt-3"><VitaminsCard key={date} day={day} maxDiet={maxDiet(s, date)} goals={microGoals(s)} /></div>

      <SectionTitle right={<TextLink onClick={() => setCustomize(true)}>Customize</TextLink>}>Your goals</SectionTitle>
      <GoalBars date={date} />
      <CustomizeGoals open={customize} onClose={() => setCustomize(false)} />

      <div className="mt-6"><QuoteLine today={today} /></div>
      </div>

      <div className="md:col-start-1">
      <SectionTitle right={veg ? <VegTag label={`${dietWord(s)} ${fromKey(date).toLocaleDateString('en-CA', { weekday: 'long' })}`} /> : <span className="num text-[15px] text-muted">{done} of {MEALS.length}</span>}>
        {isToday ? 'Today’s boxes' : formatLong(date)}
      </SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {MEALS.map((c) => (
          <CheckRow
            key={c.id}
            icon={<MealIcon meal={c.id} />}
            label={c.label}
            sub={sub(c)}
            checked={!!day?.checks[c.id]}
            onOpen={() => onMeal(c.id)}
            onToggle={() => toggleCheck(date, c.id)}
          />
        ))}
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

      <Eaten date={date} isToday={isToday} onAdd={onAdd} onMeal={onMeal} />
      <Training date={date} />
      </div>
      </div>
    </div>
  );
}

export function TextLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="press -my-2 flex h-11 items-center gap-0.5 text-[15px] font-medium text-muted">
      {children} <ChevronRight size={17} />
    </button>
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
    ['Fat', t.fat, g.fat, 'var(--color-fat)', Avocado],
  ];
  const flip = () => setShowEaten((v) => !v);
  return (
    <button onClick={flip} aria-label={`${Math.round(t.calories)} of ${goal} calories eaten. Tap to switch between left and eaten`} className="block w-full text-left">
      <Card className="flex items-center justify-between p-6 pr-5 max-[359px]:p-4">
        <div>
          <p className="num title text-[52px] font-bold max-[359px]:text-[42px]"><Num value={showEaten ? t.calories : Math.max(0, goal - t.calories)} /></p>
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
          <Card key={name} className="p-3.5 pb-4 max-[359px]:px-2">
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
    : ([ChefHat, 'It’s prep day', 'About an hour now, and lunches are done for days.', 'prep'] as const);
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

function Eaten({ date, isToday, onAdd, onMeal }: { date: DateKey; isToday: boolean; onAdd: Props['onAdd']; onMeal: Props['onMeal'] }) {
  const { data } = useStore();
  const [open, toggle] = useFold('eaten', true);
  const day = data.days[date];
  const food = day?.food ?? [];
  const meals = MEALS.filter((m) => food.some((f) => f.meal === m.id) || day?.photos?.[m.id]?.length);
  const title = isToday ? 'Eaten today' : 'Eaten';
  if (!meals.length)
    return (
      <>
        <SectionTitle>{title}</SectionTitle>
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
      </>
    );
  return (
    <>
      <FoldTitle open={open} onToggle={toggle} controls="eaten" right={open ? <TextLink onClick={() => onAdd()}>Add</TextLink> : <span className="num text-[15px] text-muted">{Math.round(dayTotals(day).calories).toLocaleString('en-CA')} cal</span>}>{title}</FoldTitle>
      <Collapse open={open} id="eaten">
        <div className="space-y-3 pb-3">
          {meals.map((m) => {
            const dishes = dishesOf(food.filter((f) => f.meal === m.id));
            // Photos from a scan are on their dish, and all of them are in the meal itself.
            const extra = dishes.some((d) => d.photo) ? [] : mealPhotos(day, m.id);
            return (
              <Card key={m.id} className="overflow-hidden">
                <div className="flex items-center">
                  <button onClick={() => onMeal(m.id)} aria-label={`See ${m.label} in detail`} className="flex min-h-14 min-w-0 flex-1 items-center gap-1 pl-4 text-left active:bg-fill">
                    <h3 className="text-[17px] font-semibold">{m.label}</h3>
                    <ChevronRight size={17} className="text-faint" />
                    <span className="num ml-auto text-[15px] text-muted">{Math.round(dishes.reduce((n, d) => n + d.parts.reduce((c, f) => c + f.calories, 0), 0)).toLocaleString('en-CA')} cal</span>
                  </button>
                  <button onClick={() => onAdd(m.id)} aria-label={`Add to ${m.label}`} className="press mx-1 grid size-12 shrink-0 place-items-center rounded-full"><Plus size={20} /></button>
                </div>
                <ul className="divide-y divide-line border-t border-line">
                  {dishes.map((d) => <DishRow key={d.key} dish={d} date={date} className="px-4" />)}
                </ul>
                {extra.length > 0 && (
                  <button onClick={() => onMeal(m.id)} aria-label={`See your ${m.label.toLowerCase()} photos`} className="flex w-full gap-2 border-t border-line px-4 py-3 active:bg-fill">
                    {extra.slice(0, 4).map((p) => <span key={p} className="block size-16 overflow-hidden rounded-[16px]"><Photo path={p} alt="" className="size-full" /></span>)}
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      </Collapse>
    </>
  );
}

/** The chat about what you ate, first thing on the page. With several meals it asks which one. */
function TalkCard({ meals, onPick, onNext }: { meals: typeof MEALS; onPick: (m: MealId) => void; onNext?: () => void }) {
  const [asking, setAsking] = useState(false);
  const several = meals.length > 1;
  return (
    <Card className="mb-3 overflow-hidden">
      <button aria-expanded={several ? asking : undefined} onClick={() => (several ? setAsking(!asking) : onPick(meals[0]?.id ?? mealNow()))} className="flex min-h-[76px] w-full items-center gap-3.5 px-4 py-3.5 text-left active:bg-fill">
        <IconTile color="#f97316" size={48}><MessageCircle size={23} /></IconTile>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">Chat about what you ate</span>
          <span className="block text-[14px] leading-snug text-muted">{meals.length ? 'Ask what it does to you, or what to add' : 'Tell the AI what you had and it logs it'}</span>
        </span>
        {several ? <Chevron open={asking} /> : <ChevronRight size={18} className="shrink-0 text-faint" />}
      </button>
      {several && (
        <Collapse open={asking}>
          <div role="group" aria-label="Which meal?" className="flex flex-wrap gap-2 px-4 pb-4">
            {meals.map((m) => <Chip key={m.id} active={false} onClick={() => { setAsking(false); onPick(m.id); }}>{m.short}</Chip>)}
          </div>
        </Collapse>
      )}
      {onNext && (
        <button onClick={onNext} className="flex min-h-14 w-full items-center gap-3.5 border-t border-line px-4 py-2 text-left active:bg-fill">
          <span className="grid w-12 shrink-0 place-items-center"><Lightbulb size={21} className="text-orange-text" /></span>
          <span className="min-w-0 flex-1 text-[16px] font-semibold">What should I eat next?</span>
          <ChevronRight size={18} className="shrink-0 text-faint" />
        </button>
      )}
    </Card>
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
