import type { ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { aiError } from '../lib/ai';
import { PrimaryButton } from './ui';

/** The pieces every AI screen is made of: bubbles, "thinking", and what went wrong. */
export const Mine = ({ children }: { children: ReactNode }) => (
  <p className="ml-auto w-fit max-w-[85%] rounded-[22px] rounded-br-lg bg-solid px-4 py-2.5 text-[16px] leading-snug whitespace-pre-wrap text-on-solid">{children}</p>
);
export const Theirs = ({ children }: { children: ReactNode }) => (
  <p className="rounded-[22px] rounded-bl-lg bg-fill px-4 py-3 text-[16px] leading-relaxed whitespace-pre-wrap">{children}</p>
);
export const Thinking = () => (
  <p className="flex w-fit items-center gap-2 rounded-[22px] rounded-bl-lg bg-fill px-4 py-3 text-[15px] text-muted" role="status"><LoaderCircle size={17} className="animate-spin" /> Thinking</p>
);
export const AskButton = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="press block min-h-12 w-full rounded-[18px] bg-fill px-4 py-3 text-left text-[15px] font-medium active:bg-fill-2 disabled:opacity-40">{children}</button>
);

export function AiProblem({ code, onRetry }: { code: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-[20px] bg-danger-soft p-4">
      <p className="text-[16px] font-semibold text-danger">{aiError(code)[0]}</p>
      <p className="mt-0.5 text-[15px] leading-snug text-danger">{aiError(code)[1]}</p>
      {code !== 'limit' && <PrimaryButton className="mt-3 !h-12" onClick={onRetry}>Try again</PrimaryButton>}
    </div>
  );
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
