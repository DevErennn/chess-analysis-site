import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Chess } from 'chess.js';
import {
  ALL_SQUARES, START_FEN, buildStudyPgn, engineSupports, loadGameText, moveNumberLabel, replayGame,
  sanitizeCastling, setupFromFen, setupProblem, setupToFen, type LoadedGame, type PieceCode,
} from '../boardSetup';
import { MoveHistoryTable } from '../../components/analysis/MoveHistoryTable';
import { PlayArenaView } from '../../components/play/PlayArenaView';
import type { MoveAnalysis } from '../../types/chess';

const loaded = (text: string): LoadedGame => {
  const g = loadGameText(text);
  if ('error' in g) throw new Error(g.error);
  return g;
};
const allQueens = () => {
  const s = setupFromFen(START_FEN)!;
  s.board = Object.fromEntries(ALL_SQUARES.map((sq) => [sq, (sq[1] > '4' ? 'bQ' : 'wQ') as PieceCode]));
  return s;
};

describe('tahta kurma', () => {
  it('FEN gidiş dönüşte değişmez, eksik alanlı FEN kabul edilir', () => {
    const fen = 'r3k2r/8/8/3pP3/8/8/8/R3K2R w KQkq d6 0 24';
    expect(setupToFen(setupFromFen(fen)!)).toBe(fen);
    expect(setupToFen(setupFromFen('4k3/8/8/8/8/8/8/4K3')!)).toBe('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    expect(setupFromFen('4k3/8/8/9/8/8/8/4K3')).toBeNull();
    expect(setupFromFen('merhaba')).toBeNull();
  });

  it('kale ya da şah yerinde değilse rok hakkı yazılmaz (motoru kilitliyordu)', () => {
    expect(setupToFen(setupFromFen('4k3/8/8/8/8/8/8/4K2R w KQkq - 0 1')!)).toContain(' w K - ');
    expect(sanitizeCastling('4k3/8/8/8/8/8/8/4K3 w KQkq - 0 1')).toBe('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    expect(sanitizeCastling(START_FEN)).toBe(START_FEN);
  });

  it('oynanamayan konumların nedeni söylenir', () => {
    const problem = (fen: string) => setupProblem(setupFromFen(fen)!);
    expect(problem(START_FEN)).toBeNull();
    expect(problem('8/8/8/8/8/8/8/4K3 w')).toContain('şahı olmalı');
    expect(problem('4k3/8/8/8/8/8/8/3KK3 w')).toContain('şahı olmalı');
    expect(problem('4k2P/8/8/8/8/8/8/4K3 w')).toContain('Piyonlar');
    expect(problem('4k3/8/8/8/8/8/4R3/4K3 w')).toContain('Sırası olmayan');
    expect(problem('4k3/8/8/8/8/8/4R3/4K3 b')).toBeNull();
    expect(problem('8/8/8/8/8/8/4k3/4K3 w')).toContain('Sırası olmayan');
  });

  it('bütün tahta vezir olabilir; iki şah eklenince oynanır, motor devre dışı kalır', () => {
    const s = allQueens();
    expect(setupProblem(s)).toContain('şahı olmalı');
    s.board.a1 = 'wK';
    s.board.h8 = 'bK';
    expect(setupProblem(s)).toBeNull();
    const fen = setupToFen(s);
    expect(engineSupports(fen)).toBe(false);
    const chess = new Chess(fen);
    expect(chess.moves().length).toBeGreaterThan(0);
    chess.move(chess.moves()[0]);
  });

  it('motor sınırı: taraf başına 16 taş ve 8 piyon', () => {
    expect(engineSupports(START_FEN)).toBe(true);
    expect(engineSupports('kqqqqqqq/qqqqqqqq/8/8/8/8/QQQQQQQQ/QQQQQQQK w - - 0 1')).toBe(true);
    expect(engineSupports('7k/8/8/8/QQQQQQQ1/QQQQQQQ1/QQ6/1K6 b - - 0 1')).toBe(false);
    expect(engineSupports('4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1')).toBe(false);
  });
});

describe('PGN yükleme ve dışa aktarma', () => {
  const PGN = '[Event "Live Chess"]\n[White "Ada"]\n[Black "Can"]\n[Result "1-0"]\n[Termination "Ada won by resignation"]\n\n1. e4 {[%clk 0:09:44.9]} 1... e5 (1... c5 2. Nf3) 2. Nf3 Nc6 1-0';

  it('yorumlu, varyantlı ve çok maçlı PGN okunur', () => {
    expect(loaded(PGN).sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(loaded(`${PGN}\n\n[Event "B"]\n\n1. d4 *`).sans).toHaveLength(4);
    expect(loaded('1. e4 e5').startFen).toBe(START_FEN);
  });

  it('bozuk metin anlaşılır hata verir', () => {
    for (const bad of ['', 'merhaba', '1. e4 e5 2. Ke5', '[Event "x"]\n\n*', '8/8/8/8/8/8/8/8 w - - 0 1']) {
      expect(loadGameText(bad)).toHaveProperty('error');
    }
  });

  it('değiştirilmeyen maçın bilgileri korunur; devam edilince eski sonuç silinir', () => {
    const g = loaded(PGN);
    expect(buildStudyPgn(g.startFen, g.sans, g)).toContain('[Termination "Ada won by resignation"]');
    const more = buildStudyPgn(g.startFen, [...g.sans, 'Bb5'], g);
    expect(more).toContain('[White "Ada"]');
    expect(more).toContain('[Result "*"]');
    expect(more).not.toContain('Termination');
  });

  it('kurulan konumun PGN’i geri yüklenince aynı oyunu verir (siyah başlar)', () => {
    const start = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 7';
    const pgn = buildStudyPgn(start, ['Kd7', 'e4', 'Kd6'], null, new Date(2026, 11, 29));
    expect(pgn).toContain(`[FEN "${start}"]`);
    expect(pgn).toContain('[Date "2026.12.29"]');
    expect(pgn).toContain('7... Kd7 8. e4 Kd6 *');
    const back = loaded(pgn);
    expect([back.startFen, back.sans]).toEqual([start, ['Kd7', 'e4', 'Kd6']]);
    expect(loaded(buildStudyPgn(start, [], null)).startFen).toBe(start); // hamlesiz konum
  });

  it('mat olan oyunun sonucu yazılır', () => {
    expect(buildStudyPgn(START_FEN, ['f3', 'e5', 'g4', 'Qh4#'], null)).toContain('[Result "0-1"]');
  });
});

describe('kurulmuş konumun gösterimi', () => {
  it('hamle numaraları konumdan başlar', () => {
    const b = '4k3/8/8/8/8/8/4P3/4K3 b - - 0 7';
    expect([0, 1, 2, 3].map((i) => moveNumberLabel(b, i))).toEqual(['7... ', '8. ', '', '9. ']);
    expect([0, 1, 2].map((i) => moveNumberLabel(START_FEN, i))).toEqual(['1. ', '', '2. ']);
  });

  it('analiz listesinde siyahın ilk hamlesi siyah sütununda durur', () => {
    const chess = replayGame('4k3/8/8/8/8/8/4P3/4K3 b - - 0 7', ['Kd7', 'e4']);
    const moves = chess.history({ verbose: true }).map((m, i) => ({
      moveNumber: Number(m.before.split(' ')[5]), moveIndex: i, color: m.color, san: m.san,
      from: m.from, to: m.to, fenBefore: m.before, fenAfter: m.after,
    })) as MoveAnalysis[];
    const text = renderToString(<MoveHistoryTable moves={moves} currentStep={1} onSelectStep={() => {}} />)
      .replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(text).toContain('7. Kd7 8. e4');
  });

  it('düzenleme ve PGN araçları yalnızca çalışma modunda', () => {
    const html = (m: 'solo_study' | 'otb') =>
      renderToString(<PlayArenaView initialMode={m} onBack={() => {}} onAnalyzeGame={() => {}} />);
    expect(html('solo_study')).toContain('Tahtayı Düzenle');
    expect(html('otb')).not.toContain('Tahtayı Düzenle');
  });
});
