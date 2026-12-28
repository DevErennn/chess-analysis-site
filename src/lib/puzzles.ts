import { getItem, setItem } from './deviceStorage';
import { Chess } from 'chess.js';
import index from '../data/puzzleIndex.json';
import { t, msg } from '../i18n';

/** Bulmacalar Lichess açık veritabanından (CC0) seçilir: scripts/build-puzzles.mjs */
export interface Puzzle {
  id: string;
  /** Rakibin son hamlesinden ÖNCEKİ konum; moves[0] o hamledir, çözüm moves[1] ile başlar. */
  fen: string;
  moves: string[];
  rating: number;
  themes: PuzzleTheme[];
}

export type PuzzleRow = [id: string, fen: string, moves: string, rating: number, themeCodes: string];

const THEME_LABELS = {
  mateIn1: msg('1 hamlede mat'),
  mateIn2: msg('2 hamlede mat'),
  mateIn3: msg('3 hamlede mat'),
  fork: msg('Çatal'),
  pin: msg('Açmaz'),
  skewer: msg('Şiş'),
  discoveredAttack: msg('Açarak saldırı'),
  sacrifice: msg('Feda'),
  deflection: msg('Saptırma'),
  attraction: msg('Çekme'),
  hangingPiece: msg('Savunmasız taş'),
  trappedPiece: msg('Kapana kısılmış taş'),
  backRankMate: msg('Son yatay matı'),
  promotion: msg('Piyon terfisi'),
  defensiveMove: msg('Savunma'),
  quietMove: msg('Sessiz hamle'),
  endgame: msg('Oyunsonu'),
} as const;

export type PuzzleTheme = keyof typeof THEME_LABELS;
export type PuzzleThemeFilter = PuzzleTheme | 'mix';
export type PuzzleDifficulty = 'easy' | 'normal' | 'hard';

export const PUZZLE_THEMES = index.themes as PuzzleTheme[];
export const PUZZLE_COUNT = index.count;
export const themeLabel = (theme: PuzzleThemeFilter): string => t(theme === 'mix' ? 'Karışık' : THEME_LABELS[theme]);

export const DIFFICULTIES: Array<{ id: PuzzleDifficulty; label: string; offset: number }> = [
  { id: 'easy', label: msg('Kolay'), offset: -250 },
  { id: 'normal', label: msg('Normal'), offset: 0 },
  { id: 'hard', label: msg('Zor'), offset: 250 },
];

const MIN_RATING = index.firstBand;
const MAX_RATING = index.lastBand + index.bandWidth - 1;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// ---------------------------------------------------------------- veri

export function parsePuzzleRow([id, fen, moves, rating, codes]: PuzzleRow): Puzzle {
  return { id, fen, rating, moves: moves.split(' '), themes: [...codes].map((c) => PUZZLE_THEMES[parseInt(c, 36)]) };
}

const bandCache = new Map<number, Promise<Puzzle[]>>();

export function loadBand(start: number): Promise<Puzzle[]> {
  const cached = bandCache.get(start);
  if (cached) return cached;
  const request = fetch(`/puzzles/${start}.json`)
    .then((res) => {
      if (!res.ok) throw new Error(t('Bulmacalar indirilemedi ({status})', { status: res.status }));
      return res.json() as Promise<PuzzleRow[]>;
    })
    .then((rows) => rows.map(parsePuzzleRow));
  bandCache.set(start, request);
  // Başarısız istek saklanmaz; "Tekrar dene" yeniden indirir.
  request.catch(() => bandCache.delete(start));
  return request;
}

/** [lo, hi] puan aralığına değen dilimlerin başlangıçları. */
export function bandsBetween(lo: number, hi: number): number[] {
  const result: number[] = [];
  for (let b = index.firstBand; b <= index.lastBand; b += index.bandWidth) {
    if (b <= hi && b + index.bandWidth - 1 >= lo) result.push(b);
  }
  return result;
}

const ENOUGH_CHOICES = 10;

/**
 * Hedef puana yakın, görülmemiş bir bulmaca seçer. Seçenek azsa aralığı genişletir; hiç görülmemiş
 * bulmaca kalmadıysa eskilerden verir.
 */
export async function pickPuzzle(
  options: { rating: number; difficulty: PuzzleDifficulty; theme: PuzzleThemeFilter; seen: ReadonlySet<string> },
  load: (band: number) => Promise<Puzzle[]> = loadBand,
  random: () => number = Math.random
): Promise<Puzzle> {
  const offset = DIFFICULTIES.find((d) => d.id === options.difficulty)?.offset ?? 0;
  const target = clamp(options.rating + offset, MIN_RATING, MAX_RATING);
  let inTheme: Puzzle[] = [];
  let fresh: Puzzle[] = [];

  for (const width of [100, 200, 400, 800, MAX_RATING]) {
    const lo = target - width;
    const hi = target + width;
    const loaded = (await Promise.all(bandsBetween(lo, hi).map(load))).flat();
    const { theme } = options;
    inTheme = loaded.filter(
      (p) => p.rating >= lo && p.rating <= hi && (theme === 'mix' || p.themes.includes(theme))
    );
    fresh = inTheme.filter((p) => !options.seen.has(p.id));
    if (fresh.length >= ENOUGH_CHOICES) break;
  }

  const pool = fresh.length > 0 ? fresh : inTheme;
  if (pool.length === 0) throw new Error(t('Uygun bulmaca bulunamadı'));
  return pool[Math.floor(random() * pool.length)];
}

