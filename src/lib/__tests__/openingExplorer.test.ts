import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { isBookMove, detectOpening, FEATURED_OPENINGS } from '../openingExplorer';
import { classifyMove } from '../moveClassifier';
import { detectLichessOpening, isLichessBookMove, isNamedBookPosition } from '../lichessBook';
import { MORE_FEATURED_OPENINGS } from '../../data/featuredOpenings';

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

  it('ek açılışların ECO kodları ve adları Lichess tablosuyla uyuşur, kimlikler benzersizdir', () => {
    for (const v of MORE_FEATURED_OPENINGS.flatMap((o) => o.variants)) {
      const found = detectLichessOpening(v.moves);
      expect(`${v.id} ${found?.eco}`).toBe(`${v.id} ${v.eco}`);
      expect(found?.name.split(':')[0]).toBe(v.name.split(':')[0]);
    }
    const ids = FEATURED_OPENINGS.map((o) => o.id);
    const variantIds = FEATURED_OPENINGS.flatMap((o) => o.variants.map((v) => v.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(variantIds).size).toBe(variantIds.length);
    expect(FEATURED_OPENINGS.length).toBeGreaterThanOrEqual(20);
  });

  it('isimli varyant bittikten sonra da yaygın devam yolları kitap sayılır', () => {
    // Londra Sistemi: isimli satırlardan sonra gelen çok oynanan kurulum hamleleri
    const sans = 'd4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6 Nbd2'.split(' ');
    let last = -1;
    while (last + 1 < sans.length && isLichessBookMove(sans, last + 1)) last++;
    expect(last + 1).toBeGreaterThanOrEqual(12);
    expect(isNamedBookPosition(sans, last)).toBe(false);
  });

  it('isimsiz ama yaygın bir hamle belirgin kayıp yaşatıyorsa kitap sayılmaz', () => {
    const sans = 'd4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6 Nbd2'.split(' ');
    const idx = sans.findIndex((_, i) => isLichessBookMove(sans, i) && !isNamedBookPosition(sans, i));
    expect(idx).toBeGreaterThan(0);
    const chess = new Chess();
    for (const san of sans.slice(0, idx)) chess.move(san);
    const fenBefore = chess.fen();
    const m = chess.move(sans[idx]);
    const sign = m.color === 'w' ? 1 : -1;
    const run = (cpAfter: number) =>
      classifyMove(
        m.san, m.from, m.to, m.color, fenBefore, chess.fen(),
        { cp: 0, mate: null, depth: 14, bestMoveUci: 'a2a3', bestMoveSan: 'a3', pv: 'a2a3' },
        { cp: cpAfter * sign, mate: null, depth: 14, bestMoveUci: 'a2a3', bestMoveSan: 'a3', pv: 'a2a3' },
        idx, sans.slice(0, idx + 1)
      ).classification;
    expect(run(-15)).toBe('book');
    expect(run(-90)).not.toBe('book');
  });
});
