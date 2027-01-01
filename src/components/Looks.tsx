import { useState } from 'react';
import { Camera, CalendarClock, ChevronDown, ChevronRight, Download, Images, Lock, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { useFold } from '../state/useFold';
import { useLooks, type ShownLook } from '../state/useLooks';
import { shrinkPhoto } from '../lib/ai';
import { newLook, nextPhoto, saveCopies, timeBetween, type Look } from '../lib/looks';
import { formatFull, formatShort } from '../lib/dates';
import type { DateKey } from '../lib/types';
import { usePicker } from './Photo';
import { Sheet } from './Sheet';
import { Card, Collapse, Field, FoldTitle, IconTile, inputClass, PrimaryButton, SecondaryButton } from './ui';

/** Progress photos: how you looked then next to how you look now. No AI, no upload, and no score. */
export function useProgressPhotos(today: DateKey) {
  const { user } = useStore();
  const toast = useToast();
  const { looks, failed, save, remove } = useLooks(user.id);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);

  const picker = usePicker(async (file) => {
    try {
      setDraft(await shrinkPhoto(file, 1440));
      setAdding(true);
    } catch {
      toast({ message: 'That photo didn’t open. Try another one.' });
    }
  });
  const view = (id: string) => {
    setOpenId(id);
    setViewing(true);
  };
  const add = async (date: DateKey) => {
    try {
      await save(await newLook(user.id, date, draft));
      setAdding(false);
      toast({ message: 'Photo saved on this device' });
    } catch {
      toast({ message: 'No room for it on this device. Free up some space and try again.' });
    }
  };
  const drop = async (look: Look) => {
    setViewing(false);
    try {
      await remove(look.id);
      toast({ message: 'Photo deleted', duration: 6000, action: { label: 'Undo', onClick: () => void save(look).catch(() => toast({ message: 'That photo couldn’t be brought back' })) } });
    } catch {
      toast({ message: 'That didn’t work. Try again.' });
    }
  };
  const copy = async (list: Look[]) => {
    try {
      if ((await saveCopies(list)) === 'downloaded') toast({ message: list.length === 1 ? 'Photo downloaded' : `${list.length} photos downloaded` });
    } catch {
      toast({ message: 'That didn’t work. Try one photo at a time.' });
    }
  };

  const next = looks && nextPhoto(looks);
  const open = looks?.find((l) => l.id === openId);

  const reminder = next && next <= today && (
    <button onClick={picker.open} className="card press mb-4 flex w-full items-center gap-3.5 p-4 text-left">
      <IconTile color="#a07be0" size={44}><CalendarClock size={21} /></IconTile>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">Time for a progress photo</span>
        <span className="block text-[14px] text-muted">Your last one was {timeBetween(looks!.at(-1)!.date, today)} ago.</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-faint" />
    </button>
  );

  const section = (
    <>
      {picker.field}
      <Section looks={looks} failed={failed} next={next} onAdd={picker.open} onView={view} onAll={() => setAll(true)} />
      <Sheet open={all} onClose={() => setAll(false)} title="All photos" tall footer={<SecondaryButton className="w-full" onClick={() => void copy(looks ?? [])}><Download size={18} /> Save copies of all {looks?.length}</SecondaryButton>}>
        <div className="grid grid-cols-3 gap-2.5">
          {[...(looks ?? [])].reverse().map((l) => (
            <button key={l.id} onClick={() => view(l.id)} aria-label={`Open photo from ${formatFull(l.date)}`} className="press block text-left">
              <img src={l.url} alt="" loading="lazy" decoding="async" className="aspect-[3/4] w-full rounded-[18px] bg-track object-cover" />
              <span className="num mt-1.5 block text-[13px] text-muted">{formatFull(l.date)}</span>
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={viewing && !!open} onClose={() => setViewing(false)} title={open ? formatFull(open.date) : 'Photo'}>
        {open && (
          <>
            <img src={open.url} alt={`You on ${formatFull(open.date)}`} className="max-h-[58dvh] w-full rounded-[24px] bg-track object-contain" />
            <div className="mt-4">
              <Field label="Date">
                <input key={open.id} type="date" defaultValue={open.date} max={today} onChange={(e) => { const date = e.target.value; if (date >= '2000-01-01' && date <= today) void save({ ...open, date }).catch(() => toast({ message: 'That date wasn’t saved. Try again.' })); }} className={inputClass} />
              </Field>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <SecondaryButton className="whitespace-nowrap max-[359px]:gap-1.5 max-[359px]:px-1 max-[359px]:text-[14px]" onClick={() => void copy([open])}><Download size={18} /> Save a copy</SecondaryButton>
              <SecondaryButton danger onClick={() => void drop(open)}><Trash2 size={18} /> Delete</SecondaryButton>
            </div>
          </>
        )}
      </Sheet>
      <Sheet open={adding} onClose={() => setAdding(false)} title="New progress photo">
        {adding && <AddForm photo={draft} today={today} onSave={add} onRetake={picker.open} />}
      </Sheet>
    </>
  );
  return { reminder, section };
}

function AddForm({ photo, today, onSave, onRetake }: { photo: string; today: DateKey; onSave: (date: DateKey) => Promise<void>; onRetake: () => void }) {
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSave(date); setBusy(false); }}>
      <img src={photo} alt="The photo you picked" className="max-h-[46dvh] w-full rounded-[24px] bg-track object-contain" />
      <div className="mt-4">
        <Field label="When was it taken?">
          <input type="date" value={date} min="2000-01-01" max={today} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
        </Field>
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">Same spot, same light and same pose each time makes it easy to compare. Wear what you’d wear to practice.</p>
      <PrimaryButton type="submit" className="mt-4" disabled={busy}>{busy ? 'Saving…' : 'Save photo'}</PrimaryButton>
      <SecondaryButton className="mt-2.5 w-full" onClick={onRetake}>Use a different photo</SecondaryButton>
    </form>
  );
}

