import { describe, it, expect } from 'vitest';
import { getBotSearchConfig, selectBotMoveFromCandidates } from '../stockfishService';
import { BOT_PRESETS, getBotLabelForElo } from '../botProfiles';
import type { MultiPvCandidate } from '../../types/chess';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const MOCK_CANDIDATES: MultiPvCandidate[] = [
  { multipv: 1, cp: 30, mate: null, bestMoveUci: 'e2e4', bestMoveSan: 'e4', depth: 10, pv: 'e2e4' },
  { multipv: 2, cp: 25, mate: null, bestMoveUci: 'd2d4', bestMoveSan: 'd4', depth: 10, pv: 'd2d4' },
  { multipv: 3, cp: 15, mate: null, bestMoveUci: 'g1f3', bestMoveSan: 'Nf3', depth: 10, pv: 'g1f3' },
];

describe('botPlay & ELO calibration', () => {
  it('scales search depth and blunder rate monotonically from 100 ELO to 3200 ELO', () => {
    const rookie = getBotSearchConfig(100);
    const club = getBotSearchConfig(1200);
    const gm = getBotSearchConfig(2800);
    const magnus = getBotSearchConfig(3200);

    expect(rookie.depth).toBeLessThan(club.depth);
    expect(club.depth).toBeLessThan(gm.depth);
    expect(gm.depth).toBeLessThanOrEqual(magnus.depth);
    expect(rookie.blunderRate).toBeGreaterThan(club.blunderRate);
    expect(magnus.blunderRate).toBe(0);
    expect(magnus.multiPv).toBe(1);
  });

  it('always selects the top engine move at 3200 ELO', () => {
    const move = selectBotMoveFromCandidates(START_FEN, MOCK_CANDIDATES, 3200, () => 0.99);
    expect(move).toEqual({ uci: 'e2e4', from: 'e2', to: 'e4', promotion: undefined });
  });

  it('allows suboptimal legal moves at 100 ELO when blunder roll triggers', () => {
    const move = selectBotMoveFromCandidates(START_FEN, MOCK_CANDIDATES, 100, () => 0.01);
    expect(move).not.toBeNull();
    expect(move?.from.length).toBe(2);
    expect(move?.to.length).toBe(2);
  });

  it('provides presets from 100 ELO up to 3200 ELO Magnus Carlsen', () => {
    expect(BOT_PRESETS[0].elo).toBe(100);
    expect(BOT_PRESETS[BOT_PRESETS.length - 1].elo).toBe(3200);
    expect(getBotLabelForElo(3200)).toContain('Magnus Carlsen');
    expect(getBotLabelForElo(1500)).toContain('1500 ELO');
  });
});
