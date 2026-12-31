/** Where someone's food at home comes from. A hint for the AI and for search, never a rule about them. */

/** What people can tap, and the kitchens in foods.json that go with it (scripts/world-foods.mjs). */
export const BACKGROUNDS: [name: string, kitchens: string][] = [
  ['Sri Lankan', 'lk'], ['Tamil', 'lk in'], ['Indian', 'in'], ['Pakistani', 'pk'], ['Bangladeshi', 'bd'], ['Chinese', 'cn'], ['Filipino', 'ph'], ['Vietnamese', 'vn'],
  ['Korean', 'kr'], ['Japanese', 'jp'], ['Thai', 'th'], ['Malaysian or Indonesian', 'my'], ['Jamaican or Caribbean', 'cb'], ['Nigerian or Ghanaian', 'wa'], ['Ethiopian or Somali', 'ea'],
  ['Middle Eastern', 'me'], ['Iranian', 'ir'], ['Afghan', 'af'], ['Italian', 'it'], ['Greek', 'gr'], ['Portuguese', 'pt'], ['Polish or Ukrainian', 'pl'], ['Mexican', 'mx'], ['Latin American', 'sv co pe br mx'],
  ['Canadian', 'ca'], ['Indigenous', 'ca'],
];
export const MAX_BACKGROUNDS = 3;
const MAX_LENGTH = 30;

/** Letters, spaces and a few marks only, because it ends up in front of the AI. */
export const cleanBackground = (v: unknown): string =>
  typeof v === 'string' ? v.normalize('NFC').replace(/[^\p{L}\p{M} '’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH).trim() : '';

/** Up to three, no doubles. Anything else that got in there is dropped. */
export function cleanBackgrounds(v: unknown): string[] {
  const seen = new Set<string>();
  return (Array.isArray(v) ? v : []).map(cleanBackground).filter((b) => b && !seen.has(b.toLowerCase()) && seen.add(b.toLowerCase())).slice(0, MAX_BACKGROUNDS);
}

/** Kitchens to put first in search. A background typed in by hand has none. */
export function kitchensOf(background: string[] | undefined): Set<string> {
  const names = new Set((background ?? []).map((b) => b.toLowerCase()));
  return new Set(BACKGROUNDS.filter(([name]) => names.has(name.toLowerCase())).flatMap(([, k]) => k.split(' ')));
}
