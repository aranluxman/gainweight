import { Apple, CookingPot, CupSoda, Egg, Sandwich, UtensilsCrossed } from 'lucide-react';
import type { RecipeCategory } from '../lib/types';

export function RecipeIcon({ category, size = 24 }: { category: RecipeCategory; size?: number }) {
  const props = { size, strokeWidth: 2.2 };
  switch (category) {
    case 'breakfast':
      return <Egg {...props} />;
    case 'lunch':
      return <Sandwich {...props} />;
    case 'dinner':
      return <CookingPot {...props} />;
    case 'snacks':
      return <Apple {...props} />;
    case 'smoothies':
      return <CupSoda {...props} />;
    default:
      return <UtensilsCrossed {...props} />;
  }
}

