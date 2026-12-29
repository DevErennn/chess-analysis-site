import React, { useEffect, useRef } from 'react';
import type { MoveAnalysis } from '../../types/chess';
import { ClassificationBadge } from './ClassificationBadge';
import { shortMoveEval } from '../../lib/evalDisplay';
import type { GameEndInfo } from '../../lib/gameEnd';
import { GameEndSticker } from './GameEndSticker';
import { t } from '../../i18n';

interface MoveHistoryTableProps {
  moves: MoveAnalysis[];
  currentStep: number;
  onSelectStep: (step: number) => void;
  /** Oyunun nasıl bittiği; listenin sonunda "1-0 · Terk" satırı olarak gösterilir. */
  gameEnd?: GameEndInfo | null;
  result?: string;
}

const EvalTag: React.FC<{ move: MoveAnalysis }> = ({ move }) => {
  const label = shortMoveEval(move);
  if (!label) return null;
  return (
    <span className="text-[11px] font-mono font-semibold opacity-60" title={t('Hamle sonrası değerlendirme')}>
      {label}
    </span>
  );
};

export const MoveHistoryTable: React.FC<MoveHistoryTableProps> = ({
  moves,
  currentStep,
  onSelectStep,
  gameEnd,
  result,
}) => {
  const activeRowRef = useRef<HTMLDivElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll ONLY inside the move list container (never hijack page/ancestor scroll)
  useEffect(() => {
    const container = listContainerRef.current;
    const row = activeRowRef.current;
    if (!container || !row) return;

    const rowTop = row.offsetTop - container.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;

    if (rowTop < viewTop) {
      container.scrollTo({ top: rowTop, behavior: 'smooth' });
    } else if (rowBottom > viewBottom) {
      container.scrollTo({ top: rowBottom - container.clientHeight, behavior: 'smooth' });
    }
  }, [currentStep]);

  // Group moves into pairs (White & Black)
  const movePairs: {
    moveNumber: number;
    white?: MoveAnalysis;
    black?: MoveAnalysis;
    whiteStep?: number;
    blackStep?: number;
  }[] = [];

  // Kurulmuş konumda ilk hamle siyahın olabilir; o satırın beyaz sütunu boş kalır.
  moves.forEach((move, i) => {
    if (move.color === 'w' || movePairs.length === 0) {
      movePairs.push({ moveNumber: move.moveNumber });
    }
    const pair = movePairs[movePairs.length - 1];
    if (move.color === 'w') Object.assign(pair, { white: move, whiteStep: i + 1 });
    else Object.assign(pair, { black: move, blackStep: i + 1 });
  });

  return (
    <div className="w-full bg-chess-card border border-chess-border rounded-xl shadow-md overflow-hidden flex flex-col h-[340px] sm:h-[320px]">
      {/* Header */}
      <div className="bg-chess-surface px-4 py-2 border-b border-chess-border/80 flex items-center justify-between text-xs font-semibold text-gray-400 select-none">
        <span className="w-8">#</span>
        <span className="flex-1 text-center">{t('Beyaz')}</span>
        <span className="flex-1 text-center">{t('Siyah')}</span>
      </div>

      {/* Move list */}
      <div ref={listContainerRef} className="flex-1 overflow-y-auto overscroll-contain-y divide-y divide-chess-border/30 p-1 text-xs relative">
        {movePairs.map((pair) => {
          const isWhiteActive = currentStep === pair.whiteStep;
          const isBlackActive = currentStep === pair.blackStep;

          return (
            <div
              key={pair.moveNumber}
              ref={isWhiteActive || isBlackActive ? activeRowRef : null}
              className="flex items-center justify-between py-0.5 sm:py-1 px-1 sm:px-2 rounded-lg hover:bg-chess-surface/50 transition-colors"
            >
              {/* Move Number */}
              <span className="w-8 font-mono text-gray-500 font-semibold select-none">
                {pair.moveNumber}.
              </span>

              {/* White Move */}
              <div className="flex-1 flex justify-center px-0.5">
                {pair.white && (
                  <button
                    type="button"
                    onClick={() => onSelectStep(pair.whiteStep!)}
                    className={`w-full min-h-11 sm:min-h-0 justify-center flex items-center gap-1.5 px-2 py-1 rounded-md transition-all cursor-pointer font-mono font-medium ${
                      isWhiteActive
                        ? 'bg-chess-accent text-chess-dark font-extrabold shadow'
                        : 'text-gray-100 hover:bg-chess-surface'
                    }`}
                  >
                    <span>{pair.white.san}</span>
                    <EvalTag move={pair.white} />
                    {pair.white.classification && (
                      <ClassificationBadge
                        classification={pair.white.classification}
                        showText={false}
                        size="sm"
                      />
                    )}
                  </button>
                )}
              </div>

              {/* Black Move */}
              <div className="flex-1 flex justify-center px-0.5">
                {pair.black && (
                  <button
                    type="button"
                    onClick={() => onSelectStep(pair.blackStep!)}
                    className={`w-full min-h-11 sm:min-h-0 justify-center flex items-center gap-1.5 px-2 py-1 rounded-md transition-all cursor-pointer font-mono font-medium ${
                      isBlackActive
                        ? 'bg-chess-accent text-chess-dark font-extrabold shadow'
                        : 'text-gray-100 hover:bg-chess-surface'
                    }`}
                  >
                    <span>{pair.black.san}</span>
                    <EvalTag move={pair.black} />
                    {pair.black.classification && (
                      <ClassificationBadge
                        classification={pair.black.classification}
                        showText={false}
                        size="sm"
                      />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {gameEnd && (
          <div
            className="flex items-center justify-center gap-2 py-2 px-2 text-[11px] text-gray-300 select-none"
            title={gameEnd.subtitle}
            data-testid="move-list-game-end"
          >
            <div className="w-5 h-5 shrink-0">
              <GameEndSticker type={gameEnd.winner ? 'crown' : 'draw'} />
            </div>
            <span className="font-mono font-bold text-white">{result}</span>
            <span className="text-gray-400">·</span>
            <span className="font-semibold">{gameEnd.title}</span>
          </div>
        )}
      </div>
    </div>
  );
};