function Section({ looks, failed, next, onAdd, onView, onAll }: { looks: ShownLook[] | null; failed: boolean; next: DateKey | null; onAdd: () => void; onView: (id: string) => void; onAll: () => void }) {
  const [open, toggle] = useFold('looks', true);
  const [picked, setPicked] = useState<[string | null, string | null]>([null, null]);
  const count = looks?.length ?? 0;
  let then = looks?.find((l) => l.id === picked[0]) ?? looks?.[0];
  let now = looks?.find((l) => l.id === picked[1]) ?? looks?.at(-1);
  // The older one is always on the left, whichever way round they were picked.
  if (then && now && looks!.indexOf(then) > looks!.indexOf(now)) [then, now] = [now, then];

  return (
    <>
      <FoldTitle open={open} onToggle={toggle} controls="looks" right={count > 1 && then && now && then !== now ? <span className="num shrink-0 text-[15px] whitespace-nowrap text-muted">{then.date === now.date ? 'Same day' : <>{timeBetween(then.date, now.date)}<span className="max-[359px]:hidden"> apart</span></>}</span> : undefined}>Progress photos</FoldTitle>
      <Collapse open={open} id="looks">
        {failed ? (
          <Card className="p-5"><p className="text-[15px] leading-relaxed text-muted">This browser won’t keep photos on the device. A private window does that. Open the app in a normal one.</p></Card>
        ) : !looks ? (
          <Card className="h-40"> </Card>
        ) : !then || !now ? (
          <Card className="p-5">
            <IconTile color="#a07be0" size={48}><Camera size={23} /></IconTile>
            <p className="mt-3.5 text-[17px] font-semibold">See how far you’ve come</p>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">Take one today. In 6 months or a year, put it next to a new one.</p>
            <PrimaryButton className="mt-4" onClick={onAdd}><Camera size={20} /> Add your first photo</PrimaryButton>
            <Private />
          </Card>
        ) : (
          <Card className="p-4">
            <div className="grid grid-cols-2 gap-3">
              <Side label="Then" look={then} looks={looks} onView={onView} onPick={(id) => setPicked([id, now!.id])} />
              {count > 1 ? (
                <Side label="Now" look={now} looks={looks} onView={onView} onPick={(id) => setPicked([then!.id, id])} />
              ) : (
                <button onClick={onAdd} className="press flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-line px-3 text-center">
                  <Plus size={24} className="text-muted" />
                  <span className="text-[15px] font-semibold">Your next photo</span>
                  <span className="text-[13px] text-muted">Best around {formatShort(next!)}</span>
                </button>
              )}
            </div>
            <div className={`mt-4 grid gap-3 ${count > 1 ? 'grid-cols-2' : ''}`}>
              <SecondaryButton className="px-3 whitespace-nowrap max-[359px]:gap-1.5 max-[359px]:px-1 max-[359px]:text-[14px]" onClick={onAdd}><Camera size={18} /> Add photo</SecondaryButton>
              {count > 1 && <SecondaryButton className="px-3" onClick={onAll}><Images size={18} /> All {count}</SecondaryButton>}
            </div>
            <Private />
          </Card>
        )}
      </Collapse>
    </>
  );
}

/** One photo, with its date as the way to swap it for another. */
function Side({ label, look, looks, onPick, onView }: { label: string; look: ShownLook; looks: ShownLook[]; onPick: (id: string) => void; onView: (id: string) => void }) {
  return (
    <div className="min-w-0">
      <button onClick={() => onView(look.id)} aria-label={`${label}: open photo from ${formatFull(look.date)}`} className="press relative block w-full">
        <img src={look.url} alt="" decoding="async" className="aspect-[3/4] w-full rounded-[22px] bg-track object-cover" />
        <span className="absolute top-2.5 left-2.5 rounded-full bg-black/60 px-2.5 py-1 text-[13px] font-semibold text-white">{label}</span>
      </button>
      {looks.length > 1 ? (
        <span className="relative mt-2 block">
          <select value={look.id} onChange={(e) => onPick(e.target.value)} aria-label={`${label}: pick a date`} className="num h-11 w-full appearance-none rounded-full bg-fill pr-8 pl-3.5 text-[16px] font-medium text-ink max-[359px]:px-2 max-[359px]:text-center">
            {looks.map((l) => {
              const same = looks.filter((x) => x.date === l.date);
              return <option key={l.id} value={l.id}>{formatFull(l.date)}{same.length > 1 ? ` (${same.indexOf(l) + 1})` : ''}</option>;
            })}
          </select>
          <ChevronDown size={16} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-faint max-[359px]:hidden" />
        </span>
      ) : (
        <p className="num mt-2 text-center text-[15px] text-muted">{formatFull(look.date)}</p>
      )}
    </div>
  );
}

function Private() {
  return (
    <p className="mt-4 flex gap-2 text-[13px] leading-relaxed text-muted">
      <Lock size={15} className="mt-0.5 shrink-0" />
      <span>Only on this device. Never uploaded, never seen by the AI. Deleting the app or clearing your browser deletes them too, so save copies. Signing out keeps them here.</span>
    </p>
  );
}
