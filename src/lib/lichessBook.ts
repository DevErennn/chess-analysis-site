import { Chess } from 'chess.js';
import data from '../data/lichessBook.json';
import elite from '../data/eliteBook.json';

/**
 * Opening book backed by lichess-org/chess-openings (CC0, ~3,800 named lines).
 * Matching is POSITION based (EPD hash), so transpositions count as book too.
 * Named lines alone end after a few moves in ordinary games, so eliteBook.json adds ~32,000
 * positions that 2200+ rated players reach often (see scripts/build-elite-book.mjs).
 * Regenerate the named data with: node scripts/build-lichess-book.mjs
 */

// 32-bit FNV-1a -> 8 hex chars (identical to scripts/build-lichess-book.mjs)
function hashEpd(epd: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < epd.length; i++) {
    h ^= epd.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const NAMED_BOOK = new Set<string>((data.book as string).split(' '));
const BOOK = new Set<string>([...NAMED_BOOK, ...(elite.book as string).split(' ')]);
const NAMES = data.names as unknown as Record<string, [string, string]>;

// position hashes per game (index i = position AFTER ply i); cached per sans array
const positionCache = new WeakMap<string[], string[]>();

function positionHashes(sans: string[]): string[] {
  const cached = positionCache.get(sans);
  if (cached) return cached;
  const chess = new Chess();
  const out: string[] = [];
  for (const san of sans) {
    try {
      chess.move(san);
    } catch {
      break;
    }
    out.push(hashEpd(chess.fen().split(' ').slice(0, 4).join(' ')));
  }
  positionCache.set(sans, out);
  return out;
}

/** True while every position up to and including `moveIndex` is in the Lichess book. */
export function isLichessBookMove(sans: string[], moveIndex: number): boolean {
  const hashes = positionHashes(sans);
  if (moveIndex < 0 || moveIndex >= hashes.length) return false;
  for (let i = 0; i <= moveIndex; i++) {
    if (!BOOK.has(hashes[i])) return false;
  }
  return true;
}

/** True when the position after `moveIndex` lies on a NAMED line (not just a popular continuation). */
export function isNamedBookPosition(sans: string[], moveIndex: number): boolean {
  const hash = positionHashes(sans)[moveIndex];
  return hash !== undefined && NAMED_BOOK.has(hash);
}

/** Deepest named Lichess opening reached while the game stayed in book. */
export function detectLichessOpening(
  sans: string[]
): { eco: string; name: string; plies: number } | null {
  const hashes = positionHashes(sans);
  let found: { eco: string; name: string; plies: number } | null = null;
  for (let i = 0; i < hashes.length; i++) {
    if (!BOOK.has(hashes[i])) break;
    const n = NAMES[hashes[i]];
    if (n) found = { eco: n[0], name: n[1], plies: i + 1 };
  }
  return found;
}

export const LICHESS_BOOK_SIZE = BOOK.size;
