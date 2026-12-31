import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, Lightbulb, LoaderCircle, MessageCircle, RefreshCw, Sparkles } from 'lucide-react';
import { useStore } from '../state/store';
import { aiError, askCoach, askRecap, codeOf } from '../lib/ai';
import { latestRecap, latestReport, type DietReport, type WeekRecap } from '../lib/cloud';
import { lastWeek } from '../lib/context';
import { reviewDiet, reviewText, type Finding } from '../lib/review';
import { maxDiet } from '../lib/diet';
import { sourcesText, tidy } from '../lib/nutrients';
import { addDays, formatShort, weekStart } from '../lib/dates';
import type { DateKey, Diet } from '../lib/types';
import { AiProblem } from '../components/ChatParts';
import { Bar, Card, PageHeader, PrimaryButton, ProfileLink, SecondaryButton, SectionTitle } from '../components/ui';

/** Fewer than this and an average says nothing. */
const MIN_DAYS = 2;

export function Coach({ today, onAdd, onChat, onNext }: { today: DateKey; onAdd: () => void; onChat: () => void; onNext: () => void }) {
  const { data } = useStore();
  const [saved, setSaved] = useState<{ date: DateKey; report: DietReport } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [all, setAll] = useState(false);

  useEffect(() => {
    latestReport().then(setSaved, () => {});
  }, []);

  const review = reviewDiet(data, today);
  // On a meat-free day only suggest what fits. If every day is one, that's always.
  const max = maxDiet(data.settings, today);
  const ready = review.days.length >= MIN_DAYS;

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      setSaved(await askCoach(reviewText(data, review, max)));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(codeOf(err));
    }
    setBusy(false);
  };

  const missing = MIN_DAYS - review.days.length;
  const freshToday = saved?.date === today;
  const button = (
    <>
      {error && (
        <div role="alert" className="mt-4 rounded-[20px] bg-danger-soft p-4 text-left">
          <p className="text-[16px] font-semibold text-danger">{aiError(error)[0]}</p>
          <p className="mt-0.5 text-[15px] leading-snug text-danger">{aiError(error)[1]}</p>
        </div>
      )}
      <PrimaryButton className="mt-5" onClick={run} disabled={busy}>
        {busy ? <><LoaderCircle size={20} className="animate-spin" /> Reading your last {review.days.length} days</> : saved ? <><RefreshCw size={19} /> Get a new report</> : <><Sparkles size={20} /> Get my report</>}
      </PrimaryButton>
    </>
  );

  return (
    <div>
      <PageHeader title="AI Coach" right={<ProfileLink />} />

      <button onClick={onChat} className="press flex min-h-[88px] w-full items-center gap-4 rounded-[26px] bg-solid p-5 text-left text-on-solid">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-orange text-orange-ink"><MessageCircle size={24} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[19px] font-bold tracking-[-0.02em]">Chat with your coach</span>
          <span className="mt-0.5 block text-[15px] leading-snug opacity-75">Ask how your food affects you, or what to change</span>
        </span>
        <ChevronRight size={20} className="shrink-0 opacity-60" />
      </button>
      <SecondaryButton className="mt-2.5 w-full" onClick={onNext}><Lightbulb size={18} /> What should I eat next?</SecondaryButton>

      <div className="two mt-5">
      <div>
      <Recap today={today} />
      {!ready ? (
        <Card className="p-6">
          <p className="title text-[26px] leading-tight font-bold text-balance">Log {missing === MIN_DAYS ? `${MIN_DAYS} days` : 'one more day'} and I’ll read your diet</p>
          <p className="mt-2.5 text-[16px] leading-relaxed text-muted">Then you’ll see what you’re low on, what there’s too much of, how it affects you, and which foods fix it. A day counts once it has 600 calories or more.</p>
          <PrimaryButton className="mt-5" onClick={onAdd}>Log food</PrimaryButton>
        </Card>
      ) : !saved ? (
        <Card className="p-6">
          <p className="title text-[26px] leading-tight font-bold text-balance">Your diet, read by AI</p>
          <p className="mt-2.5 text-[16px] leading-relaxed text-muted">It looks at everything you logged on your last {review.days.length} days and tells you what to focus on. One report a day.</p>
          {button}
        </Card>
      ) : null}

      {saved && (
        <div className={ready ? '' : 'mt-3'}>
          <Report r={saved.report} date={saved.date === today ? 'Today' : formatShort(saved.date)} />
          {ready && !freshToday && button}
        </div>
      )}

      </div>
      {ready && (
        <div className="side">
          <SectionTitle right={<span className="text-[15px] text-muted">Last {review.days.length} days</span>}>Your averages</SectionTitle>
          {review.high.length > 0 && (
            <Card className="mb-3 divide-y divide-line px-5">
              {review.high.slice(0, 3).map((h) => (
                <div key={h.id} className="py-4">
                  <p className="text-[17px] font-semibold text-orange-text">{h.title}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">{h.body}</p>
                </div>
              ))}
            </Card>
          )}
          <Card className="divide-y divide-line px-5">
            {(all ? review.all : review.low.slice(0, 4)).map((f) => <Nutrient key={f.id} f={f} max={max} />)}
            {!all && !review.low.length && <p className="py-5 text-[16px] leading-relaxed">Nothing is running low. Keep eating the way you do.</p>}
            <button onClick={() => setAll(!all)} aria-expanded={all} className="flex h-14 w-full items-center justify-center gap-1.5 text-[15px] font-semibold text-muted">
              {all ? 'Show only what’s low' : `Show all ${review.all.length}`} <ChevronDown size={18} className={`transition-transform duration-200 ${all ? 'rotate-180' : ''}`} />
            </button>
          </Card>
          <p className="mt-3 px-1 text-[14px] leading-relaxed text-muted">
            {review.unknown > 0 && `${review.unknown} ${review.unknown === 1 ? 'food has' : 'foods have'} no vitamin numbers, so the real totals are higher. `}
            Targets are for your age and gender. This is general guidance, not medical advice.
          </p>
        </div>
      )}
      </div>
    </div>
  );
}

