import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { explainMove } from '../moveExplainer';
import { classifyMove } from '../moveClassifier';
import type { EngineEvaluation } from '../../types/chess';

function fenAfterMoves(sans: string[]): string {
  const c = new Chess();
  sans.forEach((s) => c.move(s));
  return c.fen();
}

const ev = (cp: number, bestMoveUci: string, extra: Partial<EngineEvaluation> = {}): EngineEvaluation => ({
  cp,
  bestMoveUci,
  depth: 18,
  ...extra,
});

describe('explainMove', () => {
  it('piyon kaybettiren hamlede taşın korumasız kaldığını söyler', () => {
    // 1.e4 e5 2.Nf3 Nc6 3.Nxe5? Nxe5 -> at karşılıksız kaybediliyor
    const fenBefore = fenAfterMoves(['e4', 'e5', 'Nf3', 'Nc6']);
    const text = explainMove({
      from: 'f3', to: 'e5', color: 'w', fenBefore,
      evalBefore: ev(30, 'f1b5'),
      evalAfter: ev(-250, 'c6e5'),
      classification: 'blunder',
      winBefore: 53, winAfter: 27, winLoss: 26,
    });
    expect(text).toMatch(/e5/);
    expect(text).toMatch(/Nxe5|korumasız|yetersiz/);
    expect(text).toMatch(/Bb5/); // daha iyi hamle
    console.log('BLUNDER ->', text);
  });

  it('rakibe mat imkânı veren hamleyi açıkça belirtir', () => {
    // 1.f3 e5 2.g4?? Qh4#
    const fenBefore = fenAfterMoves(['f3', 'e5']);
    const text = explainMove({
      from: 'g2', to: 'g4', color: 'w', fenBefore,
      evalBefore: ev(-20, 'e2e4'),
      evalAfter: ev(0, 'd8h4', { mate: -1, score: { type: 'mate', mateIn: -1 } }),
      classification: 'blunder',
      winBefore: 48, winAfter: 0, winLoss: 48,
    });
    expect(text).toMatch(/mat/);
    console.log('MATE ->', text);
  });

  it('kaçırılan bedava taşı anlatır', () => {
    // Beyaz Bxf7+ yerine sakin oynuyor: 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6?? 4.Qxf7#
    const fenBefore = fenAfterMoves(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6']);
    const text = explainMove({
      from: 'd2', to: 'd3', color: 'w', fenBefore,
      evalBefore: ev(9999, 'h5f7', { mate: 1, score: { type: 'mate', mateIn: 1 } }),
      evalAfter: ev(150, 'f6h5'),
      classification: 'miss',
      winBefore: 100, winAfter: 70, winLoss: 30, prevOpponentLoss: 40,
    });
    expect(text).toMatch(/mat/);
    expect(text).toMatch(/Qxf7#/);
    console.log('MISS ->', text);
  });

  it('en iyi hamle için amacını anlatır', () => {
    const fenBefore = fenAfterMoves(['e4', 'e5']);
    const text = explainMove({
      from: 'g1', to: 'f3', color: 'w', fenBefore,
      evalBefore: ev(30, 'g1f3'), evalAfter: ev(30, 'b8c6'),
      classification: 'best', winBefore: 53, winAfter: 53, winLoss: 0,
    });
    expect(text.length).toBeGreaterThan(20);
    console.log('BEST ->', text);
  });

  it('küçük hatada genel nedeni ve alternatifi yazar', () => {
    const fenBefore = fenAfterMoves(['e4', 'e5', 'Nf3', 'Nc6']);
    const text = explainMove({
      from: 'a2', to: 'a3', color: 'w', fenBefore,
      evalBefore: ev(35, 'f1b5'), evalAfter: ev(5, 'g8f6'),
      classification: 'inaccuracy', winBefore: 54, winAfter: 50.5, winLoss: 3.5,
    });
    expect(text).toMatch(/Bb5/);
    console.log('INACC ->', text);
  });

  it('classifyMove artık sabit cümle yerine özel açıklama döndürür', () => {
    const fenBefore = fenAfterMoves(['e4', 'e5', 'Nf3', 'Nc6']);
    const c = new Chess(fenBefore);
    c.move('Nxe5');
    const r = classifyMove(
      'Nxe5', 'f3', 'e5', 'w', fenBefore, c.fen(),
      ev(30, 'f1b5'), ev(-250, 'c6e5'), 4, ['e4', 'e5', 'Nf3', 'Nc6', 'Nxe5']
    );
    expect(r.comment).not.toBe('Pozisyonel veya taktiksel hata, daha iyi bir devam yolu vardı.');
    expect(r.comment).toMatch(/e5/);
    console.log('CLASSIFY ->', r.classification, r.comment);
  });
});
