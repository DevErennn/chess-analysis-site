import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { isBookMove, detectOpening, FEATURED_OPENINGS } from '../openingExplorer';
import { classifyMove } from '../moveClassifier';

describe('openingExplorer & book move detection', () => {
  it('marks every move of Danish Gambit Accepted as a book move', () => {
    const danishMoves = ['e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Bc4', 'cxb2', 'Bxb2'];
    for (let i = 0; i < danishMoves.length; i++) {
      expect(isBookMove(danishMoves, i)).toBe(true);
    }

    const detected = detectOpening(danishMoves);
    expect(detected).not.toBeNull();
    expect(detected?.eco).toBe('C21');
    expect(detected?.name).toContain('Danish Gambit');
  });

  it('classifies Danish Gambit 3. c3 as book even with typical gambit eval drop', () => {
    const chess = new Chess();
    const played = ['e4', 'e5', 'd4', 'exd4'];
    for (const san of played) chess.move(san);

    const fenBefore = chess.fen();
    const move = chess.move('c3');
    const fenAfter = chess.fen();

    const res = classifyMove(
      move.san,
      move.from,
      move.to,
      'w',
      fenBefore,
      fenAfter,
      { cp: 0, mate: null, depth: 14, bestMoveUci: 'd1d4', bestMoveSan: 'Qxd4', pv: 'd1d4' },
      { cp: -65, mate: null, depth: 14, bestMoveUci: 'd4c3', bestMoveSan: 'dxc3', pv: 'd4c3' },
      4,
      [...played, 'c3']
    );

    expect(res.classification).toBe('book');
    expect(res.isBook).toBe(true);
  });

  it('marks every move of all FEATURED_OPENINGS and their variants as valid SAN and book moves', () => {
    for (const opening of FEATURED_OPENINGS) {
      expect(opening.variants.length).toBeGreaterThan(0);
      for (const variant of opening.variants) {
        const chess = new Chess();
        for (let i = 0; i < variant.moves.length; i++) {
          const move = chess.move(variant.moves[i]);
          expect(move).not.toBeNull();
          expect(isBookMove(variant.moves, i)).toBe(true);
        }
      }
    }
  });
});
