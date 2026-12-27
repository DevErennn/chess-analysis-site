import React from 'react';
import type { MoveAnalysis } from '../../types/chess';
import { summarizeMoveScore } from '../../lib/evalDisplay';
import { t, pct } from '../../i18n';

interface MoveScoreStripProps {
  move: MoveAnalysis | undefined | null;
  className?: string;
}

const TONE_CLASS = {
  good: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  neutral: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  bad: 'text-red-300 bg-red-500/10 border-red-500/30',
} as const;

/**
 * Oynanan hamlenin değerlendirme puanını gösterir:
 *   [ +0.3 ]  +1.2 → +0.3   ▼ −0.9   Kazanma %58 → %53   Doğruluk %87
 * Puanlar Beyaz bakış açısıyladır (+ Beyaz lehine). Değişim (▲/▼) hamleyi yapanın bakışıyladır.
 */
export const MoveScoreStrip: React.FC<MoveScoreStripProps> = ({ move, className = '' }) => {
  const s = summarizeMoveScore(move);
  if (!move || !s) return null;

  const chipSide =
    s.ahead === 'w'
      ? 'bg-[#f1f1f1] text-gray-900 border-gray-300'
      : s.ahead === 'b'
      ? 'bg-[#1b1a17] text-gray-100 border-gray-600'
      : 'bg-chess-surface text-gray-200 border-chess-border';

  const arrow = s.deltaPawns === null ? '' : s.deltaPawns > 0.04 ? '▲' : s.deltaPawns < -0.04 ? '▼' : '■';

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 text-[11px] ${className}`}
      aria-label={t('Hamle değerlendirme puanı')}
    >
      <span
        className={`px-2 py-0.5 rounded-md border font-mono font-black text-xs ${chipSide}`}
        title={t('Hamle sonrası değerlendirme (Beyaz bakışı: + Beyaz önde, − Siyah önde)')}
      >
        {s.afterLabel}
      </span>

      {s.beforeLabel && s.beforeLabel !== s.afterLabel && (
        <span className="font-mono text-gray-400" title={t('Hamleden önce → sonra')}>
          {s.beforeLabel} → {s.afterLabel}
        </span>
      )}

      {s.deltaLabel !== null && (
        <span
          className={`px-1.5 py-0.5 rounded border font-mono font-bold ${TONE_CLASS[s.tone]}`}
          title={t('Bu hamlenin hamleyi yapan taraf için değişimi (piyon)') +
            (s.cpl !== null ? ` · ${t('Centipawn kaybı: {cpl}', { cpl: s.cpl })}` : '')}
        >
          {arrow} {s.deltaLabel}
        </span>
      )}

      {s.cpl !== null && s.cpl > 0 && (
        <span className="font-mono text-gray-500" title={t('Centipawn kaybı (CPL)')}>
          CPL {s.cpl}
        </span>
      )}

      {s.winBefore !== null && s.winAfter !== null && (
        <span className="text-gray-400" title={t('Hamleyi yapanın kazanma şansı')}>
          {t('Kazanma {before} → {after}', { before: pct(s.winBefore), after: pct(s.winAfter) })}
        </span>
      )}

      {s.accuracy !== null && (
        <span className="text-gray-400" title={t('Bu hamlenin doğruluğu')}>
          {t('Doğruluk {pct}', { pct: pct(s.accuracy) })}
        </span>
      )}
    </div>
  );
};
