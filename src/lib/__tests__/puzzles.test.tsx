import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Chess } from 'chess.js';
import {
  applyOutcome,
  bandsBetween,
  emptyProgress,
  isPromotionMove,
  parseProgress,
  parsePuzzleRow,
  pickPuzzle,
  puzzlePositions,
  PUZZLE_COUNT,
  PUZZLE_THEMES,
  ratingChange,
  themeLabel,
  tryPuzzleMove,
  type Puzzle,
  type PuzzleRow,
} from '../puzzles';
import { resolveHistoryView } from '../appView';
import { PuzzlesCard } from '../../components/landing/PuzzlesCard';
import { PuzzleView } from '../../components/puzzles/PuzzleView';

const files = import.meta.glob('/public/puzzles/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const bands = new Map<number, Puzzle[]>(
  Object.entries(files).map(([f, text]) => [
    parseInt(f.split('/').pop()!, 10),
    (JSON.parse(text) as PuzzleRow[]).map(parsePuzzleRow),
  ])
);
const all = [...bands.values()].flat();
const load = async (b: number) => bands.get(b)!;

describe('bulmaca verisi', () => {
  it('dosyalar dizinle uyuşur, kimlikler benzersiz, puanlar kendi dilimindedir', () => {
    expect([...bands.keys()].sort((a, b) => a - b)).toEqual(bandsBetween(0, 9999));
    expect(all.length).toBe(PUZZLE_COUNT);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const [start, puzzles] of bands) {
      expect(puzzles.every((p) => p.rating >= start && p.rating < start + 200)).toBe(true);
    }
  });

  it('örneklenen bulmacaların hamleleri geçerli, son hamle çözene aittir', () => {
    for (const p of all.filter((_, i) => i % 60 === 0)) {
      expect(p.moves.length % 2, p.id).toBe(0);
      expect(puzzlePositions(p).length).toBe(p.moves.length + 1);
    }
  });

  it('mat temalı bulmacalar gerçekten matla biter', () => {
    for (const p of all.filter((x) => x.themes.includes('mateIn2')).filter((_, i) => i % 40 === 0)) {
      expect(new Chess(puzzlePositions(p).at(-1)!.fen).isCheckmate(), p.id).toBe(true);
      expect(p.moves.length, p.id).toBe(4);
    }
  });

  it('her temanın Türkçe adı ve yeterli bulmacası vardır', () => {
    for (const t of PUZZLE_THEMES) {
      expect(themeLabel(t)).toBeTruthy();
      expect(all.filter((p) => p.themes.includes(t)).length, t).toBeGreaterThan(200);
    }
  });
});

describe('bulmaca seçimi', () => {
  const base = { rating: 1200, difficulty: 'normal' as const, theme: 'mix' as const, seen: new Set<string>() };

  it('puana yakın seçer, zorluk hedefi kaydırır', async () => {
    const at = async (difficulty: 'easy' | 'normal' | 'hard') =>
      (await pickPuzzle({ ...base, difficulty }, load, () => 0.5)).rating;
    expect(Math.abs((await at('normal')) - 1200)).toBeLessThanOrEqual(100);
    expect(Math.abs((await at('easy')) - 950)).toBeLessThanOrEqual(100);
    expect(Math.abs((await at('hard')) - 1450)).toBeLessThanOrEqual(100);
  });

  it('görülenleri vermez, temaya uyar, uç puanlarda da çalışır', async () => {
    const seen = new Set(all.filter((p) => p.rating >= 1100 && p.rating <= 1300).map((p) => p.id));
    expect(seen.has((await pickPuzzle({ ...base, seen }, load)).id)).toBe(false);
    for (const rating of [400, 1500, 3000]) {
      for (const theme of PUZZLE_THEMES) {
        expect((await pickPuzzle({ ...base, rating, theme }, load)).themes).toContain(theme);
      }
    }
  });

  it('hepsi görüldüyse hata vermez, eskilerden verir', async () => {
    const seen = new Set(all.map((p) => p.id));
    expect(await pickPuzzle({ ...base, seen }, load)).toBeTruthy();
  });
});

describe('hamle denetimi', () => {
  // 1. Ra8# ve 1. Rb8# ikisi de mat eder
  const twoMates = '6k1/5ppp/8/8/8/8/RR3PPP/6K1 w - - 0 1';

  it('doğru, yanlış, kural dışı ve alternatif mat hamlelerini ayırır', () => {
    expect(tryPuzzleMove(twoMates, 'a2a8', 'a2a8').kind).toBe('correct');
    expect(tryPuzzleMove(twoMates, 'a2a8', 'b2b8').kind).toBe('mate');
    expect(tryPuzzleMove(twoMates, 'a2a8', 'a2a7').kind).toBe('wrong');
    expect(tryPuzzleMove(twoMates, 'a2a8', 'a2b3').kind).toBe('illegal');
  });

  it('terfide seçilen taş önemlidir', () => {
    const fen = '8/P6k/8/8/8/8/8/K7 w - - 0 1';
    expect(isPromotionMove(fen, 'a7', 'a8')).toBe(true);
    expect(isPromotionMove(fen, 'a1', 'a2')).toBe(false);
    expect(tryPuzzleMove(fen, 'a7a8n', 'a7a8n').kind).toBe('correct');
    expect(tryPuzzleMove(fen, 'a7a8n', 'a7a8q').kind).toBe('wrong');
  });
});

describe('puan ve ilerleme', () => {
  const puzzle = { id: 'x', fen: '', moves: [], rating: 1000, themes: [] } as Puzzle;

  it('çözünce artar, yanlışta düşer, ipucunda değişmez', () => {
    expect(ratingChange(1000, 1000, 'solved', 0)).toBe(30);
    expect(ratingChange(1000, 1000, 'failed', 0)).toBe(-30);
    expect(ratingChange(1000, 1000, 'hinted', 0)).toBe(0);
    expect(ratingChange(1000, 1000, 'solved', 50)).toBe(12);
    expect(ratingChange(1000, 1400, 'solved', 50)).toBeGreaterThan(20);
    expect(ratingChange(400, 400, 'failed', 0)).toBe(0);
  });

  it('seri yanlışta sıfırlanır, en iyi seri korunur', () => {
    let p = emptyProgress();
    p = applyOutcome(p, puzzle, 'solved');
    p = applyOutcome(p, { ...puzzle, id: 'y' }, 'solved');
    p = applyOutcome(p, { ...puzzle, id: 'z' }, 'failed');
    expect(p).toMatchObject({ played: 3, solved: 2, streak: 0, bestStreak: 2, seen: ['x', 'y', 'z'] });
  });

  it('bozuk kayıt ekranı çökertmez', () => {
    expect(parseProgress('{bozuk')).toEqual(emptyProgress());
    expect(parseProgress('null')).toEqual(emptyProgress());
    expect(parseProgress('{"rating":"a","seen":5,"theme":"yok","difficulty":1}')).toEqual(emptyProgress());
    const saved = applyOutcome(emptyProgress(), puzzle, 'solved');
    expect(parseProgress(JSON.stringify(saved))).toEqual(saved);
  });
});

describe('bulmaca ekranları', () => {
  it('çizilir ve tarayıcı geçmişinden açılabilir', () => {
    expect(renderToString(<PuzzlesCard onStart={() => {}} />)).toContain('Bulmaca Çöz');
    expect(renderToString(<PuzzleView onBack={() => {}} />)).toContain('Bulmaca hazırlanıyor');
    expect(resolveHistoryView('puzzles', false)).toBe('puzzles');
  });
});
