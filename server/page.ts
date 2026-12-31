/** Reads a recipe page someone pasted a link to. Anyone can type any address here, so it only ever goes to public websites. */
import { publicUrl } from '../src/lib/links';

const MAX_BYTES = 2_000_000;
const MAX_HOPS = 4;
const TIMEOUT = 12_000;

/** Stops reading at MAX_BYTES, whatever the site says its size is. */
async function readSome(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let out = '';
  for (let size = 0; size < MAX_BYTES; ) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    out += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return out;
}

/** The recipe text on a page, or null if it can't be opened. Every redirect is checked like the first address. */
export async function readPage(link: string): Promise<string | null> {
  const signal = AbortSignal.timeout(TIMEOUT);
  let url = publicUrl(link);
  try {
    for (let hop = 0; url && hop <= MAX_HOPS; hop++) {
      const res: Response = await fetch(url.href, { redirect: 'manual', signal, headers: { accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-CA,en;q=0.9', 'user-agent': 'Mozilla/5.0 (compatible; RecipeReader/1.0)' } });
      const to = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (to) {
        url = publicUrl(to, url.href);
        continue;
      }
      if (!res.ok || !/html|text\/plain/i.test(res.headers.get('content-type') ?? '')) return null;
      return recipeText(await readSome(res)) || null;
    }
  } catch {
    // Too slow, no such site, or it hung up.
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"' };
const decode = (s: string) =>
  s.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z\d]+));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const code = parseInt(hex ?? dec, hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
const plain = (html: string) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => !!v && typeof v === 'object';

/** Most recipe sites hide a tidy copy of the recipe in the page for Google. */
function findRecipe(node: unknown, depth = 0): Json | null {
  if (depth > 6 || !isObject(node)) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findRecipe(n, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if ([node['@type']].flat().includes('Recipe')) return node;
  return findRecipe(node['@graph'], depth + 1) ?? findRecipe(node.mainEntity, depth + 1);
}
const words = (v: unknown): string[] => {
  if (typeof v === 'string' || typeof v === 'number') return [plain(String(v))].filter(Boolean);
  if (Array.isArray(v)) return v.flatMap(words);
  if (isObject(v)) return v.itemListElement ? words(v.itemListElement) : words(v.text ?? v.name);
  return [];
};

export function recipeText(html: string): string {
  for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let recipe: Json | null = null;
    try {
      recipe = findRecipe(JSON.parse(json));
    } catch {
      continue; // Broken on their side. The page text still works.
    }
    const ingredients = words(recipe?.recipeIngredient);
    if (!recipe || !ingredients.length) continue;
    const food = isObject(recipe.nutrition) ? Object.entries(recipe.nutrition).filter(([k]) => !k.startsWith('@')).map(([k, v]) => `${k}: ${words(v).join(' ')}`) : [];
    return [
      `Name: ${words(recipe.name)[0] ?? ''}`,
      `Serves: ${words(recipe.recipeYield).join(', ')}`,
      `Total time: ${words(recipe.totalTime ?? recipe.cookTime).join(' ')}`,
      `Ingredients:\n${ingredients.join('\n')}`,
      `Steps:\n${words(recipe.recipeInstructions).join('\n')}`,
      food.length ? `Nutrition for one serving, from the website: ${food.join(', ')}` : '',
    ].filter(Boolean).join('\n').slice(0, 9000);
  }
  const title = plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const body = plain(html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|nav|header|footer|form|iframe)\b[\s\S]*?<\/\1>/gi, ' '));
  // The recipe is often far down, after a long story. Start a bit before the ingredients.
  const at = body.search(/\bingredients\b/i);
  return body.length > 80 ? `Page title: ${title}\n${body.slice(at > 3000 ? at - 500 : 0).slice(0, 9000)}` : '';
}
