import React from 'react';
import { formatScoreLabel, normalizeScore, whiteBarPercent, whoIsAhead } from '../../lib/evalDisplay';
import { t } from '../../i18n';

interface EvalBarProps {
  /** Beyaz bakış açısıyla centipawn (+ Beyaz lehine) */
  cp?: number;
  /** Beyaz bakış açısıyla mat (+ Beyaz mat eder, − Siyah mat eder) */
  mate?: number | null;
  orientation?: 'white' | 'black';
  height?: number | string;
  /** false ise henüz analiz yoktur: çubuk soluk ve "—" gösterilir (sahte 0.0 yerine). */
  hasEval?: boolean;
  /** Konumda mat verilmiş. Etiket "M1" yerine "1-0" / "0-1" olur. */
  isCheckmate?: boolean;
  /** Yatay çubuk (telefon): tahtanın üstünde ince bir şerit. Beyaz, yönelime göre sol/sağ tarafta. */
  horizontal?: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({
  cp = 0,
  mate = null,
  orientation = 'white',
  height = '100%',
  hasEval = true,
  isCheckmate = false,
  horizontal = false,
}) => {
  const score = hasEval ? normalizeScore({ cp, mate }) ?? { mate: null, cp: 0 } : null;

  const whitePercent = score ? whiteBarPercent(score) : 50;
  const ahead = score ? whoIsAhead(score) : 'equal';

  let label = '—';
  if (score) {
    if (isCheckmate && score.mate !== null) label = score.mate > 0 ? '1-0' : '0-1';
    else label = formatScoreLabel(score);
  }

  // Beyaz öndeyse (veya eşitse) etiket Beyaz bölgesinde; Siyah öndeyse Siyah bölgesinde.
  const labelOnWhiteSide = ahead !== 'b';
  const isWhiteOrientation = orientation === 'white';

  const topPercent = isWhiteOrientation ? 100 - whitePercent : whitePercent;
  const bottomPercent = isWhiteOrientation ? whitePercent : 100 - whitePercent;

  const topIsWhiteSide = !isWhiteOrientation;
  const topBg = topIsWhiteSide ? 'bg-[#f1f1f1]' : 'bg-[#1b1a17]';
  const bottomBg = topIsWhiteSide ? 'bg-[#1b1a17]' : 'bg-[#f1f1f1]';
  const topText = topIsWhiteSide ? 'text-gray-900' : 'text-gray-200';
  const bottomText = topIsWhiteSide ? 'text-gray-200' : 'text-gray-900';

  const showLabelTop = topIsWhiteSide ? labelOnWhiteSide : !labelOnWhiteSide;
  const showLabelBottom = !showLabelTop;

  const title = score
    ? `${t('Değerlendirme:')} ${label}${ahead === 'w' ? (' ' + t('(Beyaz önde)')) : ahead === 'b' ? (' ' + t('(Siyah önde)')) : (' ' + t('(Eşit)'))}`
    : t('Henüz analiz edilmedi');

  if (horizontal) {
    const leftIsWhite = isWhiteOrientation;
    const leftPercent = leftIsWhite ? whitePercent : 100 - whitePercent;
    const rightPercent = 100 - leftPercent;
    const leftBg = leftIsWhite ? 'bg-[#f1f1f1]' : 'bg-[#1b1a17]';
    const rightBg = leftIsWhite ? 'bg-[#1b1a17]' : 'bg-[#f1f1f1]';
    const leftText = leftIsWhite ? 'text-gray-900' : 'text-gray-200';
    const rightText = leftIsWhite ? 'text-gray-200' : 'text-gray-900';
    // Etiket, öndeki tarafın bölgesinde
    const labelLeft = leftIsWhite ? labelOnWhiteSide : !labelOnWhiteSide;
    return (
      <div
        role="img"
        aria-label={title}
        title={title}
        className={`relative w-full h-6 flex bg-[#1f1e1b] rounded-lg overflow-hidden border border-chess-border select-none ${
          score ? '' : 'opacity-60'
        }`}
      >
        <div
          className={`h-full ${leftBg} transition-all duration-500 ease-out flex items-center justify-start pl-2`}
          style={{ width: `${leftPercent}%` }}
        >
          {labelLeft && <span className={`text-[11px] font-black font-mono ${leftText}`}>{label}</span>}
        </div>
        <div
          className={`h-full ${rightBg} transition-all duration-500 ease-out flex items-center justify-end pr-2`}
          style={{ width: `${rightPercent}%` }}
        >
          {!labelLeft && <span className={`text-[11px] font-black font-mono ${rightText}`}>{label}</span>}
        </div>
        <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-red-500/70 z-20" />
      </div>
    );
  }

  return (
    <div
      style={{ height }}
      role="img"
      aria-label={title}
      title={title}
      className={`relative w-7 sm:w-9 h-full bg-[#1f1e1b] rounded-xl overflow-hidden shadow-inner flex flex-col justify-between border border-chess-border select-none shrink-0 ${
        score ? '' : 'opacity-60'
      }`}
    >
      {/* Üst bölge */}
      <div
        className={`w-full ${topBg} transition-all duration-500 ease-out relative flex items-start justify-center pt-1.5`}
        style={{ height: `${topPercent}%` }}
      >
        {showLabelTop && (
          <span className={`text-[11px] font-black ${topText} tracking-tight font-mono z-10`}>{label}</span>
        )}
      </div>

      {/* Alt bölge */}
      <div
        className={`w-full ${bottomBg} transition-all duration-500 ease-out relative flex items-end justify-center pb-1.5`}
        style={{ height: `${bottomPercent}%` }}
      >
        {showLabelBottom && (
          <span className={`text-[11px] font-black ${bottomText} tracking-tight font-mono z-10`}>{label}</span>
        )}
      </div>

      {/* Denge (0.0) çizgisi */}
      <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-red-500/70 z-20" />
    </div>
  );
};
