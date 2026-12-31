import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Fixed full height, so search results don't make the sheet jump. */
  tall?: boolean;
}

/** Apple's momentum projection: where a flick would come to rest. */
const project = (v: number, d = 0.998) => ((v / 1000) * d) / (1 - d);
const rubberband = (x: number, dim: number, c = 0.55) => (x * dim * c) / (dim + c * Math.abs(x));

/** Open sheets, top one last: Esc only closes the top one. */
const stack: object[] = [];

export function Sheet({ open, onClose, title, children, footer, tall }: Props) {
  const close = useRef(onClose);
  close.current = onClose;
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; samples: { y: number; t: number }[] } | null>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      if (panel.current) panel.current.style.transform = '';
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    const t = window.setTimeout(() => setMounted(false), 360);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const me = {};
    stack.push(me);
    document.body.style.overflow = 'hidden';
    const root = document.getElementById('root');
    const back = document.activeElement as HTMLElement | null;
    // Keyboard and screen reader stay in the sheet, not on the page behind it.
    if (root) root.inert = true;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stack.at(-1) === me && close.current();
    window.addEventListener('keydown', onKey);
    if (!panel.current?.contains(back)) panel.current?.focus({ preventScroll: true });
    return () => {
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) {
        document.body.style.overflow = '';
        if (root) root.inert = false;
      }
      window.removeEventListener('keydown', onKey);
      back?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!mounted) return null;

  const onPointerDown = (e: React.PointerEvent) => {
    // In the middle of a big screen it's a window, not something you pull down.
    if ((e.target as HTMLElement).closest('button') || matchMedia('(min-width: 768px)').matches) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, samples: [{ y: e.clientY, t: e.timeStamp }] };
    if (panel.current) panel.current.style.transition = 'none';
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !panel.current) return;
    const dy = e.clientY - d.startY;
    const h = panel.current.offsetHeight;
    // Follow the finger 1:1 downward, resist upward.
    const y = dy >= 0 ? dy : rubberband(dy, h);
    panel.current.style.transform = `translateY(${y}px)`;
    d.samples.push({ y: e.clientY, t: e.timeStamp });
    if (d.samples.length > 5) d.samples.shift();
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const el = panel.current;
    if (!d || !el) return;
    const dy = Math.max(0, e.clientY - d.startY);
    const first = d.samples[0];
    const dt = Math.max(1, e.timeStamp - first.t);
    const v = ((e.clientY - first.y) / dt) * 1000; // px/s
    el.style.transition = '';
    if (dy + project(v) > el.offsetHeight * 0.35) {
      el.style.transform = 'translateY(100%)';
      onClose();
    } else {
      el.style.transform = '';
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50" role="presentation">
      <div
        className={`absolute inset-0 bg-black/45 transition-opacity duration-300 ${shown ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`glass-sheet absolute inset-x-0 bottom-0 mx-auto flex ${tall ? 'h-[93dvh] md:h-[min(88dvh,860px)]' : 'max-h-[93dvh] md:h-fit md:max-h-[88dvh]'} w-full max-w-[520px] flex-col rounded-t-[32px] outline-none transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] md:inset-y-0 md:my-auto md:max-w-[600px] md:rounded-[32px] md:duration-[260ms] ${
          shown ? 'translate-y-0' : 'translate-y-full md:translate-y-5 md:opacity-0'
        }`}
      >
        <div
          className="shrink-0 cursor-grab touch-none px-5 pt-2 pb-3 select-none md:cursor-default md:touch-auto md:px-6 md:pt-5"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-fill-2 md:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="title text-[22px] font-bold">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close"
              className="press grid size-11 place-items-center rounded-full bg-fill text-muted active:bg-fill-2"
            >
              <X size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>
        <div data-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 md:px-6">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line px-5 pt-3 md:px-6" style={{ paddingBottom: 'calc(12px + var(--safe-b))' }}>
            {footer}
          </div>
        )}
        {!footer && <div className="shrink-0" style={{ height: 'var(--safe-b)' }} />}
      </div>
    </div>,
    document.body,
  );
}
