import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Chess } from 'chess.js';
import {
  ENGINE_PROFILES,
  DEFAULT_PROFILE_ID,
  estimateAnalysisSeconds,
  formatEstimate,
} from '../engineProfiles';
import { selectCriticalPositions } from '../stockfishService';
import { classifyMove } from '../moveClassifier';
import { AnalysisControls } from '../../components/analysis/AnalysisControls';
import type { EngineEvaluation } from '../../types/chess';

const profiles = Object.values(ENGINE_PROFILES);

describe('analiz modları gerçekten farklı çalışır', () => {
  it('her mod benzersiz bir (tarama, doğrulama, aday hamle) ayarına sahiptir', () => {
    const keys = profiles.map((p) => `${p.firstPassDepth}/${p.refineDepth}/${p.multiPv}/${p.criticalSwing}`);
    expect(new Set(keys).size).toBe(profiles.length);
  });

  it('FAST doğrulama yapmaz ve en hızlı moddur', () => {
    const fast = ENGINE_PROFILES['fast-scan'];
    expect(fast.refineDepth).toBe(0);
    const t = (id: keyof typeof ENGINE_PROFILES) => estimateAnalysisSeconds(ENGINE_PROFILES[id], 80);
    expect(t('fast-scan')).toBeLessThan(t('stockfish-16'));
  });

  it('REGRESYON: FAST, NORMAL veya TAKTİKSEL moddan daha derin doğrulama yapmaz', () => {
    // Eski kodda FAST (14) -> refineDepth 20 idi; NORMAL (18) ve TAKTİKSEL (16) ise daha sığdı.
    const fast = ENGINE_PROFILES['fast-scan'];
    for (const p of profiles.filter((x) => x.id !== 'fast-scan')) {
      expect(fast.refineDepth).toBeLessThan(p.refineDepth);
    }
  });

  it('DEEP en derin doğrulamayı yapar ve toplamda en yavaştır', () => {
    const deep = ENGINE_PROFILES['master-deep'];
    for (const p of profiles.filter((x) => x.id !== 'master-deep')) {
      expect(deep.refineDepth).toBeGreaterThanOrEqual(p.refineDepth);
      expect(estimateAnalysisSeconds(deep, 80)).toBeGreaterThan(estimateAnalysisSeconds(p, 80));
    }
  });

  it('süre tahmini okunabilir biçimde yazılır', () => {
    expect(formatEstimate(18)).toMatch(/sn$/);
    expect(formatEstimate(200)).toMatch(/dk$/);
  });

  it('TAKTİKSEL mod, NORMAL moddan daha çok hamleyi derin taramaya alır', () => {
    // Her hamlede ~1.0 win% kayıp: NORMAL (eşik 1.5) almaz, TAKTİKSEL (eşik 0.7) alır.
    const game = new Chess();
    const sans = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'];
    const fens = [game.fen()];
    const moves: Array<{ from: string; to: string }> = [];
    for (const s of sans) {
      const m = game.move(s);
      moves.push({ from: m.from, to: m.to });
      fens.push(game.fen());
    }
    const cps = [20, 5, 25, 10, 30, 15, 35];
    const evals: EngineEvaluation[] = fens.map((_, i) => ({
      cp: cps[i], bestMoveUci: 'e2e4', depth: 14,
      lines: [
        { multipv: 1, cp: cps[i], bestMoveUci: 'e2e4', bestMoveSan: 'e4', depth: 14, pv: 'e2e4' },
        { multipv: 2, cp: cps[i] - 10, bestMoveUci: 'd2d4', bestMoveSan: 'd4', depth: 14, pv: 'd2d4' },
      ],
    }));
    const normal = ENGINE_PROFILES['stockfish-16'];
    const tactical = ENGINE_PROFILES['tactical-depth'];
    const nSet = selectCriticalPositions(fens, evals, moves, { swing: normal.criticalSwing, gap: normal.criticalGap });
    const tSet = selectCriticalPositions(fens, evals, moves, { swing: tactical.criticalSwing, gap: tactical.criticalGap });
    expect(tSet.size).toBeGreaterThan(nSet.size);
  });
});

describe('derin doğrulaması olmayan modda Parlak (!!) verilmez', () => {
  it('provisional=true iken brilliant -> best olur ve açıklama da buna uyar', () => {
    // Morphy Opera Game: 16.Qb8+!!
    const fenBefore = '1r1qkb1r/p2n1ppp/4b3/8/4P3/1Q6/PPP2PPP/2KR1BNR w k - 2 16';
    const c = new Chess(fenBefore);
    c.move('Qb8+');
    const mk = (cp: number | undefined, mate: number | null, best: string): EngineEvaluation => ({
      cp, mate, score: mate !== null ? { type: 'mate', mateIn: mate } : { type: 'cp', cp: cp ?? 0 },
      bestMoveUci: best, bestMoveSan: '', depth: 20,
    });
    const before = mk(400, 2, 'b3b8');
    const after = mk(undefined, 1, 'd7b8');
    const real = classifyMove('Qb8+', 'b3', 'b8', 'w', fenBefore, c.fen(), before, after, 30, []);
    const prov = classifyMove('Qb8+', 'b3', 'b8', 'w', fenBefore, c.fen(), before, after, 30, [], { provisional: true });
    expect(real.classification).toBe('brilliant');
    expect(prov.classification).toBe('best');
    expect(prov.comment).not.toMatch(/feda/i);
  });
});

describe('AnalysisControls arayüzü', () => {
  const render = (profileId: 'fast-scan' | 'stockfish-16' | 'tactical-depth' | 'master-deep' = 'stockfish-16') =>
    renderToString(
      <AnalysisControls
        currentStep={0}
        totalSteps={80}
        isPlaying={false}
        isAnalyzing={false}
        analysisProgress={0}
        profileId={profileId}
        onFirst={() => {}} onPrev={() => {}} onNext={() => {}} onLast={() => {}}
        onTogglePlay={() => {}} onFlipBoard={() => {}} onStartAnalysis={() => {}} onStopAnalysis={() => {}}
        onChangeProfile={() => {}}
      />
    );

  it('4 modu da gösterir', () => {
    const html = render();
    for (const name of ['FAST', 'NORMAL', 'TAKTİKSEL', 'DEEP']) expect(html).toContain(name);
  });

  it('ayrı "Derinlik" açılır listesi kalmamıştır', () => {
    const html = render();
    expect(html).not.toContain('<select');
    expect(html).not.toMatch(/Derinlik:/);
  });

  it('FAST seçiliyken Parlak uyarısı görünür, NORMAL seçiliyken görünmez', () => {
    expect(render('fast-scan')).toContain('Parlak (!!) hamle verilmez');
    expect(render('stockfish-16')).not.toContain('Parlak (!!) hamle verilmez');
  });

  it('varsayılan mod NORMAL', () => {
    expect(DEFAULT_PROFILE_ID).toBe('stockfish-16');
  });
});
