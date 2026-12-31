import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, Clock, Leaf, Minus, PencilLine, Plus, Refrigerator, Search, Star, Trash2, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { kitchensOf } from '../lib/background';
import { mealForCategory, mealNow, MEALS } from '../lib/seed';
import { nutritionFor, normal, searchFoods, useFoodDb, type DbFood } from '../lib/foods';
import { dietOf, dietWord, maxDiet as maxDietOn } from '../lib/diet';
import { inFridge } from '../lib/prep';
import { recentDishes, type Dish } from '../lib/dishes';
import { dayTotals, round1 } from '../lib/logic';
import { formatShort } from '../lib/dates';
import { uid } from '../lib/id';
import type { DateKey, Food, FoodEntry, FridgeItem, MealId, Nutrition } from '../lib/types';
import { Sheet } from './Sheet';
import { FoodIcon, MealIcon, RecipeTile } from './FoodIcon';
import { Chip, Field, IconTile, PrimaryButton, SecondaryButton, Toggle, inputClass } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  date: DateKey;
  today: DateKey;
  /** Preselected meal; otherwise it guesses from the time. */
  meal?: MealId;
}

export function AddFoodSheet({ open, onClose, date, today, meal }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={date === today ? 'Log food' : `Log food: ${formatShort(date)}`} tall>
      <Picker date={date} today={today} initialMeal={meal} />
    </Sheet>
  );
}

const sum = (d: Dish) => dayTotals({ checks: {}, food: d.parts });
/** Shown before you search or ask for more. */
const STAPLES = 10;
const EGG = /^(boiled|fried|scrambled|poached) eggs?$/i;
const eggsIn = (name: string, grams: number) => (EGG.test(name) ? Math.round(grams / (/scrambled/i.test(name) ? 60 : 50)) || undefined : undefined);

