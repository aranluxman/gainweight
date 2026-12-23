import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { Chip, Field, PrimaryButton, inputClass } from './ui';
import { CATEGORIES } from '../lib/seed';
import { uid } from '../lib/id';
import type { Recipe, RecipeCategory } from '../lib/types';

const COLOR_NAMES = ['Green', 'Orange', 'Blue', 'Purple', 'Pink', 'Yellow', 'Teal', 'Red'];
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
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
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
    setCarbs(recipe?.carbs === undefined ? '' : String(recipe.carbs));
    setFat(recipe?.fat === undefined ? '' : String(recipe.fat));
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
    const grams = (v: string) => Math.max(0, Math.round((Number(v) || 0) * 10) / 10);
    const sameFood = recipe && ingredients === recipe.ingredients.join('\n') && name.trim() === recipe.name;
    onSave({
      id: recipe?.id ?? uid(),
      name: name.trim(),
      category,
      calories: Math.max(0, Math.round(Number(calories) || 0)),
      protein: grams(protein),
      carbs: carbs === '' ? undefined : grams(carbs),
      fat: fat === '' ? undefined : grams(fat),
      // New ingredients: work out meat/egg again. Same ones: keep what we know.
      diet: sameFood ? recipe.diet : undefined,
      eggs: sameFood ? recipe.eggs : undefined,
      // Vitamins only still fit if neither the food nor the amount changed.
      micros: sameFood && Number(calories) === recipe.calories ? recipe.micros : undefined,
      tags: recipe?.tags,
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
              <Chip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
                {c.label}
              </Chip>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calories">
            <input value={calories} onChange={(e) => setCalories(e.target.value)} type="number" inputMode="numeric" min="0" className={`${inputClass} num`} placeholder="0" />
          </Field>
          <Field label="Protein g">
            <input value={protein} onChange={(e) => setProtein(e.target.value)} type="number" inputMode="decimal" min="0" step="0.1" className={`${inputClass} num`} placeholder="0" />
          </Field>
          <Field label="Carbs g (optional)">
            <input value={carbs} onChange={(e) => setCarbs(e.target.value)} type="number" inputMode="decimal" min="0" step="0.1" className={`${inputClass} num`} />
          </Field>
          <Field label="Fat g (optional)">
            <input value={fat} onChange={(e) => setFat(e.target.value)} type="number" inputMode="decimal" min="0" step="0.1" className={`${inputClass} num`} />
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
          <div className="flex flex-wrap gap-2.5">
            {COLORS.map((c, i) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                aria-label={COLOR_NAMES[i]}
                aria-pressed={color === c}
                className={`press size-11 rounded-full ${color === c ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : ''}`}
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
