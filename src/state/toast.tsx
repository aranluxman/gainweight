import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';

interface ToastInput {
  message: string;
  action?: { label: string; onClick: () => void };
  duration?: number;
}
interface ToastItem extends ToastInput {
  id: number;
}

const Ctx = createContext<(t: ToastInput) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const counter = useRef(0);

  const show = useCallback((t: ToastInput) => {
    window.clearTimeout(timer.current);
    const id = ++counter.current;
    setToast({ ...t, id });
    timer.current = window.setTimeout(() => setToast((cur) => (cur?.id === id ? null : cur)), t.duration ?? 3200);
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      {/* On the body, so Undo still works while a sheet has the page behind it switched off. */}
      {createPortal(<div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4"
        style={{ top: 'calc(var(--safe-t) + 10px)' }}
      >
        {toast && (
          <div
            key={toast.id}
            className="glass drop-in pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-[24px] py-2.5 pr-2 pl-4"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
              <Check size={14} strokeWidth={3} />
            </span>
            <p className="min-w-0 flex-1 text-[15px] font-medium">{toast.message}</p>
            {toast.action && (
              <button
                className="press shrink-0 rounded-xl px-3 py-2 text-[15px] font-semibold text-accent-text active:bg-fill"
                onClick={() => {
                  toast.action!.onClick();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>, document.body)}
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