/** Last week in a few sentences. Written once a week, when you ask for it. */
function Recap({ today }: { today: DateKey }) {
  const { data } = useStore();
  const [saved, setSaved] = useState<{ week: DateKey; recap: WeekRecap } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    latestRecap().then(setSaved, () => {});
  }, []);
  const week = lastWeek(data, today);
  const fresh = saved?.week === weekStart(today);
  const run = async () => {
    if (!week || busy) return;
    setBusy(true);
    setError('');
    try {
      setSaved(await askRecap(week.text));
    } catch (err) {
      setError(codeOf(err));
    }
    setBusy(false);
  };
  if (!saved && !week) return null;
  const span = (monday: DateKey) => `${formatShort(addDays(monday, -7))} to ${formatShort(addDays(monday, -1))}`;
  return (
    <Card className="mb-3 p-5">
      <p className="flex items-center gap-1.5 text-[14px] font-medium text-muted"><CalendarDays size={16} className="text-orange" /> Weekly recap · {span(fresh || !week ? saved!.week : weekStart(today))}</p>
      {saved && (fresh || !week) ? (
        <div className="fade-up">
          <p className="mt-2.5 text-[20px] leading-snug font-bold tracking-[-0.02em]">{saved.recap.headline}</p>
          <dl className="mt-3 space-y-3 text-[16px] leading-relaxed">
            {([['Went well', saved.recap.well], ['Was low', saved.recap.low], ['Try this week', saved.recap.try]] as const).map(([k, v]) => v && <div key={k}><dt className="text-[14px] font-semibold text-muted">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      ) : (
        <>
          <p className="mt-2.5 text-[18px] leading-snug font-semibold">Your week is ready to look back on</p>
          {error && <div className="mt-3"><AiProblem code={error} onRetry={() => void run()} /></div>}
          {!error && <SecondaryButton className="mt-3.5 w-full" onClick={() => void run()}>{busy ? <><LoaderCircle size={18} className="animate-spin" /> Reading your week</> : 'Get my recap'}</SecondaryButton>}
        </>
      )}
    </Card>
  );
}

/** One nutrient. Tap for what it does, how low feels and what to eat. */
function Nutrient({ f, max }: { f: Finding; max: Diet }) {
  const [open, setOpen] = useState(false);
  const low = f.pct < 0.8;
  const where = sourcesText(f.from, max, 4);
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full py-4 text-left">
        <span className="mb-2.5 flex items-baseline justify-between gap-3">
          <span className="text-[16px] font-semibold">{f.name}</span>
          <span className="num flex items-center gap-1 text-[15px] text-muted">
            {tidy(f.average).toLocaleString('en-CA')} of {Math.round(f.goal * 10) / 10} {f.unit}
            <ChevronDown size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          </span>
        </span>
        <Bar value={f.pct} color={low ? 'var(--color-orange)' : undefined} />
      </button>
      {open && (
        <div className="fade-up space-y-1.5 pb-5 text-[15px] leading-relaxed text-muted">
          <p>{f.does}.{low && <> Running low for weeks can mean {f.feels}.</>}</p>
          {where && <p><b className="font-semibold text-ink">Good sources:</b> {where}.</p>}
        </div>
      )}
    </div>
  );
}