/** Food search. In a sheet, or on the Log page with `children` under the search box. */
export function Picker({ date, today, initialMeal, page, children }: { date: DateKey; today: DateKey; initialMeal?: MealId; page?: boolean; children?: ReactNode }) {
  const { data, addFood, eatPortion, deleteFood, toggleStar } = useStore();
  const toast = useToast();
  const { db, failed } = useFoodDb(true);
  const [meal, setMeal] = useState<MealId>(initialMeal ?? mealNow());
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<number | null>(null);
  const [picked, setPicked] = useState<DbFood | null>(null);
  const [custom, setCustom] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [more, setMore] = useState(false);
  const q = useDeferredValue(query);
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring the picked meal into view without moving the page.
    const el = chips.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (el && chips.current) chips.current.scrollTo({ left: el.offsetLeft - 60, behavior: 'smooth' });
  }, [meal, picked, custom]);
  // Opening a food starts at its top. Going back lands where you were in the list.
  const root = useRef<HTMLDivElement>(null);
  const at = useRef(0);
  const scroller = () => root.current?.closest('[data-scroll]') ?? document.scrollingElement!;
  const mark = () => { at.current = scroller().scrollTop; };
  useLayoutEffect(() => {
    scroller().scrollTop = picked || custom ? 0 : at.current;
  }, [picked, custom]);
  const dayMax = maxDietOn(data.settings, date);
  const max = showAll ? 2 : dayMax;
  const label = MEALS.find((m) => m.id === meal)!.short;

  const log = (entry: Omit<FoodEntry, 'id' | 'meal'>, to: MealId = meal) => {
    const undo = addFood(date, { ...entry, meal: to });
    const name = MEALS.find((m) => m.id === to)!.short;
    toast({ message: `${entry.name}: ${entry.calories} cal to ${name}`, action: { label: 'Undo', onClick: undo } });
  };
  const again = (d: Dish) => {
    // Without the photo: that one shows an earlier meal.
    const undos = d.parts.map(({ id: _i, meal: _m, photo: _p, ...f }) => addFood(date, { ...f, dish: d.parts.length > 1 ? d.name : undefined, meal }));
    toast({ message: `${d.name}: ${sum(d).calories} cal to ${label}`, action: { label: 'Undo', onClick: () => undos.reverse().forEach((u) => u()) } });
  };
  const logDb = (f: DbFood, grams = f.portions[0][1], portion = f.portions[0][0]) =>
    log({ name: f.name, portion, ...nutritionFor(f, grams), eggs: eggsIn(f.name, grams) });
  const eat = (f: FridgeItem) => {
    const undo = eatPortion(date, f);
    toast({ message: `${f.name} logged`, action: { label: 'Undo', onClick: undo } });
  };

  const words = normal(q).split(' ').filter(Boolean);
  const matches = (name: string) => words.every((w) => ` ${normal(name)}`.includes(` ${w}`));
  const kitchens = useMemo(() => kitchensOf(data.settings.background), [data.settings.background]);
  const results = useMemo(() => (db ? searchFoods(db, q, { maxDiet: max, group, kitchens }) : []), [db, q, max, group, kitchens]);
  const mine = data.foods.filter((f) => group === null && matches(f.name) && dietOf(f) <= max);
  const recipes = words.length && group === null ? data.recipes.filter((r) => matches(r.name) && dietOf(r) <= max).slice(0, 4) : [];
  const fridge = inFridge(data.prep, today).filter((f) => f.diet <= max);
  const starred = useMemo(() => {
    const byName = new Map(db?.foods.map((f) => [f.name, f]));
    return data.settings.starred.flatMap((n) => byName.get(n) ?? []);
  }, [db, data.settings.starred]);
  const recent = useMemo(() => recentDishes(data.days, 20).filter((f) => !data.settings.starred.includes(f.name)), [data.days, data.settings.starred]);
  const browsing = !words.length && group === null;

  // Best matches, then recipes, then everything else.
  const top = recipes.length ? results.slice(0, 5) : browsing ? results.filter((f) => !starred.includes(f)) : results;
  const shown = browsing && !more ? top.slice(0, STAPLES) : top;
  const row = (f: DbFood) => (
    <Item key={f.name} icon={<FoodIcon group={f.group} />} name={f.name} n={nutritionFor(f, f.portions[0][1])} sub={f.portions[0][0]} onAdd={() => logDb(f)} onOpen={() => { mark(); setPicked(f); }} />
  );

  if (picked) return <div ref={root}><Portion food={picked} label={label} starred={data.settings.starred.includes(picked.name)} onStar={() => toggleStar(picked.name)} onBack={() => setPicked(null)} onAdd={(g, p) => { logDb(picked, g, p); setPicked(null); }} /></div>;
  if (custom) return <div ref={root}><CustomFood name={query} label={label} onBack={() => setCustom(false)} onAdd={(e) => { log(e); setCustom(false); setQuery(''); at.current = 0; }} /></div>;

  return (
    <div ref={root}>
      <div className={page ? 'pb-3' : 'sticky top-0 z-10 -mx-5 bg-[var(--glass-sheet)] px-5 pb-3'}>
        <label className={`flex h-[52px] items-center gap-3 rounded-full border border-line pr-1.5 pl-4 focus-within:border-ink/40 ${page ? 'bg-card' : 'bg-soft'}`}>
          <Search size={20} className="shrink-0 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            placeholder={db ? `Search ${db.foods.length.toLocaleString('en-CA')} foods` : 'Search foods'}
            aria-label="Search foods"
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label="Clear search" className="press grid size-10 place-items-center rounded-full text-muted">
              <X size={18} />
            </button>
          )}
        </label>
        <div ref={chips} role="group" className="no-scrollbar relative -mx-5 mt-3 flex gap-2 overflow-x-auto px-5" aria-label="Meal">
          {MEALS.map((m) => (
            <Chip key={m.id} active={meal === m.id} onClick={() => setMeal(m.id)}>
              {m.short}
            </Chip>
          ))}
        </div>
      </div>

      {!words.length && children}
      <div className={page ? 'card overflow-hidden px-5 pt-1 pb-5' : ''}>
      {dayMax < 2 && (
        <div className={`mb-2 flex items-center gap-3 rounded-[20px] bg-accent-soft px-4 py-3 ${page ? 'mt-4' : ''}`}>
          <Leaf size={18} className="shrink-0 text-accent-text" />
          <p className="flex-1 text-[14px] leading-snug">
            <b className="font-semibold">{dietWord(data.settings)} day.</b> {showAll ? 'Showing everything.' : `${dayMax < 0 ? 'Meat, fish, eggs and dairy' : dayMax === 0 ? 'Meat, fish and eggs' : 'Meat and fish'} are hidden.`}
          </p>
          <button onClick={() => setShowAll(!showAll)} className="press h-10 shrink-0 px-1 text-[14px] font-semibold text-accent-text">
            {showAll ? 'Hide again' : 'Show all'}
          </button>
        </div>
      )}

      {browsing && fridge.length > 0 && (
        <List title="In your fridge" icon={Refrigerator}>
          {fridge.map((f) => (
            <Item key={f.id} icon={<MealIcon meal={f.meal} />} name={f.name} n={f} sub={`${f.left} left`} onAdd={() => eat(f)} onOpen={() => eat(f)} />
          ))}
        </List>
      )}
      {browsing && starred.some((f) => f.diet <= max) && (
        <List title="Starred" icon={Star}>{starred.filter((f) => f.diet <= max).map(row)}</List>
      )}
      {browsing && recent.length > 0 && (
        <List title="Recent" icon={Clock}>
          {recent.slice(0, 5).map((d) => (
            <Item key={d.key} icon={<MealIcon meal={d.meal} />} name={d.name} n={sum(d)} sub={d.parts.length > 1 ? `${d.parts.length} items` : d.parts[0].portion} onAdd={() => again(d)} onOpen={() => again(d)} />
          ))}
        </List>
      )}
      {mine.length > 0 && (browsing || words.length > 0) && (
        <List title="My foods" icon={PencilLine}>
          {mine.map((f) => (
            <Item
              key={f.id}
              icon={<IconTile color="#22c55e" size={44}><PencilLine size={20} /></IconTile>}
              name={f.name}
              n={f}
              onAdd={() => log({ name: f.name, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat })}
              onOpen={() => log({ name: f.name, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat })}
              onDelete={() => deleteFood(f.id)}
            />
          ))}
        </List>
      )}
      {db && (
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Food type">
          <GroupChip active={group === null} onClick={() => setGroup(null)}>All</GroupChip>
          {db.groups.map((g, i) => (
            <GroupChip key={g} active={group === i} onClick={() => setGroup(group === i ? null : i)}>{g}</GroupChip>
          ))}
        </div>
      )}
      {top.length > 0 && <List title={browsing ? 'Easy staples' : words.length ? 'Foods' : db!.groups[group!]}>{shown.map(row)}</List>}
      {shown.length < top.length && <button onClick={() => setMore(true)} className="press h-12 w-full text-[15px] font-semibold text-muted">Show {top.length - shown.length} more</button>}
      {recipes.length > 0 && (
        <List title="Recipes">
          {recipes.map((r) => {
            const add = () => log({ name: r.name, calories: r.calories, protein: r.protein, carbs: r.carbs, fat: r.fat, micros: r.micros, eggs: r.eggs, portion: 'Recipe' }, initialMeal ? meal : mealForCategory(r.category, new Date().getHours()));
            return <Item key={r.id} icon={<RecipeTile category={r.category} color={r.color} size={44} />} name={r.name} n={r} onAdd={add} onOpen={add} />;
          })}
        </List>
      )}
      {results.length > top.length && <List title="More foods">{results.slice(top.length).map(row)}</List>}
      {!db && <p className="py-10 text-center text-[15px] text-muted">{failed ? 'Couldn’t load the food list. Connect to the internet once and reopen this.' : 'Loading foods…'}</p>}
      {db && words.length > 0 && !results.length && !mine.length && !recipes.length && (
        <p className="pt-8 pb-2 text-center text-[15px] text-muted">
          Nothing called “{query.trim()}”{max < 2 ? ' that fits today' : ''}. Add it once and it’s saved.
        </p>
      )}
      <SecondaryButton className="mt-4 w-full" onClick={() => { mark(); setCustom(true); }}>
        <PencilLine size={18} /> {query.trim() ? `Add “${query.trim().slice(0, 24)}” myself` : 'Add my own food'}
      </SecondaryButton>
      </div>
    </div>
  );
}

function GroupChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={`press h-11 shrink-0 px-2 text-[14px] whitespace-nowrap ${active ? 'font-semibold text-ink underline decoration-2 underline-offset-8' : 'font-medium text-muted'}`}>
      {children}
    </button>
  );
}

function List({ title, icon: Icon, children }: { title: string; icon?: typeof Clock; children: React.ReactNode }) {
  return (
    <section className="mt-3">
      <h3 className="flex items-center gap-1.5 text-[14px] font-medium text-muted">
        {Icon && <Icon size={15} />} {title}
      </h3>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  );
}

function Item({ icon, name, n, sub, onAdd, onOpen, onDelete }: { icon: React.ReactNode; name: string; n: Nutrition; sub?: string; onAdd: () => void; onOpen: () => void; onDelete?: () => void }) {
  return (
    <li className="flex items-center gap-1">
      <button onClick={onOpen} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-60">
        {icon}
        <span className="min-w-0">
          <span className="line-clamp-2 text-[16px] leading-snug font-medium">{name}</span>
          <span className="num mt-0.5 line-clamp-2 text-[14px] leading-snug text-muted">
            {sub ? `${sub} · ` : ''}{Math.round(n.calories)} cal · {Math.round(n.protein)} g protein
          </span>
        </span>
      </button>
      {onDelete && (
        <button onClick={onDelete} aria-label={`Delete ${name}`} className="press grid size-11 shrink-0 place-items-center rounded-full text-faint">
          <Trash2 size={17} />
        </button>
      )}
      <button onClick={onAdd} aria-label={`Add ${name}`} className="press grid size-11 shrink-0 place-items-center rounded-full bg-fill active:bg-fill-2">
        <Plus size={20} strokeWidth={2.3} />
      </button>
    </li>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="press -ml-2 flex h-11 items-center gap-1 pr-3 text-[15px] font-semibold text-muted">
      <ChevronLeft size={20} /> Back
    </button>
  );
}

