import { Check, ChefHat, CupSoda, Dumbbell, Egg, Flame, Leaf, Moon, Scale, Target, Zap, type LucideIcon } from 'lucide-react';
import type { BadgeIcon } from '../lib/game';

const ICONS: Record<BadgeIcon, LucideIcon> = {
  flame: Flame, egg: Egg, cup: CupSoda, scale: Scale, dumbbell: Dumbbell, moon: Moon, target: Target, chef: ChefHat, leaf: Leaf, bolt: Zap, check: Check,
};

export function BadgeGlyph({ icon, size = 24 }: { icon: BadgeIcon; size?: number }) {
  const Icon = ICONS[icon];
  return <Icon size={size} strokeWidth={2} />;
}
