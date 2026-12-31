import { useMemo, useState } from 'react';
import { Clock, ExternalLink, Leaf, Lightbulb, Pencil, Play, Plus, Shuffle, Trash2, Zap } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CATEGORIES, MEALS, categoriesForHour, mealForCategory } from '../lib/seed';
import { dietOf, dietWord, maxDiet } from '../lib/diet';
import { publicUrl, siteName } from '../lib/links';
import type { DateKey, Recipe, RecipeCategory } from '../lib/types';
import { Sheet } from '../components/Sheet';
import { RecipeForm } from '../components/RecipeForm';
import { Photo } from '../components/Photo';
import { RecipeTile } from '../components/FoodIcon';
import { Macros } from '../components/AddFoodSheet';
import { Card, Chip, PrimaryButton, SecondaryButton, VegTag } from '../components/ui';

type Filter = 'quick' | 'no-cook' | 'pantry' | 'veg';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'quick', label: 'Under 10 min' },
  { id: 'no-cook', label: 'No cooking' },
  { id: 'pantry', label: 'From the pantry' },
  { id: 'veg', label: 'Veggie' },
];

/** Only a link so far: nothing is known about the food, so there's nothing to log yet. */
const bare = (r: Recipe) => !!r.link && !r.calories && !r.ingredients.length;

