import { Apple, Bean, Carrot, Cookie, CookingPot, Croissant, CupSoda, Drumstick, Droplet, Egg, Pizza, Sandwich, Salad, Soup, Moon, type LucideIcon } from 'lucide-react';
import type { MealId, RecipeCategory } from '../lib/types';
import { IconTile } from './ui';

/** Same order as `groups` in foods.json. */
const GROUPS: [LucideIcon, string][] = [
  [Drumstick, '#e0676a'], [Soup, '#d99a3d'], [Croissant, '#c98645'], [Egg, '#e2a93b'], [Apple, '#e25f5f'], [Carrot, '#ef8a3a'],
  [Bean, '#a0714b'], [CookingPot, '#7c6fd6'], [Pizza, '#e8743b'], [Cookie, '#b9794a'], [CupSoda, '#4d94d8'], [Droplet, '#c65a7c'],
];

export function FoodIcon({ group, size = 44 }: { group: number; size?: number }) {
  const [Icon, color] = GROUPS[group] ?? [Salad, '#22c55e'];
  return (
    <IconTile color={color} size={size}>
      <Icon size={size * 0.48} strokeWidth={2} />
    </IconTile>
  );
}

const MEAL: Record<MealId, [LucideIcon, string]> = {
  breakfast: [Egg, '#e2a93b'], snack: [Apple, '#e25f5f'], lunch: [Sandwich, '#4d94d8'], smoothie: [CupSoda, '#f97316'], dinner: [CookingPot, '#7c6fd6'], evening: [Moon, '#5b6fc4'],
};
export function MealIcon({ meal, size = 44 }: { meal: MealId; size?: number }) {
  const [Icon, color] = MEAL[meal];
  return (
    <IconTile color={color} size={size}>
      <Icon size={size * 0.48} strokeWidth={2} />
    </IconTile>
  );
}

const CATEGORY: Record<RecipeCategory, LucideIcon> = { breakfast: Egg, lunch: Sandwich, dinner: CookingPot, snacks: Apple, smoothies: CupSoda };
export function RecipeTile({ category, color, size = 56 }: { category: RecipeCategory; color: string; size?: number }) {
  const Icon = CATEGORY[category];
  return (
    <IconTile color={color} size={size}>
      <Icon size={size * 0.46} strokeWidth={2} />
    </IconTile>
  );
}