// ---------------------------------------------------------------- hamleler

export interface PuzzlePosition {
  fen: string;
  san?: string;
  from?: string;
  to?: string;
}

const splitUci = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

/** positions[k]: k hamle oynandıktan sonraki konum. */
export function puzzlePositions(puzzle: Puzzle): PuzzlePosition[] {
  const chess = new Chess(puzzle.fen);
  const positions: PuzzlePosition[] = [{ fen: chess.fen() }];
  for (const uci of puzzle.moves) {
    const move = chess.move(splitUci(uci));
    positions.push({ fen: chess.fen(), san: move.san, from: move.from, to: move.to });
  }
  return positions;
}

export type AttemptResult =
  | { kind: 'illegal' }
  | { kind: 'wrong' }
  | { kind: 'correct' }
  /** Çözümdekinden farklı ama mat eden hamle de doğrudur (Lichess kuralı). */
  | { kind: 'mate'; position: PuzzlePosition };

export function tryPuzzleMove(fen: string, expectedUci: string, uci: string): AttemptResult {
  const chess = new Chess(fen);
  try {
    const move = chess.move(splitUci(uci));
    if (move.lan === expectedUci) return { kind: 'correct' };
    if (chess.isCheckmate()) {
      return { kind: 'mate', position: { fen: chess.fen(), san: move.san, from: move.from, to: move.to } };
    }
    return { kind: 'wrong' };
  } catch {
    return { kind: 'illegal' };
  }
}

export function isPromotionMove(fen: string, from: string, to: string): boolean {
  return new Chess(fen).moves({ verbose: true }).some((m) => m.from === from && m.to === to && m.promotion);
}

// ---------------------------------------------------------------- ilerleme

export interface PuzzleProgress {
  rating: number;
  played: number;
  solved: number;
  streak: number;
  bestStreak: number;
  seen: string[];
  theme: PuzzleThemeFilter;
  difficulty: PuzzleDifficulty;
}

/** solved: hatasız çözdü, hinted: ipucuyla çözdü (puan değişmez), failed: yanlış oynadı veya çözüme baktı */
export type PuzzleOutcome = 'solved' | 'hinted' | 'failed';

export const START_RATING = 1000;
const MAX_SEEN = 5000;
const STORAGE_KEY = 'chess_review_puzzles';

export const emptyProgress = (): PuzzleProgress => ({
  rating: START_RATING,
  played: 0,
  solved: 0,
  streak: 0,
  bestStreak: 0,
  seen: [],
  theme: 'mix',
  difficulty: 'normal',
});

/** Elo formülü. İlk 20 bulmacada puan hızlı oynar, böylece gerçek seviyeye çabuk yaklaşır. */
export function ratingChange(rating: number, puzzleRating: number, outcome: PuzzleOutcome, played: number): number {
  if (outcome === 'hinted') return 0;
  const expected = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  const k = played < 20 ? 60 : 24;
  const change = Math.round(k * ((outcome === 'solved' ? 1 : 0) - expected));
  return clamp(rating + change, MIN_RATING, 3000) - rating;
}

export function applyOutcome(progress: PuzzleProgress, puzzle: Puzzle, outcome: PuzzleOutcome): PuzzleProgress {
  const streak = outcome === 'solved' ? progress.streak + 1 : outcome === 'hinted' ? progress.streak : 0;
  return {
    ...progress,
    rating: progress.rating + ratingChange(progress.rating, puzzle.rating, outcome, progress.played),
    played: progress.played + 1,
    solved: progress.solved + (outcome === 'failed' ? 0 : 1),
    streak,
    bestStreak: Math.max(progress.bestStreak, streak),
    seen: [...progress.seen.filter((id) => id !== puzzle.id), puzzle.id].slice(-MAX_SEEN),
  };
}

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** Elle bozulmuş veya eski biçimdeki kayıt ekranı çökertmesin diye her alan ayrı doğrulanır. */
export function parseProgress(raw: string | null): PuzzleProgress {
  const base = emptyProgress();
  if (!raw) return base;
  try {
    const p = JSON.parse(raw) as Partial<PuzzleProgress> | null;
    if (!p || typeof p !== 'object') return base;
    return {
      rating: count(p.rating) ? clamp(count(p.rating), MIN_RATING, 3000) : base.rating,
      played: count(p.played),
      solved: count(p.solved),
      streak: count(p.streak),
      bestStreak: count(p.bestStreak),
      seen: Array.isArray(p.seen) ? p.seen.filter((x): x is string => typeof x === 'string').slice(-MAX_SEEN) : [],
      theme: PUZZLE_THEMES.includes(p.theme as PuzzleTheme) ? (p.theme as PuzzleTheme) : 'mix',
      difficulty: DIFFICULTIES.some((d) => d.id === p.difficulty) ? p.difficulty! : 'normal',
    };
  } catch {
    return base;
  }
}

export function loadProgress(): PuzzleProgress {
  try {
    return parseProgress(getItem(STORAGE_KEY));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: PuzzleProgress): void {
  try {
    setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Gizli sekme veya dolu depolama: ilerleme yalnızca bu oturumda tutulur.
  }
}
