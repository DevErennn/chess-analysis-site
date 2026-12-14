import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  normalizeScore, formatScoreLabel, whiteBarPercent, whoIsAhead, summarizeMoveScore, shortMoveEval,
} from '../evalDisplay';
import { EvalBar } from '../../components/analysis/EvalBar';
import { MoveScoreStrip } from '../../components/analysis/MoveScoreStrip';
import { MoveHistoryTable } from '../../components/analysis/MoveHistoryTable';
import type { MoveAnalysis } from '../../types/chess';

const move = (over: Partial<MoveAnalysis> = {}): MoveAnalysis => ({
  moveNumber: 1, moveIndex: 0, color: 'w', san: 'e4', from: 'e2', to: 'e4',
  fenBefore: '', fenAfter: '', evalBefore: 120, evalAfter: 30,
  classification: 'mistake', winChanceBefore: 62, winChanceAfter: 52, winChanceLoss: 10,
  accuracy: 71, cpl: 90, ...over,
} as MoveAnalysis);

describe('puan biçimlendirme', () => {
  it('centipawn değerlerini işaretli yazar', () => {
    expect(formatScoreLabel({ mate: null, cp: 134 })).toBe('+1.3');
    expect(formatScoreLabel({ mate: null, cp: -250 })).toBe('−2.5');
    expect(formatScoreLabel({ mate: null, cp: 2 })).toBe('0.0');
  });
  it('mat etiketleri tarafı gösterir', () => {
    expect(formatScoreLabel({ mate: 3, cp: 10000 })).toBe('M3');
    expect(formatScoreLabel({ mate: -2, cp: -10000 })).toBe('−M2');
  });
  it('veri yoksa null döner (sahte 0.0 üretmez)', () => {
    expect(normalizeScore({})).toBeNull();
    expect(normalizeScore(undefined)).toBeNull();
  });
  it('mat, cp verisinin önüne geçer', () => {
    expect(normalizeScore({ cp: 50, mate: 2 })).toEqual({ mate: 2, cp: 10000 });
  });
  it('çubuk yüzdeleri doğru', () => {
    expect(whiteBarPercent({ mate: null, cp: 0 })).toBeCloseTo(50, 5);
    expect(whiteBarPercent({ mate: null, cp: 300 })).toBeGreaterThan(60);
    expect(whiteBarPercent({ mate: null, cp: -300 })).toBeLessThan(40);
    expect(whiteBarPercent({ mate: 1, cp: 10000 })).toBe(100);
    expect(whiteBarPercent({ mate: -1, cp: -10000 })).toBe(0);
  });
  it('öndeki taraf', () => {
    expect(whoIsAhead({ mate: null, cp: 5 })).toBe('equal');
    expect(whoIsAhead({ mate: null, cp: -80 })).toBe('b');
    expect(whoIsAhead({ mate: -3, cp: -10000 })).toBe('b');
  });
});

describe('hamle özeti', () => {
  it('Beyaz için kayıp negatif görünür', () => {
    const s = summarizeMoveScore(move())!;
    expect(s.beforeLabel).toBe('+1.2');
    expect(s.afterLabel).toBe('+0.3');
    expect(s.deltaLabel).toBe('−0.9');
    expect(s.tone).toBe('neutral');
  });
  it('Siyah için değişim, Siyah bakışıyla hesaplanır', () => {
    // Siyah hamlesi: puan -50 -> +100 (Beyaz lehine) = Siyah 1.5 piyon kaybetti
    const s = summarizeMoveScore(move({ color: 'b', evalBefore: -50, evalAfter: 100, winChanceLoss: 20 }))!;
    expect(s.deltaLabel).toBe('−1.5');
    expect(s.tone).toBe('bad');
  });
  it('mat varken sayısal değişim göstermez', () => {
    const s = summarizeMoveScore(move({ mateAfter: -2, evalAfter: -10000 }))!;
    expect(s.afterLabel).toBe('−M2');
    expect(s.deltaLabel).toBeNull();
  });
  it('analiz edilmemiş hamlede null', () => {
    expect(summarizeMoveScore(move({ evalAfter: undefined, evalBefore: undefined }))).toBeNull();
    expect(shortMoveEval(undefined)).toBeNull();
  });
});

describe('arayüz bileşenleri', () => {
  it('EvalBar analiz yokken "—" gösterir, 0.0 göstermez', () => {
    const html = renderToString(<EvalBar hasEval={false} />);
    expect(html).toContain('—');
    expect(html).not.toContain('0.0');
  });
  it('EvalBar puanı ve öndeki tarafı gösterir', () => {
    const html = renderToString(<EvalBar cp={150} />);
    expect(html).toContain('+1.5');
    expect(html).toContain('Beyaz önde');
  });
  it('EvalBar mat verilmişse 1-0 / 0-1 yazar', () => {
    expect(renderToString(<EvalBar mate={1} isCheckmate />)).toContain('1-0');
    expect(renderToString(<EvalBar mate={-1} isCheckmate />)).toContain('0-1');
  });
  it('EvalBar siyah öndeyse etiket siyah bölgede ve Siyah önde yazar', () => {
    const html = renderToString(<EvalBar cp={-400} />);
    expect(html).toContain('−4.0');
    expect(html).toContain('Siyah önde');
  });
  it('MoveScoreStrip puan, değişim, CPL ve doğruluğu gösterir', () => {
    const html = renderToString(<MoveScoreStrip move={move()} />);
    expect(html).toContain('+0.3');
    expect(html).toContain('−0.9');
    expect(html).toContain('CPL');
    expect(html).toContain('Doğruluk');
  });
  it('MoveScoreStrip analiz yoksa hiçbir şey çizmez', () => {
    expect(renderToString(<MoveScoreStrip move={move({ evalAfter: undefined, evalBefore: undefined })} />)).toBe('');
  });
  it('MoveHistoryTable her hamlenin yanında puanı gösterir', () => {
    const html = renderToString(
      <MoveHistoryTable moves={[move(), move({ color: 'b', san: 'e5', evalBefore: 30, evalAfter: 20 })]} currentStep={1} onSelectStep={() => {}} />
    );
    expect(html).toContain('+0.3');
    expect(html).toContain('+0.2');
  });
});
