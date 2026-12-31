import type { DateKey } from '../lib/types';
import { PageHeader, ProfileLink, Segmented } from '../components/ui';
import { Log } from './Log';
import { Recipes } from './Recipes';
import { Prep } from './Prep';

export type MealsView = 'log' | 'recipes' | 'prep';

export function Meals({ today, view, onView }: { today: DateKey; view: MealsView; onView: (v: MealsView) => void }) {
  return (
    <div className="md:mx-auto md:max-w-[760px]">
      <PageHeader title="Meals" right={<ProfileLink />} />
      <Segmented
        label="Meals"
        value={view}
        onChange={onView}
        options={[
          { id: 'log', label: 'Log' },
          { id: 'recipes', label: 'Recipes' },
          { id: 'prep', label: 'Meal prep' },
        ]}
      />
      <div key={view} className="fade-up mt-5">
        {view === 'log' ? <Log today={today} /> : view === 'recipes' ? <Recipes today={today} /> : <Prep today={today} />}
      </div>
    </div>
  );
}
