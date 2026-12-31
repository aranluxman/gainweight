import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { askChat, codeOf } from '../lib/ai';
import { clearCoachChat, loadCoachChat, saveCoachChat, type ChatMessage } from '../lib/cloud';
import { coachText } from '../lib/context';
import { uid } from '../lib/id';
import type { DateKey } from '../lib/types';
import { SendBox } from './AiSheet';
import { AiProblem, AskButton, calm, Mine, Theirs, Thinking } from './ChatParts';
import { Sheet } from './Sheet';

const START = ['How is what I eat affecting my energy?', 'What should I change first?', 'What do I eat before training?', 'Am I getting enough protein?'];

/** Ask the coach anything about your food. It knows what you logged, and remembers the chat. */
export function CoachChat({ open, onClose, today }: { open: boolean; onClose: () => void; today: DateKey }) {
  const { data, user } = useStore();
  const toast = useToast();
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [next, setNext] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<{ code: string; text: string } | null>(null);
  const [sure, setSure] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const call = useRef<AbortController | null>(null);

  const scrollDown = (smooth = true) => requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'end', behavior: smooth && !calm() ? 'smooth' : 'auto' }));

  useEffect(() => {
    if (!open) return;
    let live = true;
    setSure(false);
    loadCoachChat().then((old) => {
      if (!live) return;
      setChat((now) => [...old, ...now.filter((m) => !old.some((o) => o.id === m.id))]);
      window.setTimeout(() => live && scrollDown(false), 60);
    }, () => {});
    return () => {
      live = false;
      call.current?.abort();
    };
  }, [open]);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || waiting) return;
    const mine: ChatMessage = { id: uid(), role: 'user', content: q };
    const history = chat.slice(-10).map((m) => ({ role: m.role, text: m.content }));
    setError(null);
    setNext([]);
    setText('');
    setWaiting(true);
    setChat((c) => [...c, mine]);
    scrollDown();
    const me = (call.current = new AbortController());
    try {
      const res = await askChat({ text: q, diary: coachText(data, today), history }, me.signal);
      if (me.signal.aborted) return;
      const answer: ChatMessage = { id: uid(), role: 'assistant', content: res.reply };
      setChat((c) => [...c, answer]);
      setNext(res.next);
      saveCoachChat(user.id, [mine, answer]).catch(() => {});
    } catch (err) {
      // Closing the chat stops the question, so it goes back in the box either way.
      setChat((c) => c.filter((m) => m.id !== mine.id));
      setText(q);
      if (!me.signal.aborted) setError({ code: codeOf(err), text: q });
    } finally {
      if (call.current === me) setWaiting(false);
      scrollDown();
    }
  };

  const clear = async () => {
    if (!sure) return setSure(true);
    setSure(false);
    try {
      await clearCoachChat(user.id);
      setChat([]);
      setNext([]);
    } catch {
      toast({ message: 'Couldn’t clear it. Check your internet.' });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Chat with your coach"
      tall
      footer={
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void send(text); }}>
          <SendBox value={text} onChange={setText} label="Ask your coach" placeholder="Ask anything about your food" send="Send" />
        </form>
      }
    >
      <div className="space-y-3" aria-live="polite">
        {!chat.length && !waiting && (
          <>
            <Theirs>Hi {data.settings.name}. I can see what you logged. Ask me what your food does to you, what to eat, or what to change.</Theirs>
            <div className="space-y-2 pt-1">{START.map((q) => <AskButton key={q} onClick={() => void send(q)}>{q}</AskButton>)}</div>
          </>
        )}
        {chat.map((m) => (m.role === 'user' ? <Mine key={m.id}>{m.content}</Mine> : <div key={m.id} className="fade-up max-w-[92%]"><Theirs>{m.content}</Theirs></div>))}
        {waiting && <Thinking />}
        {error && <AiProblem code={error.code} onRetry={() => void send(error.text)} />}
        {!waiting && next.length > 0 && <div className="space-y-2 pt-1">{next.map((q) => <AskButton key={q} onClick={() => void send(q)}>{q}</AskButton>)}</div>}
        {!waiting && chat.length > 0 && (
          <button onClick={() => void clear()} className="press mx-auto flex h-11 items-center gap-1.5 px-3 text-[14px] font-medium text-muted"><Trash2 size={15} /> {sure ? 'Tap again to delete it all' : 'Clear this chat'}</button>
        )}
        <p className="text-center text-[13px] leading-relaxed text-muted">AI can be wrong. This isn’t medical advice.</p>
        <div ref={end} />
      </div>
    </Sheet>
  );
}
