import { useMemo, useState } from 'react';
import { Flame, Lightbulb, Minus, Plus, Quote as QuoteIcon, Settings as Gear } from 'lucide-react';
import { useStore } from '../state/store';
import { useToast } from '../state/toast';
import { CHECKLIST, FOOD_TIPS, QUOTES, STREAK_ITEMS } from '../lib/seed';
import { computeStreak, dayTotals, isDayComplete, requiredItems, weeklyEggs } from '../lib/logic';
import { daysBetween, formatLong } from '../lib/dates';
import type { ChecklistId, DateKey } from '../lib/types';
import { Bar, Card, Ring } from '../components/ui';
import { CheckRow } from '../components/CheckRow';

const buzz = (ms = 10) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Morning,';
  if (h < 17) return 'Hey';
  return 'Evening,';
}

export function Today({ today, onOpenSettings }: { today: DateKey; onOpenSettings: () => void }) {
  const { data, toggleCheck, changeEggs, addFood } = useStore();
  const toast = useToast();
  const { settings } = data;
  const day = data.days[today];
  const required = requiredItems(settings);
  const streak = computeStreak(data.days, required, today);
  const complete = isDayComplete(day, required);
  const totals = dayTotals(day);
  const eggsToday = day?.eggs ?? 0;
  const eggsWeek = weeklyEggs(data.days, today);
  const [flameKey, setFlameKey] = useState(0);

  // Daily rotation, stable through the day. Tap the quote to shuffle.
  const dayIndex = daysBetween('2026-01-01', today);
  const [quoteOffset, setQuoteOffset] = useState(0);
  const quote = QUOTES[(((dayIndex + quoteOffset) % QUOTES.length) + QUOTES.length) % QUOTES.length];
  const tip = FOOD_TIPS[((dayIndex % FOOD_TIPS.length) + FOOD_TIPS.length) % FOOD_TIPS.length];

  const items = useMemo(() => CHECKLIST.filter((c) => settings.checklist[c.id]), [settings.checklist]);
  const mealsDone = required.filter((id) => day?.checks[id]).length;

  const onToggle = (id: ChecklistId) => {
    const nowOn = toggleCheck(today, id);
    buzz(nowOn ? 12 : 6);
    if (!nowOn) return;
    const wasComplete = complete;
    const willComplete = required.every((r) => (r === id ? true : day?.checks[r] === true));
    if (!wasComplete && willComplete && STREAK_ITEMS.includes(id)) {
      setFlameKey((k) => k + 1);
      buzz(30);
      toast({ message: `Day locked in. ${streak + (complete ? 0 : 1)} day streak.` });
      return;
    }
    if (id === 'smoothie') {
      const logged = day?.food.some((f) => f.meal === 'smoothie');
      if (!logged) {
        toast({
          message: 'Smoothie done. Add 600 cal to the log?',
          action: {
            label: 'Add',
            onClick: () => addFood(today, { meal: 'smoothie', name: 'The Daily Gainer', calories: 600, protein: 22 }),
          },
          duration: 5000,
        });
      }
    }
  };

  const calPct = totals.calories / settings.calorieGoal;
  const eggsLeftWeek = Math.max(0, settings.eggGoalWeek - eggsWeek);

  return (
    <div className="pb-6">
      <header className="flex items-start justify-between gap-3 pt-6 pb-1">
        <div>
          <p className="text-[15px] font-medium text-muted">{formatLong(today)}</p>
          <h1 className="title mt-1 text-[34px] font-extrabold">
            {greeting()} {settings.name}
          </h1>
        </div>
        <button
          onClick={onOpenSettings}
          aria-label="Settings"
          className="press mt-1 grid size-11 shrink-0 place-items-center rounded-full bg-card text-muted active:text-ink"
        >
          <Gear size={21} />
        </button>
      </header>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[15px] font-bold ${
            streak > 0 ? 'bg-orange-soft text-orange' : 'bg-card text-muted'
          }`}
          aria-label={`${streak} day streak`}
        >
          <Flame key={flameKey} size={18} className={flameKey ? 'flame-burst' : ''} fill={streak > 0 ? 'currentColor' : 'none'} />
          <span className="num">{streak}</span> day streak
        </div>
        <div className="inline-flex items-center rounded-full bg-card px-3.5 py-2 text-[15px] font-semibold text-muted">
          {complete ? (
            <span className="text-accent">Today complete</span>
          ) : (
            <span>
              <span className="num text-ink">{mealsDone}</span> of {required.length} meals
            </span>
          )}
        </div>
      </div>

      <button
        onClick={() => setQuoteOffset((o) => o + 1)}
        className="press mt-4 block w-full rounded-2xl px-1 text-left"
        aria-label="Next quote"
      >
        <div className="flex gap-3">
          <QuoteIcon size={18} className="mt-1 shrink-0 text-accent" fill="currentColor" strokeWidth={0} />
          <div key={quoteOffset} className="fade-up">
            <p className="text-[16px] leading-snug font-medium text-ink/90 italic">{quote.text}</p>
            {quote.by && <p className="mt-1 text-[13px] font-semibold text-muted">{quote.by}</p>}
          </div>
        </div>
      </button>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Card className="flex items-center gap-3 p-4">
          <div className="relative grid place-items-center">
            <Ring value={calPct} size={72} stroke={8} />
            <span className="num absolute text-[15px] font-bold">{Math.round(Math.min(calPct, 9.99) * 100)}%</span>
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-muted">Calories</p>
            <p className="num text-[24px] leading-tight font-extrabold">{totals.calories.toLocaleString()}</p>
            <p className="num text-[13px] text-muted">of {settings.calorieGoal.toLocaleString()}</p>
          </div>
        </Card>
        <Card className="flex flex-col justify-center p-4">
          <p className="text-[13px] font-medium text-muted">Protein</p>
          <p className="mt-0.5">
            <span className="num text-[24px] font-extrabold">{Math.round(totals.protein)} g</span>
            <span className="num text-[15px] text-muted"> / {settings.proteinGoal}</span>
          </p>
          <Bar value={totals.protein / settings.proteinGoal} className="mt-2.5" />
        </Card>
      </div>

      <div className="mt-5 space-y-2.5">
        {items.map((item) => (
          <CheckRow
            key={item.id}
            label={item.label}
            sub={item.sub}
            highlight={item.id === 'smoothie'}
            checked={day?.checks[item.id] === true}
            onToggle={() => onToggle(item.id)}
          />
        ))}
      </div>

      <Card className="mt-5 p-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-muted">Eggs</p>
            <p className="mt-0.5 text-[17px] font-bold">
              Today <span className="num">{eggsToday}</span> of {settings.eggGoalDay}
            </p>
            <p className="num text-[14px] text-muted">
              This week {eggsWeek} of {settings.eggGoalWeek}
              {eggsLeftWeek === 0 ? ' · done' : ''}
            </p>
          </div>
          <button
            onClick={() => {
              changeEggs(today, -1);
              buzz(6);
            }}
            disabled={eggsToday === 0}
            aria-label="Remove an egg"
            className="press grid size-14 place-items-center rounded-2xl bg-card-2 text-ink disabled:opacity-35"
          >
            <Minus size={22} strokeWidth={2.75} />
          </button>
          <button
            onClick={() => {
              changeEggs(today, 1);
              buzz(10);
            }}
            aria-label="Add an egg"
            className="press grid size-14 place-items-center rounded-2xl bg-accent text-accent-ink"
          >
            <Plus size={24} strokeWidth={3} />
          </button>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden>
          {Array.from({ length: settings.eggGoalWeek }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < eggsWeek ? 'bg-accent' : 'bg-white/8'}`}
            />
          ))}
        </div>
      </Card>

      <Card className="mt-5 p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
            <Lightbulb size={18} />
          </span>
          <div>
            <p className="text-[15px] font-bold">{tip.title}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-muted">{tip.body}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
