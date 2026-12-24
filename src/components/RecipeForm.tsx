import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronRight, LoaderCircle, PencilLine, Video } from 'lucide-react';
import { Sheet } from './Sheet';
import { Chip, Field, IconTile, PrimaryButton, SecondaryButton, inputClass } from './ui';
import { usePicker } from './Photo';
import { aiError, askRecipe, codeOf, shrinkPhoto, youtubeId, type RecipeDraft } from '../lib/ai';
import { useStore } from '../state/store';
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

type Stage = 'pick' | 'video' | 'working' | 'form';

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

  const { addPhoto } = useStore();
  const [stage, setStage] = useState<Stage>('form');
  const [link, setLink] = useState('');
  const [pasted, setPasted] = useState('');
  const [error, setError] = useState('');
  /** What the AI wrote, so its vitamins stay as long as the food does. */
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [photo, setPhoto] = useState<string>(); // a new one, not uploaded yet
  const [video, setVideo] = useState<string>();
  const call = useRef<AbortController | null>(null);

  const picker = usePicker(async (file) => {
    setError('');
    try {
      const image = await shrinkPhoto(file, 1400);
      setPhoto(image);
      if (stage !== 'form') await write({ image }, 'pick');
    } catch (err) {
      setError(codeOf(err));
    }
  });

  /** Lets the AI fill in the form. You check it before it's saved. */
  const write = async (input: { image?: string; video?: string; text?: string }, back: Stage) => {
    call.current?.abort();
    const me = (call.current = new AbortController());
    setError('');
    setStage('working');
    try {
      const r = await askRecipe(input, me.signal);
      if (me.signal.aborted) return;
      setDraft(r);
      fill(r);
      setStage('form');
    } catch (err) {
      if (me.signal.aborted) return;
      setError(codeOf(err));
      setStage(back);
    }
  };
  const byLink = () => {
    const id = youtubeId(link);
    if (!id) return setError('link');
    setVideo(id);
    void write({ video: id, text: pasted.trim() || undefined }, 'video');
  };
  const fill = (r: RecipeDraft) => {
    setName(r.name);
    setCategory(r.category);
    setCalories(String(r.calories));
    setProtein(String(r.protein));
    setCarbs(r.carbs === undefined ? '' : String(r.carbs));
    setFat(r.fat === undefined ? '' : String(r.fat));
    setPrep(String(r.prepMinutes));
    setIngredients(r.ingredients.join('\n'));
    setSteps(r.steps.join('\n'));
  };

  useEffect(() => {
    if (!open) return call.current?.abort();
    setStage(recipe ? 'form' : 'pick');
    setLink('');
    setPasted('');
    setError('');
    setDraft(null);
    setPhoto(undefined);
    setVideo(recipe?.video);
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
    // Where the numbers came from: the recipe being edited, or the AI's draft.
    const from = recipe ?? draft;
    const sameFood = from && ingredients === from.ingredients.join('\n') && (!recipe || name.trim() === recipe.name);
    onSave({
      id: recipe?.id ?? uid(),
      name: name.trim(),
      category,
      calories: Math.max(0, Math.round(Number(calories) || 0)),
      protein: grams(protein),
      carbs: carbs === '' ? undefined : grams(carbs),
      fat: fat === '' ? undefined : grams(fat),
      // New ingredients: work out meat/egg again. Same ones: keep what we know.
      diet: sameFood ? recipe?.diet : undefined,
      eggs: sameFood ? from.eggs : undefined,
      // Vitamins only still fit if neither the food nor the amount changed.
      micros: sameFood && Number(calories) === from.calories ? from.micros : undefined,
      tags: recipe?.tags,
      prepMinutes: Math.max(0, Math.round(Number(prep) || 0)),
      ingredients: lines(ingredients),
      steps: lines(steps),
      tip: tip.trim() || undefined,
      color,
      photo: photo ? addPhoto('recipes', photo) : recipe?.photo,
      video,
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={recipe ? 'Edit recipe' : 'New recipe'}
      footer={
        stage === 'form' ? (
          <PrimaryButton type="submit" onClick={() => document.getElementById('recipe-form-submit')?.click()}>
            Save recipe
          </PrimaryButton>
        ) : undefined
      }
    >
      {picker.field}
      {error && (
        <div role="alert" className="mb-4 rounded-[20px] bg-danger-soft p-4 text-danger">
          <p className="text-[16px] font-semibold">{error === 'link' ? 'That’s not a YouTube link' : aiError(error)[0]}</p>
          <p className="mt-0.5 text-[15px] leading-snug">{error === 'link' ? 'Open the video, tap Share, then Copy link.' : aiError(error)[1]}</p>
        </div>
      )}
      {stage === 'pick' && (
        <div className="space-y-3 pb-3">
          <Way icon={Camera} color="#f97316" title="Photo of a recipe" sub="A cookbook page, a screenshot or a dish. AI writes it down." onClick={picker.open} />
          <Way icon={Video} color="#e0676a" title="YouTube video" sub="Paste the link and watch it here. AI drafts the recipe." onClick={() => { setError(''); setStage('video'); }} />
          <Way icon={PencilLine} color="#22c55e" title="Write it myself" sub="Type it in" onClick={() => { setError(''); setStage('form'); }} />
        </div>
      )}
      {stage === 'video' && (
        <form onSubmit={(e) => { e.preventDefault(); byLink(); }} className="space-y-4 pb-3">
          <Field label="YouTube link">
            <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="https://youtu.be/…" className={inputClass} autoFocus required />
          </Field>
          <Field label="Recipe text (optional)" hint="Copy it from the video’s description. The AI can’t watch the video, so this makes the recipe much more accurate.">
            <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={5} maxLength={5000} className={inputClass} />
          </Field>
          <PrimaryButton type="submit">Draft the recipe</PrimaryButton>
          <SecondaryButton className="w-full" onClick={() => { const id = youtubeId(link); if (!id) return setError('link'); setError(''); setVideo(id); setStage('form'); }}>Save the video without AI</SecondaryButton>
        </form>
      )}
      {stage === 'working' && (
        <div className="py-14 text-center" role="status">
          <LoaderCircle size={34} className="mx-auto animate-spin text-orange" />
          <p className="mt-4 text-[17px] font-semibold">Writing the recipe</p>
          <p className="mt-1 text-[15px] text-muted">Usually 10 seconds or so.</p>
        </div>
      )}
      <form onSubmit={submit} className={`space-y-4 pt-1 ${stage === 'form' ? '' : 'hidden'}`}>
        {draft && (
          <p className="rounded-[20px] bg-accent-soft p-4 text-[15px] leading-relaxed">
            {video && !pasted.trim() ? 'AI wrote this from the video’s title. It hasn’t watched the video, so check it against what you see.' : 'AI wrote this. Check the amounts before you save.'} The numbers are for one serving.
          </p>
        )}
        {(photo || recipe?.photo) ? (
          photo && <img src={photo} alt="Recipe" className="max-h-56 w-full rounded-[24px] object-cover" />
        ) : null}
        <SecondaryButton className="w-full" onClick={picker.open}><Camera size={18} /> {photo || recipe?.photo ? 'Change photo' : 'Add a photo'}</SecondaryButton>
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

function Way({ icon: Icon, color, title, sub, onClick }: { icon: typeof Camera; color: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-[88px] w-full items-center gap-4 rounded-[24px] border border-line bg-soft p-4 text-left active:bg-fill">
      <IconTile color={color} size={56}><Icon size={26} /></IconTile>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-muted">{sub}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-faint" />
    </button>
  );
}