function Portion({ food, label, starred, onStar, onBack, onAdd }: { food: DbFood; label: string; starred: boolean; onStar: () => void; onBack: () => void; onAdd: (grams: number, portion: string) => void }) {
  const [i, setI] = useState(0);
  const [qty, setQty] = useState(1);
  const [name, grams] = food.portions[i];
  const n = nutritionFor(food, grams * qty);
  const step = (d: number) => setQty((v) => Math.min(20, Math.max(0.5, v + d)));
  return (
    <div className="fade-up">
      <BackButton onClick={onBack} />
      <div className="mt-1 flex items-center gap-4">
        <FoodIcon group={food.group} size={60} />
        <h3 className="title min-w-0 flex-1 text-[24px] leading-tight font-bold">{food.name}</h3>
        <button onClick={onStar} aria-pressed={starred} aria-label={`Star ${food.name}`} className="press grid size-12 shrink-0 place-items-center rounded-full bg-fill">
          <Star size={22} fill={starred ? 'currentColor' : 'none'} className={starred ? 'text-orange' : 'text-muted'} />
        </button>
      </div>
      <Macros n={n} />
      <h4 className="mt-6 mb-2 text-[14px] font-medium text-muted">Portion</h4>
      <div className="flex flex-wrap gap-2">
        {food.portions.map(([p], k) => (
          <Chip key={p} active={k === i} onClick={() => setI(k)}>
            {p}
          </Chip>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between">
        <div>
          <h4 className="text-[16px] font-semibold">How many?</h4>
          <p className="num text-[14px] text-muted">{Math.round(grams * qty)} g</p>
        </div>
        <Stepper value={qty} onStep={(d) => step(d * 0.5)} label={name} />
      </div>
      <PrimaryButton className="mt-7" onClick={() => onAdd(grams * qty, qty === 1 ? name : `${qty} × ${name}`)}>
        Add to {label}
      </PrimaryButton>
    </div>
  );
}

export function Stepper({ value, onStep, label }: { value: number; onStep: (dir: 1 | -1) => void; label: string }) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-fill p-1">
      <button type="button" onClick={() => onStep(-1)} aria-label={`Less: ${label}`} className="press grid size-11 place-items-center rounded-full bg-card">
        <Minus size={20} strokeWidth={2.4} />
      </button>
      <span className="num w-12 text-center text-[20px] font-bold" aria-live="polite">{value}</span>
      <button type="button" onClick={() => onStep(1)} aria-label={`More: ${label}`} className="press grid size-11 place-items-center rounded-full bg-card">
        <Plus size={20} strokeWidth={2.4} />
      </button>
    </div>
  );
}

export function Macros({ n }: { n: Nutrition }) {
  const cells: [string, string, string][] = [
    ['Calories', String(Math.round(n.calories)), 'var(--color-ink)'],
    ['Protein', `${Math.round(n.protein)}g`, 'var(--color-protein)'],
    ['Carbs', n.carbs === undefined ? '–' : `${Math.round(n.carbs)}g`, 'var(--color-carbs)'],
    ['Fat', n.fat === undefined ? '–' : `${Math.round(n.fat)}g`, 'var(--color-fat)'],
  ];
  return (
    <dl className="mt-5 grid grid-cols-4 gap-2">
      {cells.map(([k, v, c]) => (
        <div key={k} className="rounded-[18px] bg-soft px-3 py-3 max-[359px]:px-2">
          <span aria-hidden className="mb-2 block h-1 w-6 rounded-full" style={{ background: c }} />
          <dd className="num text-[20px] leading-none font-bold">{v}</dd>
          <dt className="mt-1.5 text-[13px] text-muted max-[359px]:text-[12px]">{k}</dt>
        </div>
      ))}
    </dl>
  );
}

function CustomFood({ name: initial, label, onBack, onAdd }: { name: string; label: string; onBack: () => void; onAdd: (e: Omit<FoodEntry, 'id' | 'meal'>) => void }) {
  const { saveFood } = useStore();
  const [name, setName] = useState(initial.trim());
  const [v, setV] = useState({ calories: '', protein: '', carbs: '', fat: '' });
  const [keep, setKeep] = useState(true);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  const num = (s: string) => Math.max(0, round1(Number(s) || 0));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !num(v.calories)) return;
    const food: Omit<Food, 'id'> = {
      name: name.trim(),
      calories: Math.min(5000, Math.round(num(v.calories))),
      protein: num(v.protein),
      ...(v.carbs ? { carbs: num(v.carbs) } : {}),
      ...(v.fat ? { fat: num(v.fat) } : {}),
    };
    if (keep) saveFood({ ...food, id: uid() });
    onAdd(food);
  };
  const field = (key: keyof typeof v, title: string, required = false) => (
    <Field label={title}>
      <input value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} type="number" inputMode="decimal" min={required ? 1 : 0} step="any" required={required} placeholder={required ? '' : '0'} className={`${inputClass} num`} />
    </Field>
  );
  return (
    <form onSubmit={submit} className="fade-up space-y-4">
      <BackButton onClick={onBack} />
      <Field label="Name">
        <input ref={first} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Grandma’s curry" required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {field('calories', 'Calories', true)}
        {field('protein', 'Protein (g)')}
        {field('carbs', 'Carbs (g), optional')}
        {field('fat', 'Fat (g), optional')}
      </div>
      <div className="flex items-center gap-3">
        <span className="flex-1 text-[15px]">Save to My foods</span>
        <Toggle label="Save to My foods" checked={keep} onChange={setKeep} />
      </div>
      <PrimaryButton type="submit">Add to {label}</PrimaryButton>
    </form>
  );
}
