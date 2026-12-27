import React from 'react';
import { Share2 } from 'lucide-react';
import type { MoveAnalysis } from '../../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { MoveScoreStrip } from './MoveScoreStrip';
import { t } from '../../i18n';

interface MoveInsightCardProps {
  move: MoveAnalysis;
  onShare: () => void;
}

/**
 * Seçili hamlenin rozeti, puanı ve açıklaması. Yüksekliği metne göre uzar ve kaydırılabilir panelde
 * durur; sabit yükseklikli tahta sütununa konursa uzun açıklamaların sonu kesilir.
 */
export const MoveInsightCard: React.FC<MoveInsightCardProps> = ({ move, onShare }) => {
  const tone =
    move.classification === 'brilliant'
      ? 'bg-cyan-950/40 border-cyan-400/50'
      : move.classification === 'blunder'
      ? 'bg-red-950/20 border-red-500/40'
      : 'bg-chess-card border-chess-border';

  return (
    <section
      data-testid="move-insight"
      aria-label={t('Hamle açıklaması')}
      className={`w-full p-3.5 rounded-xl border shadow-md space-y-2.5 ${tone}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-bold text-base text-white">
          {move.moveNumber}
          {move.color === 'w' ? '.' : '...'} {move.san}
        </span>
        {move.classification && <ClassificationBadge classification={move.classification} size="md" />}
        <button
          type="button"
          onClick={onShare}
          className="ml-auto inline-flex items-center gap-1.5 min-h-9 px-2.5 rounded-lg bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-[11px] font-semibold text-gray-300 hover:text-white transition-colors cursor-pointer"
          title={t('Bu hamleyi görsel kart olarak paylaş')}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{t('Paylaş')}</span>
        </button>
      </div>

      <p className="text-[13px] text-gray-200 leading-relaxed break-words">{move.comment || t('İyi hamle.')}</p>

      {move.bestMoveSan && move.bestMoveSan !== move.san && (
        <p className="text-xs text-gray-400">
          {t('En iyi hamle:')} <strong className="font-mono text-emerald-400">{move.bestMoveSan}</strong>
        </p>
      )}

      <MoveScoreStrip move={move} />
    </section>
  );
};
