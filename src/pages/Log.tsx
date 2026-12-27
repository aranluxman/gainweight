import { useStore } from '../state/store';
import { useFold } from '../state/useFold';
import { MEALS } from '../lib/seed';
import { dayGoal, dayTotals } from '../lib/logic';
import { dishesOf } from '../lib/dishes';
import type { DateKey } from '../lib/types';
import { Picker } from '../components/AddFoodSheet';
import { DishRow } from '../components/DishRow';
import { Card, Chevron, Collapse, Num } from '../components/ui';

/** Search for a food, tap +, and watch it land on today's list. */
export function Log({ today }: { today: DateKey }) {
  return (
    <Picker date={today} today={today} page>
      <TodayList today={today} />
    </Picker>
  );
}

function TodayList({ today }: { today: DateKey }) {
  const { data } = useStore();
  const [open, toggle] = useFold('list', false);
  const day = data.days[today];
  const dishes = MEALS.flatMap((m) => dishesOf((day?.food ?? []).filter((f) => f.meal === m.id)));
  return (
    <Card className="mb-3 overflow-hidden">
      <button onClick={toggle} disabled={!dishes.length} aria-expanded={open} aria-controls="today-list" className="flex min-h-[72px] w-full items-center gap-3 px-5 py-3.5 text-left active:bg-fill">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold">Today’s list</span>
          <span className="num mt-0.5 block text-[14px] text-muted">{dishes.length ? `${dishes.length} ${dishes.length === 1 ? 'item' : 'items'}` : 'Nothing yet. Tap + on a food to add it'}</span>
        </span>
        <span className="num text-right text-[15px] text-muted"><b className="font-semibold text-ink"><Num value={dayTotals(day).calories} /></b> of {dayGoal(data.settings, day).toLocaleString('en-CA')} cal</span>
        {dishes.length > 0 && <Chevron open={open} />}
      </button>
      <Collapse open={open && dishes.length > 0} id="today-list">
        <ul className="divide-y divide-line border-t border-line">
          {dishes.map((d) => <DishRow key={d.meal + d.key} dish={d} date={today} showMeal className="px-5" />)}
        </ul>
      </Collapse>
    </Card>
  );
}
