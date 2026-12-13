import { describe, it, expect } from 'vitest';
import { classifyMove } from '../moveClassifier';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ev = (cp: number, mate: number | null = null, best = 'e2e4') =>
  ({
    cp, mate, score: mate !== null ? { type: 'mate', mateIn: mate } : { type: 'cp', cp },
    depth: 14, bestMoveUci: best, bestMoveSan: 'e4', lines: [],
  }) as never;

// white plays the poor 1.a3 (best was e4); book detection is off for moveIndex far away
const run = (before: never, after: never, prevOpponentLoss?: number) =>
  classifyMove('a3', 'a2', 'a3', 'w', START, START, before, after, 40, [], { prevOpponentLoss });

describe('Miss (Kaçırılan hamle)', () => {
  it('opponent just erred and we throw the chance away without losing -> miss', () => {
    const r = run(ev(300), ev(20), 15);
    expect(r.classification).toBe('miss');
  });

  it('a smaller (inaccuracy-sized) slip right after an opponent error is also a miss', () => {
    expect(run(ev(300), ev(200), 15).classification).toBe('miss');
    expect(run(ev(300), ev(200), 0).classification).toBe('inaccuracy');
  });

  it('the same drop without an opponent mistake before it stays a Blunder', () => {
    const r = run(ev(300), ev(20), 0);
    expect(r.classification).toBe('blunder');
  });

  it('missing a forced mate but staying clearly better -> miss', () => {
    const r = run(ev(9990, 3), ev(250), 0);
    expect(r.classification).toBe('miss');
  });

  it('missing a forced mate and dropping to equal stays a Blunder', () => {
    const r = run(ev(9990, 3), ev(0), 0);
    expect(r.classification).toBe('blunder');
  });

  it('turning a good position into a clearly lost one is NOT a miss', () => {
    const r = run(ev(300), ev(-400), 15);
    expect(r.classification).toBe('blunder');
  });
});
