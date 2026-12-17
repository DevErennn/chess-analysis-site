import type { FeaturedOpening } from './openingExplorer';

/** Türkçe harfleri ve aksanları sadeleştirir: "Grünfeld" ile "grunfeld", "Şah" ile "sah" eşleşir. */
const normalize = (text: string): string =>
  text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function filterOpenings(
  openings: FeaturedOpening[],
  query: string,
  side: 'all' | 'white' | 'black'
): FeaturedOpening[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return openings.filter((op) => {
    if (side !== 'all' && op.side !== side) return false;
    const haystack = normalize(
      [op, ...op.variants].map((o) => `${o.eco} ${o.name} ${o.turkishName}`).join(' ')
    );
    return words.every((w) => haystack.includes(w));
  });
}
