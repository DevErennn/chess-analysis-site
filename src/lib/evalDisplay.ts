import type { EngineScore, MoveAnalysis } from '../types/chess';

/**
 * Değerlendirme puanlarını (centipawn / mat) ekranda göstermek için ortak yardımcılar.
 * Tüm puanlar BEYAZ bakış açısındadır: + Beyaz lehine, − Siyah lehine.
 */

export interface ScoreInput {
  score?: EngineScore;
  cp?: number;
  mate?: number | null;
}

export interface NormalizedScore {
  /** Mat varsa kaç hamlede (Beyaz bakışı: + Beyaz mat eder, − Siyah mat eder), yoksa null. */
  mate: number | null;
  /** Centipawn (mat varsa yaklaşık bir değer). */
  cp: number;
}

/** Motor çıktısını tek biçime getirir. Hiç veri yoksa null döner (henüz analiz edilmemiş). */
export function normalizeScore(input: ScoreInput | undefined | null): NormalizedScore | null {
  if (!input) return null;
  if (input.score) {
    return input.score.type === 'mate'
      ? { mate: input.score.mateIn, cp: input.score.mateIn > 0 ? 10000 : -10000 }
      : { mate: null, cp: input.score.cp };
  }
  if (input.mate !== null && input.mate !== undefined && input.mate !== 0) {
    return { mate: input.mate, cp: input.mate > 0 ? 10000 : -10000 };
  }
  if (input.cp !== undefined && input.cp !== null) return { mate: null, cp: input.cp };
  return null;
}

/** "+0.3", "−1.2", "0.0", "M3", "−M3" */
export function formatScoreLabel(s: NormalizedScore): string {
  if (s.mate !== null) return `${s.mate < 0 ? '−' : ''}M${Math.abs(s.mate)}`;
  const pawns = s.cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : '−'}${Math.abs(pawns).toFixed(1)}`;
}

/** Çubukta Beyaz'ın payı (0-100). Lichess/Stockfish'in kullandığı lojistik eğri. */
export function whiteBarPercent(s: NormalizedScore): number {
  if (s.mate !== null) return s.mate > 0 ? 100 : 0;
  const clamped = Math.max(-2500, Math.min(2500, s.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/** Öne geçen taraf. ±0.15 piyon altı "eşit" sayılır. */
export function whoIsAhead(s: NormalizedScore): 'w' | 'b' | 'equal' {
  if (s.mate !== null) return s.mate > 0 ? 'w' : 'b';
  if (Math.abs(s.cp) < 15) return 'equal';
  return s.cp > 0 ? 'w' : 'b';
}

export type ScoreTone = 'good' | 'neutral' | 'bad';

export interface MoveScoreSummary {
  beforeLabel: string | null;
  afterLabel: string;
  after: NormalizedScore;
  ahead: 'w' | 'b' | 'equal';
  /** Hamleyi yapanın bakış açısıyla puan değişimi (piyon). Mat varsa null. */
  deltaPawns: number | null;
  deltaLabel: string | null;
  /** Hamleyi yapanın ham centipawn kaybı (en iyi hamlede 0). */
  cpl: number | null;
  winBefore: number | null;
  winAfter: number | null;
  accuracy: number | null;
  tone: ScoreTone;
}

/** Hamle satırı için özet. Hamle henüz analiz edilmediyse null. */
export function summarizeMoveScore(move: MoveAnalysis | undefined | null): MoveScoreSummary | null {
  if (!move) return null;
  const after = normalizeScore({ score: move.scoreAfter, cp: move.evalAfter, mate: move.mateAfter });
  if (!after) return null;
  const before = normalizeScore({ score: move.scoreBefore, cp: move.evalBefore, mate: move.mateBefore });

  let deltaPawns: number | null = null;
  let deltaLabel: string | null = null;
  if (before && before.mate === null && after.mate === null) {
    const sign = move.color === 'w' ? 1 : -1;
    deltaPawns = ((after.cp - before.cp) * sign) / 100;
    const abs = Math.abs(deltaPawns);
    deltaLabel = abs < 0.05 ? '0.0' : `${deltaPawns > 0 ? '+' : '−'}${abs.toFixed(1)}`;
  }

  const loss = move.winChanceLoss;
  const tone: ScoreTone =
    loss === undefined ? 'neutral' : loss <= 2 ? 'good' : loss <= 10 ? 'neutral' : 'bad';

  const pct = (v: number | undefined) => (v === undefined ? null : Math.round(v));

  return {
    beforeLabel: before ? formatScoreLabel(before) : null,
    afterLabel: formatScoreLabel(after),
    after,
    ahead: whoIsAhead(after),
    deltaPawns,
    deltaLabel,
    cpl: move.cpl === undefined ? null : Math.round(move.cpl),
    winBefore: pct(move.winChanceBefore),
    winAfter: pct(move.winChanceAfter),
    accuracy: pct(move.accuracy),
    tone,
  };
}

/** Hamle listesinde SAN'ın yanında gösterilecek kısa puan ("+0.3"); analiz yoksa null. */
export function shortMoveEval(move: MoveAnalysis | undefined | null): string | null {
  const s = summarizeMoveScore(move);
  return s ? s.afterLabel : null;
}
