import React, { useRef, useState, useEffect, useId } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Arrow } from 'react-chessboard';
import type { MoveAnalysis } from '../../types/chess';
import { Loader2 } from 'lucide-react';
import { CLASSIFICATION_CONFIG } from './constants';
import type { EndBadge } from '../../lib/gameEnd';
import { GameEndSticker, badgePlacement } from './GameEndSticker';
import { t } from '../../i18n';

// Map classification -> image filename in /public/
const CLASSIFICATION_IMAGES: Record<string, string> = {
  brilliant: '/brilliant.png',
  great: '/great.png',
  best: '/best.png',
  excellent: '/excellent.png',
  good: '/good.png',
  inaccuracy: '/inaccuracy.png',
  mistake: '/mistake.png',
  blunder: '/blunder.png',
  book: '/book.png',
  forced: '/forced.png',
  miss: '/miss.png',
};

interface BoardWithArrowsProps {
  fen: string;
  orientation: 'white' | 'black';
  activeMove?: MoveAnalysis;
  showBestMoveArrow?: boolean;
  isSandboxMode?: boolean;
  onPieceDrop?: (sourceSquare: string, targetSquare: string) => boolean;
  customArrows?: Arrow[];
  /** Oyun sonunda şahların üzerinde gösterilen rozetler (½, taç, #, bayrak, saat...). */
  endBadges?: EndBadge[];
  /** Sandbox: motor oynanan hamleyi hâlâ değerlendiriyor (rozet henüz kesin değil). */
  isEvaluating?: boolean;
  /** Sandbox: dokunarak taşıma (önce taşa, sonra hedef kareye dokun). */
  onSquareClick?: (square: string) => void;
  /** Sandbox: seçili taşın karesi. */
  selectedSquare?: string | null;
  /** Sandbox: seçili taşın gidebileceği kareler (capture: o karede rakip taş var). */
  legalTargets?: Array<{ square: string; capture: boolean }>;
}

/**
 * Converts a UCI square (e.g. "e5") to fractional [col, row] position
 * on the board from top-left (0..1), accounting for orientation.
 */
function squareToFraction(
  square: string,
  orientation: 'white' | 'black'
): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97; // a=0 .. h=7
  const rank = parseInt(square[1], 10) - 1;  // 1=0 .. 8=7

  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;

  return {
    x: (col + 0.5) / 8,
    y: (row + 0.5) / 8,
  };
}

