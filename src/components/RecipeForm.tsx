import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronRight, Link, LoaderCircle, PencilLine, Video } from 'lucide-react';
import { Sheet } from './Sheet';
import { Chip, Field, IconTile, PrimaryButton, SecondaryButton, inputClass } from './ui';
import { usePicker } from './Photo';
import { aiError, askRecipe, codeOf, shrinkPhoto, youtubeId, type RecipeDraft } from '../lib/ai';
import { publicUrl, siteName } from '../lib/links';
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

/** Problems with what was typed, before the AI is asked. */
const BAD_LINK: Record<string, [string, string]> = {
  'not-link': ['That’s not a web link', 'Copy it from the address bar of the page.'],
  'not-youtube': ['That’s not a YouTube link', 'Open the video, tap Share, then Copy link.'],
};

type Stage = 'pick' | 'video' | 'site' | 'working' | 'form';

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
  /** The website it's from, once it's checked. */
  const [site, setSite] = useState<string>();
  /** What they want to call it. Beats the name the AI finds. */
  const [title, setTitle] = useState('');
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
  const write = async (input: { image?: string; video?: string; link?: string; text?: string }, back: Stage) => {
    call.current?.abort();
    const me = (call.current = new AbortController());
    setError('');
    setStage('working');
    try {
      const r = await askRecipe(input, me.signal);
      if (me.signal.aborted) return;
      const named = { ...r, name: title.trim() || r.name };
      setDraft(named);
      fill(named);
      setStage('form');
    } catch (err) {
      if (me.signal.aborted) return;
      setError(codeOf(err));
      setStage(back);
    }
  };
  /** A website, or a YouTube link that landed in the wrong box. */
  const bySite = (ai: boolean) => {
    const id = youtubeId(link);
    const url = publicUrl(link.trim())?.href;
    if (!url && !id) return setError('not-link');
    setVideo(id ?? undefined);
    setSite(id ? undefined : url);
    if (ai) return void write(id ? { video: id, text: pasted.trim() || undefined } : { link: url, text: pasted.trim() || undefined }, 'site');
    setError('');
    setName(title.trim() || (id ? '' : siteName(url!)));
    setStage('form');
  };
  const byLink = () => {
    const id = youtubeId(link);
    if (!id) return setError('not-youtube');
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
    setTitle('');
    setSite(recipe?.link);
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
      link: site,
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
          <p className="text-[16px] font-semibold">{(BAD_LINK[error] ?? aiError(error))[0]}</p>
          <p className="mt-0.5 text-[15px] leading-snug">{(BAD_LINK[error] ?? aiError(error))[1]}</p>
        </div>
      )}
      {stage === 'pick' && (
        <div className="space-y-3 pb-3">
          <Way icon={Link} color="#3b82f6" title="Website link" sub="Paste a link and name it. AI copies the recipe from the page." onClick={() => { setError(''); setStage('site'); }} />
          <Way icon={Camera} color="#f97316" title="Photo of a recipe" sub="A cookbook page, a screenshot or a dish. AI writes it down." onClick={picker.open} />
          <Way icon={Video} color="#e0676a" title="YouTube video" sub="Paste the link and watch it here. AI drafts the recipe." onClick={() => { setError(''); setStage('video'); }} />
          <Way icon={PencilLine} color="#22c55e" title="Write it myself" sub="Type it in" onClick={() => { setError(''); setStage('form'); }} />
        </div>
      )}
      {stage === 'site' && (
        <form onSubmit={(e) => { e.preventDefault(); bySite(true); }} className="space-y-4 pb-3">
          <Field label="Link">
            <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="https://…" className={inputClass} autoFocus required />
          </Field>
          <Field label="Name (optional)" hint="Call it whatever you like. You can rename it later too.">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Amma’s chicken curry" className={inputClass} />
          </Field>
          {error && error !== 'not-link' && (
            <Field label="Recipe text (optional)" hint="Copy it from the page and paste it here.">
              <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={5} maxLength={5000} className={inputClass} />
            </Field>
          )}
          <PrimaryButton type="submit">Read the recipe with AI</PrimaryButton>
          <SecondaryButton className="w-full" onClick={() => bySite(false)}>Just save the link</SecondaryButton>
        </form>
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
          <SecondaryButton className="w-full" onClick={() => { const id = youtubeId(link); if (!id) return setError('not-youtube'); setError(''); setVideo(id); setStage('form'); }}>Save the video without AI</SecondaryButton>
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
        {site && <p className="-mt-1 flex min-w-0 items-center gap-1.5 px-1 text-[14px] text-muted"><Link size={15} className="shrink-0" /> <span className="truncate">{siteName(site)}</span></p>}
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