export function Recipes({ today }: { today: DateKey }) {
  const { data, addFood, saveRecipe, deleteRecipe } = useStore();
  const toast = useToast();
  const [cat, setCat] = useState<RecipeCategory>(() => categoriesForHour(new Date().getHours())[0]);
  const [filter, setFilter] = useState<Filter | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [hungry, setHungry] = useState(false);
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const dayMax = maxDiet(data.settings, today);
  const max = showAll ? 2 : dayMax;
  const list = useMemo(
    () =>
      data.recipes.filter((r) => {
        if (r.category !== cat || dietOf(r) > max) return false;
        if (filter === 'quick') return r.prepMinutes < 10;
        if (filter === 'veg') return !bare(r) && dietOf(r) <= 0;
        return !filter || !!r.tags?.includes(filter);
      }),
    [data.recipes, cat, filter, max],
  );
  const hidden = data.recipes.filter((r) => r.category === cat && dietOf(r) > dayMax).length;
  const open = data.recipes.find((r) => r.id === openId) ?? null;

  const log = (r: Recipe) => {
    const meal = mealForCategory(r.category, new Date().getHours());
    const undo = addFood(today, { meal, name: r.name, calories: r.calories, protein: r.protein, carbs: r.carbs, fat: r.fat, micros: r.micros, eggs: r.eggs, portion: 'Recipe' });
    toast({ message: `${r.calories} cal to ${MEALS.find((m) => m.id === meal)!.short}`, action: { label: 'Undo', onClick: undo } });
  };

  const pickHungry = (excludeId?: string | null) => {
    const cats = categoriesForHour(new Date().getHours());
    const allowed = data.recipes.filter((r) => !bare(r) && dietOf(r) <= dayMax);
    let pool = allowed.filter((r) => cats.includes(r.category) && r.calories >= 350);
    if (!pool.length) pool = allowed;
    if (pool.length > 1 && excludeId) pool = pool.filter((r) => r.id !== excludeId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      setHungry(true);
      setConfirmDelete(false);
      setOpenId(pick.id);
    }
  };

  const closeDetail = () => {
    setOpenId(null);
    setConfirmDelete(false);
  };

  return (
    <div>
      <PrimaryButton tone="orange" onClick={() => pickHungry()}>
        <Zap size={20} fill="currentColor" strokeWidth={0} /> I’m hungry, pick for me
      </PrimaryButton>

      <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5" role="tablist" aria-label="Meal type">
        {CATEGORIES.map((c) => (
          <Chip key={c.id} role="tab" active={cat === c.id} onClick={() => setCat(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      <div className="no-scrollbar -mx-5 mt-1.5 flex gap-1 overflow-x-auto px-4" role="group" aria-label="Filter">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(filter === f.id ? null : f.id)}
            className={`press h-11 shrink-0 px-2 text-[14px] whitespace-nowrap ${filter === f.id ? 'font-semibold text-ink underline decoration-2 underline-offset-8' : 'font-medium text-muted'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {dayMax < 2 && hidden > 0 && (
        <div className="mt-2 flex items-center gap-3 rounded-[20px] bg-accent-soft px-4 py-2">
          <Leaf size={18} className="shrink-0 text-accent-text" />
          <p className="flex-1 text-[14px]"><b className="font-semibold">{dietWord(data.settings)} day.</b> {showAll ? 'Showing everything.' : `${hidden} recipe${hidden === 1 ? '' : 's'} hidden.`}</p>
          <button onClick={() => setShowAll(!showAll)} className="press h-11 px-1 text-[14px] font-semibold text-accent-text">{showAll ? 'Hide them' : 'Show all'}</button>
        </div>
      )}

      <Card className="mt-3 divide-y divide-line overflow-hidden md:grid md:grid-cols-2 md:divide-y-0">
        {list.map((r) => (
          <div key={r.id} className="flex items-center gap-2 pr-3">
            <button onClick={() => { setHungry(false); setOpenId(r.id); }} className="flex min-h-[88px] min-w-0 flex-1 items-center gap-3.5 py-3 pl-4 text-left active:bg-fill">
              {r.photo || r.video ? <Cover r={r} /> : <RecipeTile category={r.category} color={r.color} />}
              <span className="min-w-0">
                <span className="block text-[16px] leading-snug font-semibold">{r.name}</span>
                <span className="num mt-1 block text-[14px] text-muted">{bare(r) ? `Saved from ${siteName(r.link!)}` : `${r.calories} cal · ${r.protein} g protein`}</span>
                <span className="mt-0.5 flex items-center gap-1 text-[14px] text-faint">
                  <Clock size={13} /> {r.prepMinutes} min{!bare(r) && dietOf(r) <= 0 && <Leaf size={13} className="ml-1.5 text-accent-text" aria-label="Veggie" />}
                </span>
              </span>
            </button>
            {bare(r) && publicUrl(r.link!) ? (
              <a href={publicUrl(r.link!)!.href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${r.name}`} className="press flex h-11 shrink-0 items-center rounded-full bg-fill px-4 text-[15px] font-semibold active:bg-fill-2">Open</a>
            ) : (
              <button onClick={() => log(r)} aria-label={`Log ${r.name}`} className="press h-11 shrink-0 rounded-full bg-fill px-4 text-[15px] font-semibold active:bg-fill-2">
                Log
              </button>
            )}
          </div>
        ))}
        {!list.length && <p className="md:col-span-2 px-6 py-10 text-center text-[15px] text-muted">Nothing matches that. Try another filter, or add your own below.</p>}
      </Card>
      <SecondaryButton className="mt-3 w-full" onClick={() => setEditing('new')}>
        <Plus size={18} /> Add a recipe, link, photo or video
      </SecondaryButton>

      <Sheet open={open !== null} onClose={closeDetail} title={hungry ? 'Eat this' : 'Recipe'}>
        {open && (
          <div className="fade-up" key={open.id}>
            <div className="flex items-center gap-4">
              <RecipeTile category={open.category} color={open.color} size={72} />
              <div className="min-w-0">
                <h3 className="title text-[24px] leading-tight font-bold">{open.name}</h3>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] text-muted">
                  <span className="flex items-center gap-1"><Clock size={14} /> {open.prepMinutes} min</span>
                  {!bare(open) && dietOf(open) <= 0 && <VegTag label={dietOf(open) < 0 ? 'Vegan' : 'Veggie'} />}
                </p>
              </div>
            </div>
            {open.video && (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${open.video}?playsinline=1&rel=0`}
                title={`Video: ${open.name}`}
                allow="encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                loading="lazy"
                className="mt-5 aspect-video w-full rounded-[24px] bg-track"
              />
            )}
            {open.link && publicUrl(open.link) && (
              <a href={publicUrl(open.link)!.href} target="_blank" rel="noopener noreferrer" className="press mt-5 flex min-h-14 items-center gap-3 rounded-[20px] border border-line bg-soft px-4 py-2.5">
                <ExternalLink size={20} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold">Open the website</span>
                  <span className="block truncate text-[14px] text-muted">{siteName(open.link)}</span>
                </span>
              </a>
            )}
            {open.photo && <Photo path={open.photo} alt={open.name} className="mt-5 max-h-80 w-full rounded-[24px]" />}
            {!bare(open) && <Macros n={open} />}
            {open.ingredients.length > 0 && (
              <>
                <h4 className="mt-6 mb-2 text-[17px] font-semibold">What you need</h4>
                <ul className="divide-y divide-line rounded-[20px] bg-soft px-4">
                  {open.ingredients.map((i, n) => (
                    <li key={n} className="py-3 text-[16px]">{i}</li>
                  ))}
                </ul>
              </>
            )}
            {open.steps.length > 0 && (
              <>
                <h4 className="mt-6 mb-3 text-[17px] font-semibold">Steps</h4>
                <ol className="space-y-3.5">
                  {open.steps.map((s, n) => (
                    <li key={n} className="flex gap-3 text-[16px] leading-relaxed">
                      <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-fill text-[14px] font-semibold">{n + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {open.tip && (
              <p className="mt-6 flex gap-3 rounded-[20px] bg-orange-soft p-4 text-[15px] leading-relaxed text-orange-text">
                <Lightbulb size={19} className="mt-0.5 shrink-0" /> {open.tip}
              </p>
            )}
            <div className="mt-6 space-y-2.5">
              {bare(open) ? <PrimaryButton onClick={() => setEditing(open)}>Add calories so you can log it</PrimaryButton> : <PrimaryButton onClick={() => { log(open); closeDetail(); }}>Log this</PrimaryButton>}
              {hungry && (
                <SecondaryButton className="w-full" onClick={() => pickHungry(open.id)}>
                  <Shuffle size={18} /> Pick another
                </SecondaryButton>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <SecondaryButton onClick={() => setEditing(open)}><Pencil size={17} /> Edit</SecondaryButton>
                <SecondaryButton
                  danger
                  onClick={() => {
                    if (!confirmDelete) return setConfirmDelete(true);
                    deleteRecipe(open.id);
                    closeDetail();
                    toast({ message: 'Recipe deleted', action: { label: 'Undo', onClick: () => saveRecipe(open) } });
                  }}
                >
                  {confirmDelete ? 'Tap to confirm' : <><Trash2 size={17} /> Delete</>}
                </SecondaryButton>
              </div>
            </div>
          </div>
        )}
      </Sheet>

      <RecipeForm
        open={editing !== null}
        onClose={() => setEditing(null)}
        recipe={editing === 'new' ? null : editing}
        defaultCategory={cat}
        onSave={(r) => {
          saveRecipe(r);
          setEditing(null);
          setCat(r.category);
          setFilter(null);
          toast({ message: 'Recipe saved' });
        }}
      />
    </div>
  );
}

/** The recipe's own picture: its photo, or the video's still. */
function Cover({ r }: { r: Recipe }) {
  const tile = <RecipeTile category={r.category} color={r.color} />;
  return (
    <span className="relative block size-14 shrink-0 overflow-hidden rounded-[18px] bg-track">
      {r.photo ? <Photo path={r.photo} alt="" className="size-full" fallback={tile} /> : <img src={`https://i.ytimg.com/vi/${r.video}/mqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover" />}
      {r.video && <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/25 text-white"><Play size={20} fill="currentColor" strokeWidth={0} /></span>}
    </span>
  );
}
