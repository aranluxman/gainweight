import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { Field, PrimaryButton, inputClass } from './ui';
import { CATEGORIES } from '../lib/seed';
import { uid } from '../lib/id';
import type { Recipe, RecipeCategory } from '../lib/types';

const COLORS = ['#22C55E', '#F97316', '#3B82F6', '#A855F7', '#EC4899', '#EAB308', '#14B8A6', '#EF4444'];

interface Props {
  open: boolean;
  onClose: () => void;
  recipe: Recipe | null; // null = new
  defaultCategory: RecipeCategory;
  onSave: (r: Recipe) => void;
}

export function RecipeForm({ open, onClose, recipe, defaultCategory, onSave }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<RecipeCategory>(defaultCategory);
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [prep, setPrep] = useState('10');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [tip, setTip] = useState('');
  const [color, setColor] = useState(COLORS[0]);

  useEffect(() => {
    if (!open) return;
    setName(recipe?.name ?? '');
    setCategory(recipe?.category ?? defaultCategory);
    setCalories(recipe ? String(recipe.calories) : '');
    setProtein(recipe ? String(recipe.protein) : '');
    setPrep(recipe ? String(recipe.prepMinutes) : '10');
    setIngredients(recipe?.ingredients.join('\n') ?? '');
    setSteps(recipe?.steps.join('\n') ?? '');
    setTip(recipe?.tip ?? '');
    setColor(recipe?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)]);
  }, [open, recipe, defaultCategory]);

  const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: recipe?.id ?? uid(),
      name: name.trim(),
      category,
      calories: Math.max(0, Math.round(Number(calories) || 0)),
      protein: Math.max(0, Math.round((Number(protein) || 0) * 10) / 10),
      prepMinutes: Math.max(0, Math.round(Number(prep) || 0)),
      ingredients: lines(ingredients),
      steps: lines(steps),
      tip: tip.trim() || undefined,
      color,
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={recipe ? 'Edit recipe' : 'New recipe'}
      footer={
        <PrimaryButton type="submit" onClick={() => document.getElementById('recipe-form-submit')?.click()}>
          Save recipe
        </PrimaryButton>
      }
    >
      <form onSubmit={submit} className="space-y-4 pt-1">
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. Nutella banana wrap" required />
        </Field>
        <Field label="Category" group>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`press rounded-full px-3.5 py-2 text-[14px] font-semibold ${
                  category === c.id ? 'bg-accent text-accent-ink' : 'bg-white/[0.06]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Calories">
            <input value={calories} onChange={(e) => setCalories(e.target.value)} type="number" inputMode="numeric" min="0" className={`${inputClass} num`} placeholder="0" />
          </Field>
          <Field label="Protein g">
            <input value={protein} onChange={(e) => setProtein(e.target.value)} type="number" inputMode="decimal" min="0" step="0.1" className={`${inputClass} num`} placeholder="0" />
          </Field>
          <Field label="Minutes">
            <input value={prep} onChange={(e) => setPrep(e.target.value)} type="number" inputMode="numeric" min="0" className={`${inputClass} num`} />
          </Field>
        </div>
        <Field label="Ingredients" hint="One per line">
          <textarea value={ingredients} onChange={(e) => setIngredients(e.target.value)} rows={4} className={inputClass} placeholder={'2 eggs\n1 tortilla'} />
        </Field>
        <Field label="Steps" hint="One per line">
          <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={4} className={inputClass} placeholder={'Scramble eggs\nWrap it up'} />
        </Field>
        <Field label="Tip (optional)">
          <input value={tip} onChange={(e) => setTip(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Colour" group>
          <div className="flex gap-2.5">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                className={`press size-9 rounded-full ${color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#161d26]' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </Field>
        <button id="recipe-form-submit" type="submit" className="hidden" />
      </form>
    </Sheet>
  );
}
