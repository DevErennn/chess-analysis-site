import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { isLichessBookMove, detectLichessOpening } from '../lichessBook';
import { detectSacrifice, CLASSIFICATION_THRESHOLDS } from '../moveClassifier';
import { selectCriticalPositions } from '../stockfishService';

const FISCHER_SPASSKY_1992_G1 =
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d6 h3 Nb8 d4 Nbd7 Nbd2 Bb7 Bc2 Re8 Nf1 Bf8 Ng3 g6 Bg5 h6 Bd2 Bg7 a4 c5 d5 c4 b4 Nh7 Be3 h5 Qd2 Rf8 Ra3 Ndf6 Rea1 Qd7 R1a2 Rfc8 Qc1 Bf8 Qa1 Qe8 Nf1 Be7 N1d2 Kg7 Nb1 Nxe4 Bxe4 f5 Bc2 Bxd5 axb5 axb5 Ra7 Kf6 Nbd2 Rxa7 Rxa7 Ra8 g4 hxg4 hxg4 Rxa7 Qxa7 f4 Bxf4 exf4 Nh4 Bf7 Qd4+ Ke6 Nf5'.split(' ');

describe('Lichess opening book', () => {
  it('treats mainline Ruy Lopez moves as book', () => {
    const sans = 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'.split(' ');
    for (let i = 0; i < sans.length; i++) expect(isLichessBookMove(sans, i)).toBe(true);
    expect(detectLichessOpening(sans)?.eco).toMatch(/^C/);
  });

  it('recognises transpositions (position based, not move-order based)', () => {
    const a = 'e4 e5 Nf3 Nc6 Bb5'.split(' ');
    const b = 'Nf3 Nc6 e4 e5 Bb5'.split(' ');
    expect(isLichessBookMove(a, 4)).toBe(true);
    expect(isLichessBookMove(b, 4)).toBe(true);
  });

  it('stops being book after the first non-theory move and does not re-enter', () => {
    const sans = 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#'.split(' ');
    expect(isLichessBookMove(sans, 0)).toBe(true);
    expect(isLichessBookMove(sans, 6)).toBe(false);
  });

  it('is book deep in the Fischer-Spassky 1992 line (beyond the old 7 plies)', () => {
    let last = -1;
    for (let i = 0; i < FISCHER_SPASSKY_1992_G1.length; i++) {
      if (isLichessBookMove(FISCHER_SPASSKY_1992_G1, i)) last = i; else break;
    }
    expect(last + 1).toBeGreaterThanOrEqual(20);
  });
});

describe('detectSacrifice (capture exchange search)', () => {
  const fenAfterPlies = (n: number) => {
    const c = new Chess();
    for (const s of FISCHER_SPASSKY_1992_G1.slice(0, n)) c.move(s);
    return c.fen();
  };

  it('flags a bishop given for a pawn (39.Bxf4 exf4)', () => {
    const fen = fenAfterPlies(76); // before 39.Bxf4
    const r = detectSacrifice(fen, 'e3', 'f4');
    expect(r.isSacrifice).toBe(true);
    expect(r.netLoss).toBeGreaterThanOrEqual(CLASSIFICATION_THRESHOLDS.BRILLIANT_MIN_MATERIAL_SACRIFICE);
  });

  it('does not flag an even rook trade (Rxa1 and the rook is simply traded)', () => {
    const trade = new Chess('6k1/8/8/8/8/8/r7/R3K3 w - - 0 1');
    expect(detectSacrifice(trade.fen(), 'a1', 'a2').isSacrifice).toBe(false);
  });

  it('does not flag a plain protected pawn push or a free capture', () => {
    const c = new Chess();
    expect(detectSacrifice(c.fen(), 'e2', 'e4').isSacrifice).toBe(false);
  });
});

describe('selectCriticalPositions', () => {
  it('always returns both positions of a flagged move so evals share one depth', () => {
    const c = new Chess();
    const fens = [c.fen()];
    for (const s of FISCHER_SPASSKY_1992_G1.slice(0, 80)) { c.move(s); fens.push(c.fen()); }
    // fake evals: flat 0.00, then white (who moved at ply 10) suddenly stands -4.00
    const evals = fens.map((_, i) => ({
      cp: i >= 11 ? -400 : 0, mate: null, score: { type: 'cp', cp: i >= 11 ? -400 : 0 },
      bestMoveUci: 'e2e4', bestMoveSan: 'e4', depth: 14, lines: [],
    })) as any;
    const crit = selectCriticalPositions(fens, evals);
    expect(crit.has(10)).toBe(true);
    expect(crit.has(11)).toBe(true);
  });
});
