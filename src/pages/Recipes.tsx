import { useMemo, useState } from 'react';
import { Clock, Pencil, Plus, Shuffle, Trash2, Zap } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CATEGORIES, MEALS, categoriesForHour, mealForCategory } from '../lib/seed';
import type { DateKey, Recipe, RecipeCategory } from '../lib/types';
import { Card, IconTile, PageHeader, PrimaryButton, SecondaryButton } from '../components/ui';
import { RecipeIcon } from '../components/RecipeIcon';
import { Sheet } from '../components/Sheet';
import { RecipeForm } from '../components/RecipeForm';

export function Recipes({ today }: { today: DateKey }) {
  const { data, addFood, removeFood, saveRecipe, deleteRecipe } = useStore();
  const toast = useToast();
  const [cat, setCat] = useState<RecipeCategory>(() => categoriesForHour(new Date().getHours())[0]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [hungry, setHungry] = useState(false);
  const [editing, setEditing] = useState<Recipe | null | 'new'>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const list = useMemo(() => data.recipes.filter((r) => r.category === cat), [data.recipes, cat]);
  const open = data.recipes.find((r) => r.id === openId) ?? null;
  const tipRecipe = list.find((r) => r.tip && r.category === 'smoothies') ?? null;

  const log = (r: Recipe) => {
    const meal = mealForCategory(r.category, new Date().getHours());
    const entry = addFood(today, { meal, name: r.name, calories: r.calories, protein: r.protein });
    const label = MEALS.find((m) => m.id === meal)!.short;
    toast({ message: `Logged to ${label}: ${r.calories} cal`, action: { label: 'Undo', onClick: () => removeFood(today, entry.id) } });
  };

  const pickHungry = (excludeId?: string | null) => {
    const cats = categoriesForHour(new Date().getHours());
    let pool = data.recipes.filter((r) => cats.includes(r.category) && r.calories >= 350);
    if (!pool.length) pool = data.recipes.filter((r) => r.calories >= 350);
    if (!pool.length) pool = data.recipes;
    if (pool.length > 1 && excludeId) pool = pool.filter((r) => r.id !== excludeId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      setHungry(true);
      setOpenId(pick.id);
    }
  };

  const closeDetail = () => {
    setOpenId(null);
    setHungry(false);
    setConfirmDelete(false);
  };

  return (
    <div className="pb-6">
      <PageHeader
        title="Recipes"
        right={
          <button
            onClick={() => setEditing('new')}
            className="press mb-1 flex h-10 items-center gap-1.5 rounded-full bg-card pr-4 pl-3 text-[15px] font-bold text-ink"
          >
            <Plus size={18} strokeWidth={3} /> New
          </button>
        }
      />

      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="tablist">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={cat === c.id}
            onClick={() => setCat(c.id)}
            className={`press shrink-0 rounded-full px-4 py-2.5 text-[15px] font-semibold ${
              cat === c.id ? 'bg-accent text-accent-ink' : 'bg-card text-ink'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <PrimaryButton tone="orange" className="mt-4" onClick={() => pickHungry()}>
        <Zap size={20} fill="currentColor" strokeWidth={0} /> I'm hungry: pick for me
      </PrimaryButton>

      <div className="mt-4 space-y-3">
        {list.map((r) => (
          <Card key={r.id} className="flex items-center gap-3.5 p-3.5">
            <button onClick={() => setOpenId(r.id)} className="press flex min-w-0 flex-1 items-center gap-3.5 text-left">
              <IconTile color={r.color} size={56}>
                <RecipeIcon category={r.category} size={26} />
              </IconTile>
              <span className="min-w-0">
                <span className="block text-[17px] leading-snug font-bold">{r.name}</span>
                <span className="num mt-0.5 block text-[14px] text-muted">
                  {r.calories} cal · {r.protein} g protein
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[13px] text-faint">
                  <Clock size={13} /> {r.prepMinutes} min · {r.ingredients.length} ingredients
                </span>
              </span>
            </button>
            <button
              onClick={() => log(r)}
              className="press h-11 shrink-0 rounded-xl px-3.5 text-[15px] font-bold text-accent active:bg-accent/10"
            >
              Log
            </button>
          </Card>
        ))}
        {!list.length && (
          <Card className="p-6 text-center text-muted">
            No {cat} recipes yet.{' '}
            <button className="font-semibold text-accent" onClick={() => setEditing('new')}>
              Add one
            </button>
          </Card>
        )}
      </div>

      {tipRecipe?.tip && (
        <div className="mt-4 rounded-2xl bg-orange-soft p-4 text-[15px] leading-relaxed text-orange/90">
          <span className="font-bold text-orange">Tip:</span> {tipRecipe.tip}
        </div>
      )}

      <Sheet open={open !== null} onClose={closeDetail} title={hungry ? 'Eat this' : 'Recipe'}>
        {open && (
          <div className="fade-up" key={open.id}>
            <div className="flex items-center gap-4">
              <IconTile color={open.color} size={72}>
                <RecipeIcon category={open.category} size={34} />
              </IconTile>
              <div className="min-w-0">
                <h3 className="title text-[24px] font-extrabold">{open.name}</h3>
                <p className="mt-1 flex items-center gap-1 text-[14px] text-muted">
                  <Clock size={14} /> {open.prepMinutes} min · {CATEGORIES.find((c) => c.id === open.category)?.label}
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.05] p-3.5">
                <p className="text-[13px] text-muted">Calories</p>
                <p className="num text-[26px] font-extrabold">{open.calories}</p>
              </div>
              <div className="rounded-2xl bg-white/[0.05] p-3.5">
                <p className="text-[13px] text-muted">Protein</p>
                <p className="num text-[26px] font-extrabold">{open.protein} g</p>
              </div>
            </div>

            {open.ingredients.length > 0 && (
              <>
                <h4 className="mt-5 mb-2 text-[13px] font-semibold tracking-[0.06em] text-muted uppercase">Ingredients</h4>
                <ul className="space-y-2">
                  {open.ingredients.map((i, n) => (
                    <li key={n} className="flex gap-3 text-[16px]">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full" style={{ background: open.color }} />
                      {i}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {open.steps.length > 0 && (
              <>
                <h4 className="mt-5 mb-2 text-[13px] font-semibold tracking-[0.06em] text-muted uppercase">Steps</h4>
                <ol className="space-y-3">
                  {open.steps.map((s, n) => (
                    <li key={n} className="flex gap-3 text-[16px] leading-relaxed">
                      <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[13px] font-bold">{n + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {open.tip && (
              <div className="mt-5 rounded-2xl bg-orange-soft p-4 text-[15px] leading-relaxed text-orange/90">
                <span className="font-bold text-orange">Tip:</span> {open.tip}
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              <PrimaryButton
                onClick={() => {
                  log(open);
                  closeDetail();
                }}
              >
                Log this
              </PrimaryButton>
              {hungry && (
                <SecondaryButton className="w-full" onClick={() => pickHungry(open.id)}>
                  <Shuffle size={18} /> Pick another
                </SecondaryButton>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <SecondaryButton
                  onClick={() => {
                    setEditing(open);
                  }}
                >
                  <Pencil size={17} /> Edit
                </SecondaryButton>
                {confirmDelete ? (
                  <SecondaryButton
                    danger
                    onClick={() => {
                      deleteRecipe(open.id);
                      closeDetail();
                      toast({ message: 'Recipe deleted' });
                    }}
                  >
                    Tap to confirm
                  </SecondaryButton>
                ) : (
                  <SecondaryButton danger onClick={() => setConfirmDelete(true)}>
                    <Trash2 size={17} /> Delete
                  </SecondaryButton>
                )}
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
          toast({ message: 'Recipe saved' });
        }}
      />
    </div>
  );
}
