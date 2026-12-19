import { Moon, Pill, Truck, Utensils } from 'lucide-react';
import { FOOD_TIPS, SUPPLEMENT_TIPS, WHY_THIS_WORKS, type Tip } from '../lib/seed';
import { useStore } from '../state/store';
import { Card, PageHeader, SectionLabel } from '../components/ui';

const toneClass: Record<NonNullable<Tip['tone']> | 'none', string> = {
  green: 'ring-1 ring-accent/25',
  orange: 'bg-orange-soft ring-1 ring-orange/25',
  blue: 'ring-1 ring-sky-400/20',
  none: '',
};

export function Tips() {
  const { settings } = useStore().data;
  return (
    <div className="pb-6">
      <PageHeader title="Tips" />

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#123d24] via-[#0f2a1b] to-card p-5 ring-1 ring-accent/25">
        <div className="flex items-center gap-2 text-accent">
          <Truck size={20} />
          <p className="text-[13px] font-bold tracking-[0.08em] uppercase">{WHY_THIS_WORKS.title}</p>
        </div>
        <p className="title mt-3 text-[26px] font-extrabold">No truck, no building.</p>
        <p className="mt-2 text-[15px] leading-relaxed text-ink/80">{WHY_THIS_WORKS.body}</p>
      </div>

      <SectionLabel>Your daily plan</SectionLabel>
      <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line">
        <PlanCell label="Calories" value={settings.calorieGoal.toLocaleString()} sub="300–500 over maintenance" />
        <PlanCell label="Protein" value={`${settings.proteinGoal} g`} sub="Spread over 5 meals" />
        <PlanCell label="Eggs" value={`${settings.eggGoalWeek} / week`} sub="3 a day, one day 2" />
        <PlanCell label="Sleep" value="8–10 h" sub="Muscle grows here" />
        <PlanCell label="Smoothie" value="Every day" sub="After push ups + plank" />
        <PlanCell label="Weigh-in" value="Sundays" sub="Before eating" />
      </Card>

      <SectionLabel>Food principles</SectionLabel>
      <div className="space-y-3">
        {FOOD_TIPS.map((t) => (
          <TipCard key={t.id} tip={t} icon={t.id === 'sleep' ? Moon : Utensils} />
        ))}
      </div>

      <SectionLabel>Supplements</SectionLabel>
      <div className="space-y-3">
        {SUPPLEMENT_TIPS.map((t) => (
          <TipCard key={t.id} tip={t} icon={Pill} />
        ))}
      </div>
      <p className="mt-5 px-1 text-[12px] leading-relaxed text-faint">
        General guidance, not medical advice. Check with a doctor or your parents before big changes to how you eat.
      </p>
    </div>
  );
}

function PlanCell({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-card p-3.5">
      <p className="text-[12px] font-medium text-muted">{label}</p>
      <p className="num mt-0.5 text-[19px] font-extrabold">{value}</p>
      <p className="text-[12px] text-faint">{sub}</p>
    </div>
  );
}

function TipCard({ tip, icon: Icon }: { tip: Tip; icon: typeof Moon }) {
  const orange = tip.tone === 'orange';
  return (
    <Card className={`flex gap-3.5 p-4 ${toneClass[tip.tone ?? 'none']}`}>
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-xl ${
          orange ? 'bg-orange/15 text-orange' : tip.tone === 'blue' ? 'bg-sky-400/12 text-sky-300' : 'bg-accent/12 text-accent'
        }`}
      >
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className={`text-[16px] font-bold ${orange ? 'text-orange' : ''}`}>{tip.title}</p>
        <p className={`mt-1 text-[14px] leading-relaxed ${orange ? 'text-orange/85' : 'text-muted'}`}>{tip.body}</p>
      </div>
    </Card>
  );
}
