import { useState } from 'react';
import { Check, Globe, Plus, X } from 'lucide-react';
import { BACKGROUNDS, cleanBackground, MAX_BACKGROUNDS } from '../lib/background';
import { useStore } from '../state/store';
import { Sheet } from './Sheet';
import { IconTile, inputClass, PrimaryButton, SecondaryButton } from './ui';

/** Tap up to three, or type your own. */
export function BackgroundPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [typed, setTyped] = useState('');
  const full = value.length >= MAX_BACKGROUNDS;
  const has = (name: string) => value.some((v) => v.toLowerCase() === name.toLowerCase());
  const flip = (name: string) => (has(name) ? onChange(value.filter((v) => v.toLowerCase() !== name.toLowerCase())) : !full && onChange([...value, name]));
  const own = value.filter((v) => !BACKGROUNDS.some(([name]) => name.toLowerCase() === v.toLowerCase()));
  const add = () => {
    const name = cleanBackground(typed);
    if (!name || full) return;
    // Typed something that's on the list: tick that one, so its food comes up too.
    const known = BACKGROUNDS.find(([b]) => b.toLowerCase() === name.toLowerCase())?.[0] ?? name;
    if (!has(known)) onChange([...value, known]);
    setTyped('');
  };
  const pill = (name: string, on: boolean) => (
    <button key={name} type="button" aria-pressed={on} disabled={full && !on} onClick={() => flip(name)} className={`press flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium disabled:opacity-40 ${on ? 'border-transparent bg-solid text-on-solid' : 'border-line bg-card'}`}>
      {on && <Check size={15} strokeWidth={3} />} {name}
    </button>
  );
  return (
    <div>
      <div role="group" aria-label="Your background" className="flex flex-wrap gap-2">
        {BACKGROUNDS.map(([name]) => pill(name, has(name)))}
        {own.map((name) => (
          <button key={name} type="button" onClick={() => flip(name)} aria-label={`Remove ${name}`} className="press flex min-h-11 items-center gap-1.5 rounded-full bg-solid px-4 text-[15px] font-medium text-on-solid">{name} <X size={15} strokeWidth={3} /></button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            // Enter adds this one. It shouldn't send the form around it.
            if (e.key !== 'Enter') return;
            e.preventDefault();
            add();
          }}
          maxLength={30}
          disabled={full}
          aria-label="Type your own"
          placeholder="Not there? Type it"
          className={`${inputClass} min-w-0 flex-1 disabled:opacity-40`}
        />
        <button type="button" onClick={add} disabled={full || !cleanBackground(typed)} aria-label="Add it" className="press grid size-[50px] shrink-0 place-items-center rounded-2xl bg-solid text-on-solid disabled:opacity-30"><Plus size={20} /></button>
      </div>
      <p className="mt-3 text-[14px] text-muted" aria-live="polite">{full ? `That’s ${MAX_BACKGROUNDS}. Tap one to take it off.` : `Pick up to ${MAX_BACKGROUNDS}.`}</p>
    </div>
  );
}

export const WHY_BACKGROUND = 'So the AI knows your food. Thin white noodles can be vermicelli or idiyappam, depending on whose kitchen it is.';

export function BackgroundSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings } = useStore();
  const asked = data.settings.background;
  const [picked, setPicked] = useState<string[] | null>(null);
  const value = picked ?? asked ?? [];
  const done = (background: string[]) => {
    updateSettings({ background });
    setPicked(null);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={() => { setPicked(null); onClose(); }}
      title="What’s your background?"
      footer={
        <>
          <PrimaryButton onClick={() => done(value)}>Save</PrimaryButton>
          {asked === undefined && <SecondaryButton className="mt-2.5 w-full" onClick={() => done([])}>I’d rather not say</SecondaryButton>}
        </>
      }
    >
      <p className="mb-5 text-[15px] leading-relaxed text-muted">{WHY_BACKGROUND}</p>
      <BackgroundPicker value={value} onChange={setPicked} />
    </Sheet>
  );
}

/** At the top of Home until it's answered, for people who signed up before we asked. */
export function AskBackground() {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      {data.settings.background === undefined && (
        <button onClick={() => setOpen(true)} className="card press mb-4 flex w-full items-center gap-3.5 p-4 text-left">
          <IconTile color="#3b82f6" size={44}><Globe size={21} /></IconTile>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold">What’s your background?</span>
            <span className="block text-[14px] leading-snug text-muted">Helps the AI recognize the food you eat at home</span>
          </span>
          <span className="shrink-0 rounded-full bg-solid px-4 py-2 text-[14px] font-semibold text-on-solid">Add</span>
        </button>
      )}
      <BackgroundSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