export const BoardWithArrows: React.FC<BoardWithArrowsProps> = ({
  fen,
  orientation,
  activeMove,
  showBestMoveArrow = true,
  isSandboxMode = false,
  onPieceDrop,
  customArrows,
  endBadges,
  isEvaluating = false,
  onSquareClick,
  selectedSquare = null,
  legalTargets = [],
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const [boardSize, setBoardSize] = useState(0);
  const boardId = `analysis-board-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  // Track rendered board size for icon positioning
  useEffect(() => {
    if (!boardRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setBoardSize(entry.contentRect.width);
    });
    observer.observe(boardRef.current);
    return () => observer.disconnect();
  }, []);

  // Build arrows using react-chessboard Arrow type
  const arrows: Arrow[] = customArrows ? [...customArrows] : [];
  const squareStyles: Record<string, React.CSSProperties> = {};

  if (!isSandboxMode && activeMove) {
    // 1. Highlight the played move squares
    // (Parlak hamle için özel parlama/titreşim efekti YOK: Parlak olduğu yalnızca açıklama kartında belirtilir.)
    const playedColor = activeMove.classification === 'blunder'
      ? 'rgba(250, 65, 45, 0.4)'
      : activeMove.classification === 'mistake'
      ? 'rgba(230, 145, 44, 0.4)'
      : 'rgba(240, 193, 92, 0.35)';

    squareStyles[activeMove.from] = { backgroundColor: playedColor };
    squareStyles[activeMove.to] = { backgroundColor: playedColor };

    // Played move arrow for mistakes and blunders
    if (activeMove.classification === 'blunder' || activeMove.classification === 'mistake') {
      arrows.push({
        startSquare: activeMove.from,
        endSquare: activeMove.to,
        color: CLASSIFICATION_CONFIG[activeMove.classification].color,
      });
    }

    // 2. Best move arrow (green/teal)
    if (showBestMoveArrow && activeMove.bestMoveUci && activeMove.bestMoveUci !== '(none)') {
      const bestFrom = activeMove.bestMoveUci.slice(0, 2);
      const bestTo = activeMove.bestMoveUci.slice(2, 4);

      if (bestFrom !== activeMove.from || bestTo !== activeMove.to) {
        arrows.push({
          startSquare: bestFrom,
          endSquare: bestTo,
          color: 'rgba(38, 194, 163, 0.9)',
        });
        squareStyles[bestTo] = {
          ...squareStyles[bestTo],
          boxShadow: 'inset 0 0 10px rgba(38, 194, 163, 0.7)',
        };
      }
    }
  }

  // Sandbox: denenen hamlenin karelerini sonuca göre renklendir (analiz modundakiyle aynı renkler).
  if (isSandboxMode && activeMove && !isEvaluating) {
    const c = activeMove.classification === 'blunder'
      ? 'rgba(250, 65, 45, 0.4)'
      : activeMove.classification === 'mistake'
      ? 'rgba(230, 145, 44, 0.4)'
      : 'rgba(240, 193, 92, 0.35)';
    squareStyles[activeMove.from] = { backgroundColor: c };
    squareStyles[activeMove.to] = { backgroundColor: c };
  }

  // Sandbox: seçili taş ve gidebileceği kareler (dokunarak taşıma için)
  if (isSandboxMode && selectedSquare) {
    squareStyles[selectedSquare] = { ...squareStyles[selectedSquare], backgroundColor: 'rgba(255, 221, 51, 0.5)' };
    for (const t of legalTargets) {
      squareStyles[t.square] = {
        ...squareStyles[t.square],
        background: t.capture
          ? 'radial-gradient(circle, transparent 58%, rgba(20, 20, 20, 0.3) 60%, rgba(20, 20, 20, 0.3) 78%, transparent 80%)'
          : 'radial-gradient(circle, rgba(20, 20, 20, 0.3) 20%, transparent 22%)',
      };
    }
  }

  const handlePieceDrop = ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }): boolean => {
    if (!isSandboxMode || !onPieceDrop || !targetSquare) return false;
    return onPieceDrop(sourceSquare, targetSquare);
  };

  // Hedef karedeki rozetin konumu. Sandbox'ta rozet daha büyük çizilir ki hamlenin sonucu hemen görülsün.
  const isPending = isSandboxMode && isEvaluating && !!activeMove;
  const iconPos = activeMove?.to && boardSize > 0
    ? (() => {
        const squareSize = boardSize / 8;
        const iconSize = Math.round(squareSize * (isSandboxMode ? 0.6 : 0.42));
        const { x, y } = squareToFraction(activeMove.to, orientation);
        return {
          left: Math.round(x * boardSize - squareSize / 2),
          top: Math.round(y * boardSize - squareSize / 2),
          size: iconSize,
        };
      })()
    : null;
  const iconSrc =
    activeMove?.classification && !isPending ? CLASSIFICATION_IMAGES[activeMove.classification] : undefined;
  const iconOverlay = iconPos && iconSrc ? { imgSrc: iconSrc, ...iconPos } : null;
  const pendingOverlay = iconPos && isPending ? iconPos : null;

  // Sandbox karar şeridi: "Hata", "En İyi" gibi etiket tahtanın üstünde hemen görünür.
  const verdict =
    isSandboxMode && activeMove?.classification && !isPending
      ? CLASSIFICATION_CONFIG[activeMove.classification]
      : null;

  return (
    <div
      className={`relative w-full aspect-square rounded-2xl overflow-hidden shadow-2xl transition-all duration-500 select-none ${
        isSandboxMode
          ? 'border-2 border-indigo-500 shadow-[0_0_25px_rgba(99,102,241,0.35)]'
          : 'border-2 border-chess-border'
      }`}
    >
      <div ref={boardRef} className="w-full h-full">
        <Chessboard
          options={{
            id: boardId,
            position: fen,
            boardOrientation: orientation,
            allowDragging: isSandboxMode,
            onPieceDrop: handlePieceDrop as any,
            onSquareClick: isSandboxMode && onSquareClick
              ? ({ square }: { square: string }) => onSquareClick(square)
              : undefined,
            arrows,
            squareStyles,
            darkSquareStyle: { backgroundColor: '#769656' },
            lightSquareStyle: { backgroundColor: '#eeeed2' },
            animationDurationInMs: 180,
          }}
        />
      </div>

      {/* Classification icon on top of the destination square */}
      {iconOverlay && (
        <img
          key={`${activeMove!.to}-${activeMove!.classification}`}
          src={iconOverlay.imgSrc}
          alt={activeMove!.classification}
          style={{
            position: 'absolute',
            left: iconOverlay.left,
            top: iconOverlay.top,
            width: iconOverlay.size,
            height: iconOverlay.size,
            pointerEvents: 'none',
            zIndex: 20,
            filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.7))',
          }}
          className="animate-in zoom-in-50 fade-in duration-200"
        />
      )}

      {/* Sandbox: motor hamleyi değerlendirirken tahmin göstermek yerine bekleme rozeti */}
      {pendingOverlay && (
        <div
          data-testid="sandbox-pending-badge"
          style={{
            position: 'absolute',
            left: pendingOverlay.left,
            top: pendingOverlay.top,
            width: pendingOverlay.size,
            height: pendingOverlay.size,
            pointerEvents: 'none',
            zIndex: 20,
          }}
          className="rounded-full bg-gray-700/90 border border-gray-400/60 flex items-center justify-center shadow-lg"
        >
          <Loader2 className="w-3/5 h-3/5 text-gray-100 animate-spin" />
        </div>
      )}

      {/* Sandbox: hamlenin sonucu (iyi mi, değil mi) tahtanın üstünde etiketle */}
      {isSandboxMode && activeMove && (isPending || verdict) && (
        <div
          data-testid="sandbox-verdict"
          style={{ position: 'absolute', top: 6, left: 0, right: 0, zIndex: 30, pointerEvents: 'none' }}
          className="flex justify-center"
        >
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 border text-xs font-bold shadow-lg animate-in fade-in duration-200"
            style={{ borderColor: verdict ? verdict.color : 'rgba(156,163,175,0.6)', color: verdict ? verdict.color : '#d1d5db' }}
          >
            {verdict && activeMove.classification ? (
              <>
                <img src={CLASSIFICATION_IMAGES[activeMove.classification]} alt="" className="w-4 h-4" />
                <span>{activeMove.san}: {t(verdict.label)}</span>
              </>
            ) : (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t('{san}: değerlendiriliyor…', { san: activeMove.san })}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Oyun sonu rozetleri: şahların üzerinde */}
      {endBadges?.map((b) => (
        <div
          key={`${b.square}-${b.sticker}`}
          data-testid={`end-badge-${b.side}`}
          style={{
            position: 'absolute',
            aspectRatio: '1 / 1',
            pointerEvents: 'none',
            zIndex: 25,
            ...badgePlacement(b.square, orientation),
          }}
          className="animate-in zoom-in-50 fade-in duration-300"
        >
          <GameEndSticker type={b.sticker} />
        </div>
      ))}

    </div>
  );
};
