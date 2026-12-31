import { useRef } from 'react';
import { BookOpenText, Camera, ChevronRight, Images, Search, type LucideIcon } from 'lucide-react';
import { MAX_PHOTOS } from '../lib/ai';
import { Sheet } from './Sheet';
import { IconTile } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  onPhotos: (files: File[]) => void;
  /** Photos of a restaurant menu */
  onMenu: (files: File[]) => void;
  onLog: () => void;
}

/** What the + button opens. */
export function AddMenu({ open, onClose, onPhotos, onMenu, onLog }: Props) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLInputElement>(null);
  const pick = (e: React.ChangeEvent<HTMLInputElement>, to = onPhotos) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = ''; // so the same photo can be picked twice
    if (files.length) to(files);
  };
  return (
    <>
      {/* Outside the sheet, so they survive it closing while the camera is open. */}
      <input ref={camera} data-testid="camera" type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e)} />
      <input ref={library} data-testid="library" type="file" accept="image/*" multiple hidden onChange={(e) => pick(e)} />
      <input ref={menu} data-testid="menu" type="file" accept="image/*" multiple hidden onChange={(e) => pick(e, onMenu)} />
      <Sheet open={open} onClose={onClose} title="Add food">
        <div className="space-y-3 pb-2">
          <Choice icon={Camera} color="#f97316" title="Take a photo" sub={`Up to ${MAX_PHOTOS}, and AI works out the numbers`} onClick={() => camera.current?.click()} />
          <Choice icon={Search} color="#22c55e" title="Log food" sub="Search over 10,000 foods" onClick={onLog} />
          <Choice icon={BookOpenText} color="#3b82f6" title="Scan a menu" sub="Eating out? AI picks the best orders for you" onClick={() => menu.current?.click()} />
          <button onClick={() => library.current?.click()} className="press flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold text-muted">
            <Images size={18} /> Use photos I already took
          </button>
        </div>
      </Sheet>
    </>
  );
}

function Choice({ icon: Icon, color, title, sub, onClick }: { icon: LucideIcon; color: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="press flex min-h-[88px] w-full items-center gap-4 rounded-[24px] border border-line bg-soft p-4 text-left active:bg-fill">
      <IconTile color={color} size={56}><Icon size={26} /></IconTile>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[14px] text-muted">{sub}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-faint" />
    </button>
  );
}
