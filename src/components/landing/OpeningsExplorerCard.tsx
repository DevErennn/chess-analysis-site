import React, { useMemo, useState, useId } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCw,
  RotateCcw,
  Undo2,
  Cpu,
  Search,
} from 'lucide-react';
import {
  FEATURED_OPENINGS,
  type FeaturedOpening,
  type OpeningVariant,
} from '../../lib/openingExplorer';
import { filterOpenings } from '../../lib/openingFilter';
import type { GameMetadata } from '../../types/chess';
import { t, openingName } from '../../i18n';

interface OpeningsExplorerCardProps {
  onSelectGame: (pgn: string, metadata: GameMetadata) => void;
}

interface ComputedStep {
  fen: string;
  san: string | null;
  from: string | null;
  to: string | null;
  ply: number;
}

function sanitizePgnTag(val: string): string {
  return val.replace(/"/g, "'");
}

function buildOpeningSteps(moves: string[]): ComputedStep[] {
  const chess = new Chess();
  const steps: ComputedStep[] = [
    {
      fen: chess.fen(),
      san: null,
      from: null,
      to: null,
      ply: 0,
    },
  ];

  moves.forEach((san, idx) => {
    try {
      const move = chess.move(san);
      if (move) {
        steps.push({
          fen: chess.fen(),
          san: move.san,
          from: move.from,
          to: move.to,
          ply: idx + 1,
        });
      }
    } catch {
      // Ignore invalid SAN if any
    }
  });

  return steps;
}

function buildOpeningPgn(
  opening: FeaturedOpening,
  variant: OpeningVariant,
  moves: string[]
): string {
  const pairs: string[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    const moveNumber = Math.floor(i / 2) + 1;
    const whiteMove = moves[i];
    const blackMove = moves[i + 1];
    pairs.push(blackMove ? `${moveNumber}. ${whiteMove} ${blackMove}` : `${moveNumber}. ${whiteMove}`);
  }

  return [
    `[Event "${t('Açılış Çalışması')}: ${sanitizePgnTag(variant.name)}"]`,
    `[Site "ChessReview"]`,
    `[White "${t('Beyaz')} (${sanitizePgnTag(openingName(opening))})"]`,
    `[Black "${t('Siyah')} (${sanitizePgnTag(openingName(variant))})"]`,
    `[ECO "${variant.eco}"]`,
    `[Opening "${sanitizePgnTag(variant.name)}"]`,
    `[Result "*"]`,
    '',
    `${pairs.join(' ')} *`,
  ].join('\n');
}

export const OpeningsExplorerCard: React.FC<OpeningsExplorerCardProps> = ({ onSelectGame }) => {
  const [selectedId, setSelectedId] = useState<string>(FEATURED_OPENINGS[0].id);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    FEATURED_OPENINGS[0].variants[0].id
  );
  const [stepIndex, setStepIndex] = useState<number>(FEATURED_OPENINGS[0].variants[0].moves.length);
  const [orientation, setOrientation] = useState<'white' | 'black'>(FEATURED_OPENINGS[0].side);
  const [customMoves, setCustomMoves] = useState<string[] | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [query, setQuery] = useState('');
  const [sideFilter, setSideFilter] = useState<'all' | 'white' | 'black'>('all');
  const visibleOpenings = useMemo(() => filterOpenings(FEATURED_OPENINGS, query, sideFilter), [query, sideFilter]);
  const boardId = `openings-board-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const selectedOpening = useMemo(
    () => FEATURED_OPENINGS.find((op) => op.id === selectedId) ?? FEATURED_OPENINGS[0],
    [selectedId]
  );

  const selectedVariant = useMemo(
    () =>
      selectedOpening.variants.find((v) => v.id === selectedVariantId) ??
      selectedOpening.variants[0],
    [selectedOpening, selectedVariantId]
  );

  const activeMoves = customMoves ?? selectedVariant.moves;
  const steps = useMemo(() => buildOpeningSteps(activeMoves), [activeMoves]);

  const safeStepIndex = Math.min(stepIndex, steps.length - 1);
  const currentStep = steps[safeStepIndex];

  const handleSelectOpening = (opening: FeaturedOpening) => {
    const firstVariant = opening.variants[0];
    setSelectedId(opening.id);
    setSelectedVariantId(firstVariant.id);
    setCustomMoves(null);
    setSelectedSquare(null);
    setStepIndex(firstVariant.moves.length);
    setOrientation(opening.side);
  };

  const handleSelectVariant = (variant: OpeningVariant) => {
    setSelectedVariantId(variant.id);
    setCustomMoves(null);
    setSelectedSquare(null);
    setStepIndex(variant.moves.length);
  };

  const handleResetToBook = () => {
    setCustomMoves(null);
    setSelectedSquare(null);
    setStepIndex(selectedVariant.moves.length);
  };

  const handleUndoCustomMove = () => {
    if (!customMoves || customMoves.length === 0) return;
    const next = customMoves.slice(0, -1);
    setSelectedSquare(null);
    if (next.length <= selectedVariant.moves.length && next.every((m, idx) => m === selectedVariant.moves[idx])) {
      setCustomMoves(null);
      setStepIndex(next.length);
    } else {
      setCustomMoves(next);
      setStepIndex(next.length);
    }
  };

  // Allow user to play any legal move directly on the board at the current position
  const tryPlayMoveOnBoard = (sourceSquare: string, targetSquare: string): boolean => {
    try {
      const chess = new Chess(currentStep.fen);
      const move = chess.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: 'q',
      });
      if (!move) return false;

      setSelectedSquare(null);

      // If still on book and played the exact next book move, stay on the book line
      if (!customMoves && selectedVariant.moves[safeStepIndex] === move.san) {
        setStepIndex(safeStepIndex + 1);
        return true;
      }

      const prefix = activeMoves.slice(0, safeStepIndex);
      const nextMoves = [...prefix, move.san];
      setCustomMoves(nextMoves);
      setStepIndex(nextMoves.length);
      return true;
    } catch {
      return false;
    }
  };

  const handleSquareClick = ({ square }: { piece: unknown; square: string }) => {
    const sq = square as Square;
    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }
      if (tryPlayMoveOnBoard(selectedSquare, sq)) {
        return;
      }
    }

    try {
      const chess = new Chess(currentStep.fen);
      const piece = chess.get(sq);
      if (piece && piece.color === chess.turn()) {
        setSelectedSquare(sq);
      } else {
        setSelectedSquare(null);
      }
    } catch {
      setSelectedSquare(null);
    }
  };

  const handleAnalyzeOpening = () => {
    const movesToAnalyze =
      customMoves && customMoves.length > 0
        ? customMoves.slice(0, safeStepIndex > 0 ? safeStepIndex : customMoves.length)
        : safeStepIndex > 0
        ? selectedVariant.moves.slice(0, safeStepIndex)
        : selectedVariant.moves;
    const pgn = buildOpeningPgn(selectedOpening, selectedVariant, movesToAnalyze);
    const metadata: GameMetadata = {
      white: { name: t('Beyaz (Açılış)') },
      black: { name: t('Siyah (Açılış)') },
      event: `${t('Açılış Çalışması')}: ${openingName(selectedOpening)} — ${openingName(selectedVariant)}`,
      eco: selectedVariant.eco,
      opening: selectedVariant.name,
      result: '*',
      pgn,
    };
    onSelectGame(pgn, metadata);
  };

  const squareStyles: Record<string, React.CSSProperties> = {};
  if (currentStep.from && currentStep.to) {
    squareStyles[currentStep.from] = {
      backgroundColor: customMoves ? 'rgba(99, 102, 241, 0.30)' : 'rgba(16, 185, 129, 0.28)',
    };
    squareStyles[currentStep.to] = {
      backgroundColor: customMoves ? 'rgba(99, 102, 241, 0.48)' : 'rgba(16, 185, 129, 0.48)',
    };
  }

  if (selectedSquare) {
    squareStyles[selectedSquare] = { backgroundColor: 'rgba(56, 189, 248, 0.45)' };
    try {
      const chess = new Chess(currentStep.fen);
      const legalMoves = chess.moves({ square: selectedSquare, verbose: true });
      for (const m of legalMoves) {
        squareStyles[m.to] = {
          background: m.captured
            ? 'radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.65) 60%)'
            : 'radial-gradient(circle, rgba(16, 185, 129, 0.65) 22%, transparent 25%)',
        };
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="bg-chess-card border border-chess-border rounded-2xl p-4 sm:p-7 shadow-xl shadow-black/40">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-chess-border/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-100">
              {t('Popüler Açılışlar & Kitap Hamleleri')}
            </h2>
            <p className="text-xs text-gray-400">
              {t('Kitap hamlelerini adım adım incele veya tahtada taşları sürükleyerek kendi varyantını dene')}
            </p>
          </div>
        </div>
      </div>

      {/* Opening Selector Chips */}
      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <label className="relative flex-1">
          <span className="sr-only">{t('Açılış ara')}</span>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Açılış, varyant veya ECO kodu ara')}
            className="w-full min-h-10 pl-9 pr-3 rounded-xl bg-chess-surface border border-chess-border focus:border-chess-accent text-sm text-gray-100 placeholder-gray-500 outline-none"
          />
        </label>
        <div className="flex gap-1 p-1 rounded-xl bg-chess-surface border border-chess-border" role="group" aria-label={t('Taraf')}>
          {([['all', t('Hepsi')], ['white', t('Beyaz')], ['black', t('Siyah')]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={sideFilter === id}
              onClick={() => setSideFilter(id)}
              className={`flex-1 min-h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                sideFilter === id ? 'bg-chess-card text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4 max-h-72 overflow-y-auto overscroll-contain-y pr-1">
        {visibleOpenings.length === 0 && (
          <p className="col-span-full py-6 text-center text-sm text-gray-400">{t('Bu aramayla eşleşen açılış yok.')}</p>
        )}
        {visibleOpenings.map((opening) => {
          const isSelected = opening.id === selectedOpening.id;
          return (
            <button
              key={opening.id}
              type="button"
              onClick={() => handleSelectOpening(opening)}
              className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-emerald-500/15 border-emerald-400/60 text-white shadow-md shadow-emerald-500/10'
                  : 'bg-chess-surface/80 hover:bg-chess-cardHover border-chess-border text-gray-300 hover:text-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-chess-dark/80 border border-chess-border text-emerald-400">
                  {opening.eco}
                </span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded font-semibold ${
                    opening.side === 'white'
                      ? 'bg-white/15 text-gray-100'
                      : 'bg-black/40 text-gray-300 border border-gray-700'
                  }`}
                >
                  {opening.side === 'white' ? t('Beyaz') : t('Siyah')}
                </span>
              </div>
              <div className="text-xs font-bold leading-snug line-clamp-2">
                {openingName(opening)}</div>
            </button>
          );
        })}
      </div>

      {/* Variant Selector */}
      <div className="mb-5 p-3 rounded-xl bg-chess-surface/60 border border-chess-border/70">
        <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
          {t('Varyant Seç ({n} varyant)', { n: selectedOpening.variants.length })}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {selectedOpening.variants.map((variant) => {
            const isActive = variant.id === selectedVariant.id;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => handleSelectVariant(variant)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold shadow-sm'
                    : 'bg-chess-card hover:bg-chess-cardHover border-chess-border text-gray-300 hover:text-white'
                }`}
              >
                <span
                  className={`text-[11px] font-mono ${
                    isActive ? 'text-slate-900' : 'text-emerald-400'
                  }`}
                >
                  {variant.eco}
                </span>
                <span>{openingName(variant)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Board + Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Chessboard */}
        <div className="md:col-span-6 space-y-3">
          <div className="relative w-full aspect-square max-w-[360px] mx-auto rounded-2xl overflow-hidden border-2 border-chess-border shadow-2xl">
            <Chessboard
              options={{
                id: boardId,
                position: currentStep.fen,
                boardOrientation: orientation,
                allowDragging: true,
                onPieceDrop: ({ sourceSquare, targetSquare }) =>
                  targetSquare ? tryPlayMoveOnBoard(sourceSquare, targetSquare) : false,
                onSquareClick: handleSquareClick,
                squareStyles,
                darkSquareStyle: { backgroundColor: '#769656' },
                lightSquareStyle: { backgroundColor: '#eeeed2' },
                animationDurationInMs: 180,
              }}
            />
          </div>

          {/* Step Navigation Controls */}
          <div className="flex items-center justify-center gap-1.5 max-w-[360px] mx-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedSquare(null);
                setStepIndex(0);
              }}
              disabled={safeStepIndex === 0}
              title={t('Başlangıca dön')}
              className="p-2.5 rounded-xl bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedSquare(null);
                setStepIndex((prev) => Math.max(0, prev - 1));
              }}
              disabled={safeStepIndex === 0}
              title={t('Önceki hamle')}
              className="flex-1 py-2.5 px-3 rounded-xl bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-gray-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors flex items-center justify-center gap-1 text-xs font-semibold"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{t('Geri')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedSquare(null);
                setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
              }}
              disabled={safeStepIndex >= steps.length - 1}
              title={t('Sonraki hamle')}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors flex items-center justify-center gap-1 text-xs font-bold"
            >
              <span>{t('İleri')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedSquare(null);
                setStepIndex(steps.length - 1);
              }}
              disabled={safeStepIndex >= steps.length - 1}
              title={t('Sona git')}
              className="p-2.5 rounded-xl bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
              title={t('Tahtayı çevir')}
              className="p-2.5 rounded-xl bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-gray-300 cursor-pointer transition-colors"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Opening Info, Move Sequence & Analyze CTA */}
        <div className="md:col-span-6 flex flex-col justify-between space-y-4">
          <div className="p-4 rounded-xl bg-chess-surface/70 border border-chess-border/80 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                <img src="/book.png" alt={t('Kitap Hamlesi')} className="w-4 h-4 object-contain" />
                <span>ECO {selectedVariant.eco} • {customMoves ? t('Serbest Varyant') : t('Kitap Dizisi')}</span>
              </span>
              <span className="text-xs font-mono text-gray-400">
                {t('{i} / {n} hamle', { i: safeStepIndex, n: steps.length - 1 })}
              </span>
            </div>

            <h3 className="text-base font-bold text-white">
              {openingName(selectedOpening)} — {openingName(selectedVariant)}</h3>
            <p className="text-xs text-gray-300 leading-relaxed">{t(selectedVariant.description)}</p>
          </div>

          {/* Custom Branch Controls when user plays their own moves */}
          {customMoves && (
            <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-indigo-200 font-medium">
                {t('Tahtada kendi varyantını oynuyorsun.')}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndoCustomMove}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-200 cursor-pointer"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>{t('Geri Al')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetToBook}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('Kitaba Dön')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Clickable Book / Played Moves */}
          <div className="p-4 rounded-xl bg-chess-surface/50 border border-chess-border/70">
            <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2.5 flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <span>{customMoves ? t('Oynanan Hamleler') : t('Kitap Hamleleri (Tahtada Oynayabilirsin)')}</span>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeMoves.map((san, idx) => {
                const ply = idx + 1;
                const moveNumber = Math.floor(idx / 2) + 1;
                const isWhite = idx % 2 === 0;
                const isActive = ply === safeStepIndex;
                const isPlayed = ply <= safeStepIndex;

                return (
                  <button
                    key={`${san}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedSquare(null);
                      setStepIndex(ply);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow-sm'
                        : isPlayed
                        ? 'bg-chess-card border-emerald-500/30 text-emerald-200 hover:border-emerald-400/60'
                        : 'bg-chess-dark/60 border-chess-border/60 text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {isWhite ? `${moveNumber}. ` : ''}
                    {san}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Analyze with Stockfish CTA */}
          <button
            type="button"
            onClick={handleAnalyzeOpening}
            className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
          >
            <Cpu className="w-4 h-4" />
            <span>{t('Bu Açılışı Analiz ile Çalış (Stockfish)')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