/** Never assume the AI sent every part. */
const arr = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);

function Report({ r, date }: { r: DietReport; date: string }) {
  return (
    <div className="fade-up">
      <Card className="p-6">
        <p className="flex items-center gap-1.5 text-[14px] font-medium text-muted"><Sparkles size={16} className="text-orange" /> Your report · {date}</p>
        <p className="mt-3 text-[20px] leading-snug font-semibold tracking-[-0.015em] text-pretty">{r.summary}</p>
        {arr(r.plan).length > 0 && (
          <ol className="mt-5 space-y-3 border-t border-line pt-5">
            {arr(r.plan).map((p, i) => (
              <li key={i} className="flex gap-3 text-[16px] leading-snug">
                <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[14px] font-bold text-accent-text">{i + 1}</span>
                <span className="pt-0.5">{p}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {arr(r.getMore).length > 0 && <SectionTitle>Get more</SectionTitle>}
      <div className="space-y-3">
        {arr(r.getMore).map((g) => (
          <Card key={g.name} className="p-5">
            <p className="text-[19px] font-bold tracking-[-0.02em]">{g.name}</p>
            <p className="mt-1.5 text-[16px] leading-relaxed">{g.why}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{g.impact}</p>
            <ul className="mt-3.5 flex flex-wrap gap-2">
              {arr(g.foods).map((f) => <li key={f} className="rounded-[14px] bg-accent-soft px-3 py-1.5 text-[15px] font-medium text-accent-text">{f}</li>)}
            </ul>
          </Card>
        ))}
      </div>

      {arr(r.easeOff).length > 0 && (
        <>
          <SectionTitle>Ease off</SectionTitle>
          <Card className="divide-y divide-line px-5">
            {arr(r.easeOff).map((e) => (
              <div key={e.name} className="py-4">
                <p className="text-[17px] font-semibold">{e.name}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">{e.why}</p>
                <p className="mt-2 flex gap-2 text-[15px] leading-relaxed"><ArrowRight size={17} className="mt-1 shrink-0 text-orange" /> {e.swap}</p>
              </div>
            ))}
          </Card>
        </>
      )}

      {arr(r.doingWell).length > 0 && (
        <>
          <SectionTitle>Going well</SectionTitle>
          <Card className="px-5 py-4"><ul className="space-y-2.5 text-[16px] leading-snug">{arr(r.doingWell).map((d) => <li key={d}>{d}</li>)}</ul></Card>
        </>
      )}
    </div>
  );
}
