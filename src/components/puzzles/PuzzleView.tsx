import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  Lightbulb,
  RefreshCw,
  SkipForward,
  XCircle,
} from 'lucide-react';
import {
  applyOutcome,
  isPromotionMove,
  loadProgress,
  pickPuzzle,
  puzzlePositions,
  saveProgress,
  themeLabel,
  tryPuzzleMove,
  type Puzzle,
  type PuzzleOutcome,
  type PuzzlePosition,
  type PuzzleProgress,
} from '../../lib/puzzles';
import { playBrilliantSound, playMoveAnalysisSound } from '../../lib/soundEffects';
import { PuzzleFilters } from './PuzzleFilters';
import { PuzzleStats } from './PuzzleStats';

interface PuzzleViewProps {
  onBack: () => void;
}

const REPLY_DELAY_MS = 550;
const PROMOTIONS = [
  { piece: 'q', label: 'Vezir', white: '♕', black: '♛' },
  { piece: 'r', label: 'Kale', white: '♖', black: '♜' },
  { piece: 'b', label: 'Fil', white: '♗', black: '♝' },
  { piece: 'n', label: 'At', white: '♘', black: '♞' },
];

/** Yalnızca bir bulmacayı ilgilendiren her şey; yeni bulmacada topluca sıfırlanır. */
interface Round {
  puzzle: Puzzle;
  positions: PuzzlePosition[];
  /** Tahtada kaç hamle oynanmış durumda. */
  ply: number;
  finished: boolean;
  wrongMove: boolean;
  /** 1: oynanacak taş işaretli, 2: çözüm gösteriliyor */
  hint: 0 | 1 | 2;
  hintUsed: boolean;
  outcome: PuzzleOutcome | null;
  ratingDelta: number;
}

export const PuzzleView: React.FC<PuzzleViewProps> = ({ onBack }) => {
  const [progress, setProgress] = useState<PuzzleProgress>(loadProgress);
  const progressRef = useRef(progress);
  const [roundNo, setRoundNo] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const boardId = `puzzle-board-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const updateProgress = useCallback((next: PuzzleProgress) => {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
  }, []);

  const { theme, difficulty } = progress;
  useEffect(() => {
    let cancelled = false;
    setRound(null);
    setLoadError(false);
    setSelected(null);
    setPromotion(null);
    const { rating, seen } = progressRef.current;
    pickPuzzle({ rating, theme, difficulty, seen: new Set(seen) })
      .then((puzzle) => {
        if (cancelled) return;
        setRound({
          puzzle,
          positions: puzzlePositions(puzzle),
          ply: 0,
          finished: false,
          wrongMove: false,
          hint: 0,
          hintUsed: false,
          outcome: null,
          ratingDelta: 0,
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [roundNo, theme, difficulty]);

  // Çift sayılı hamleler rakibindir: kısa bir beklemeyle kendiliğinden oynanır. Çözüm gösteriliyorsa hepsi öyle.
  const revealing = round?.outcome === 'failed' && round.hint === 2 && !round.finished;
  const autoPlays = round !== null && !round.finished && (round.ply % 2 === 0 || revealing);
  const ply = round?.ply ?? 0;
  useEffect(() => {
    if (!autoPlays || !round) return;
    const timer = window.setTimeout(() => {
      const next = round.positions[round.ply + 1];
      playMoveAnalysisSound({ san: next.san ?? '' });
      setRound({ ...round, ply: round.ply + 1, finished: round.ply + 1 === round.puzzle.moves.length });
    }, REPLY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [autoPlays, round]);

  const position = round?.positions[ply];
  const solverColor = useMemo(() => (round ? (new Chess(round.positions[1].fen).turn() as 'w' | 'b') : 'w'), [round]);
  const isSolverTurn = round !== null && !round.finished && !autoPlays;
  const canMove = isSolverTurn && promotion === null;

  /** Bulmacanın sonucu bir kez işlenir: ilk yanlıştan sonra doğru çözmek puanı geri getirmez. */
  const settle = (current: Round, outcome: PuzzleOutcome): Round => {
    if (current.outcome) return current;
    const before = progressRef.current;
    const after = applyOutcome(before, current.puzzle, outcome);
    updateProgress(after);
    return { ...current, outcome, ratingDelta: after.rating - before.rating };
  };

  const playMove = (from: string, to: string, promotionPiece?: string): boolean => {
    if (!round || !position || !isSolverTurn) return false;
    setSelected(null);
    if (!promotionPiece && isPromotionMove(position.fen, from, to)) {
      setPromotion({ from, to });
      return false;
    }

    const result = tryPuzzleMove(position.fen, round.puzzle.moves[round.ply], `${from}${to}${promotionPiece ?? ''}`);
    if (result.kind === 'illegal') return false;
    if (result.kind === 'wrong') {
      setRound({ ...settle(round, 'failed'), wrongMove: true });
      return false;
    }

    const positions =
      result.kind === 'mate' ? [...round.positions.slice(0, round.ply + 1), result.position] : round.positions;
    const nextPly = round.ply + 1;
    const finished = nextPly === positions.length - 1;
    let next: Round = { ...round, positions, ply: nextPly, finished, wrongMove: false, hint: 0 };
    if (finished) {
      next = settle(next, round.hintUsed ? 'hinted' : 'solved');
      if (next.outcome === 'solved') playBrilliantSound();
      else playMoveAnalysisSound({ san: positions[nextPly].san ?? '' });
    } else {
      playMoveAnalysisSound({ san: positions[nextPly].san ?? '' });
    }
    setRound(next);
    return true;
  };

  const showHint = () => {
    if (!round) return;
    setRound({ ...round, hint: 1, hintUsed: true, wrongMove: false });
  };
  const showSolution = () => {
    if (!round) return;
    setSelected(null);
    setRound({ ...settle(round, 'failed'), hint: 2, wrongMove: false });
  };
  const nextPuzzle = () => setRoundNo((n) => n + 1);

  const lastPly = round ? round.positions.length - 1 : 0;
  const step = useCallback((delta: number) => {
    setRound((r) =>
      r?.finished ? { ...r, ply: Math.min(r.positions.length - 1, Math.max(0, r.ply + delta)) } : r
    );
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const onSquareClick = (square: string) => {
    if (!canMove || !position) return;
    if (selected && selected !== square) {
      const isTarget = new Chess(position.fen)
        .moves({ square: selected as Square, verbose: true })
        .some((m) => m.to === square);
      if (isTarget) {
        playMove(selected, square);
        return;
      }
    }
    const piece = new Chess(position.fen).get(square as Square);
    setSelected(piece?.color === solverColor && square !== selected ? square : null);
  };

  // ---------------------------------------------------------------- tahta işaretleri
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (position?.from && position.to) {
    squareStyles[position.from] = { backgroundColor: 'rgba(250, 204, 21, 0.25)' };
    squareStyles[position.to] = { backgroundColor: 'rgba(250, 204, 21, 0.42)' };
  }
  if (selected && position) {
    squareStyles[selected] = { backgroundColor: 'rgba(56, 189, 248, 0.45)' };
    for (const m of new Chess(position.fen).moves({ square: selected as Square, verbose: true })) {
      squareStyles[m.to] = {
        background: m.captured
          ? 'radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.65) 60%)'
          : 'radial-gradient(circle, rgba(16, 185, 129, 0.65) 22%, transparent 25%)',
      };
    }
  }
  if (round?.hint === 1 && canMove) {
    squareStyles[round.puzzle.moves[round.ply].slice(0, 2)] = { backgroundColor: 'rgba(56, 189, 248, 0.6)' };
  }

  const turnLabel = solverColor === 'w' ? 'Beyaz' : 'Siyah';

  let status: { tone: string; icon: React.ReactNode; title: string; text: string };
  if (loadError) {
    status = {
      tone: 'border-red-500/40 bg-red-950/20',
      icon: <XCircle className="w-5 h-5 text-red-400" />,
      title: 'Bulmaca yüklenemedi',
      text: 'İnternet bağlantını kontrol edip tekrar dene.',
    };
  } else if (!round) {
    status = {
      tone: 'border-chess-border bg-chess-card',
      icon: <RefreshCw className="w-5 h-5 text-gray-400 animate-spin" />,
      title: 'Bulmaca hazırlanıyor',
      text: 'Seviyene uygun bir konum seçiliyor.',
    };
  } else if (round.finished) {
    const delta = round.ratingDelta > 0 ? `+${round.ratingDelta}` : String(round.ratingDelta);
    const ok = round.outcome !== 'failed';
    status = {
      tone: ok ? 'border-emerald-500/50 bg-emerald-950/30' : 'border-amber-500/40 bg-amber-950/20',
      icon: <CheckCircle2 className={`w-5 h-5 ${ok ? 'text-emerald-400' : 'text-amber-400'}`} />,
      title: round.outcome === 'solved' ? 'Çözdün!' : round.outcome === 'hinted' ? 'İpucuyla çözdün' : 'Çözüm tamamlandı',
      text:
        round.outcome === 'hinted'
          ? 'İpucu kullandığın için puanın değişmedi.'
          : `Puanın ${progress.rating} (${delta}). Bulmacanın puanı ${round.puzzle.rating}.`,
    };
  } else if (revealing) {
    status = {
      tone: 'border-amber-500/40 bg-amber-950/20',
      icon: <Eye className="w-5 h-5 text-amber-400" />,
      title: 'Çözüm gösteriliyor',
      text: 'Hamleler sırayla oynanıyor.',
    };
  } else if (round.wrongMove) {
    status = {
      tone: 'border-red-500/40 bg-red-950/20',
      icon: <XCircle className="w-5 h-5 text-red-400" />,
      title: 'Bu hamle değil',
      text: `Puanın ${progress.rating} (${round.ratingDelta}). Tekrar deneyebilir veya çözüme bakabilirsin.`,
    };
  } else {
    status = {
      tone: 'border-chess-border bg-chess-card',
      icon: (
        <span
          className={`block w-4 h-4 rounded-full border ${solverColor === 'w' ? 'bg-white border-gray-400' : 'bg-black border-gray-500'}`}
        />
      ),
      title: ply > 1 ? 'Doğru, devam et' : `${turnLabel} oynar`,
      text: `${turnLabel} için en iyi hamleyi bul.`,
    };
  }

  const secondaryButton =
    'min-h-11 flex items-center justify-center gap-1.5 px-3 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="min-h-dvh bg-chess-dark text-gray-100">
      <header className="sticky top-0 z-30 border-b border-chess-border/70 bg-chess-dark/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <button type="button" onClick={onBack} className={secondaryButton}>
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Sayfa</span>
          </button>
          <h1 className="text-sm font-bold text-white">Bulmacalar</h1>
          <span className="text-xs text-gray-400 tabular-nums">
            Puan <strong className="text-white">{progress.rating}</strong>
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-3 lg:py-6 grid grid-cols-1 max-lg:landscape:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] gap-4 lg:gap-8">
        <div className="relative w-full aspect-square max-w-[min(100%,calc(100dvh-260px))] max-lg:landscape:w-[min(55vw,calc(100dvh-84px))] max-lg:landscape:max-w-none max-lg:landscape:sticky max-lg:landscape:top-[72px] lg:max-w-[min(640px,calc(100dvh-120px))] mx-auto rounded-xl overflow-hidden border-2 border-chess-border shadow-2xl self-start">
          <Chessboard
            options={{
              id: boardId,
              position: position?.fen ?? '8/8/8/8/8/8/8/8',
              boardOrientation: solverColor === 'w' ? 'white' : 'black',
              allowDragging: canMove,
              onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? playMove(sourceSquare, targetSquare) : false),
              onSquareClick: ({ square }) => onSquareClick(square),
              squareStyles,
              darkSquareStyle: { backgroundColor: '#769656' },
              lightSquareStyle: { backgroundColor: '#eeeed2' },
              animationDurationInMs: 180,
            }}
          />
          {promotion && (
            <div
              role="dialog"
              aria-label="Terfi taşını seç"
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/70"
            >
              <div className="flex gap-2">
                {PROMOTIONS.map(({ piece, label, white, black }) => (
                  <button
                    key={piece}
                    type="button"
                    aria-label={label}
                    title={label}
                    onClick={() => {
                      const { from, to } = promotion;
                      setPromotion(null);
                      playMove(from, to, piece);
                    }}
                    className="w-16 h-16 rounded-xl bg-chess-boardLight text-black text-5xl leading-none cursor-pointer hover:bg-white"
                  >
                    {solverColor === 'w' ? white : black}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setPromotion(null)} className={secondaryButton}>
                Vazgeç
              </button>
            </div>
          )}
        </div>

        <div className="w-full max-w-[640px] mx-auto space-y-3">
          <div role="status" className={`flex items-start gap-3 p-3.5 rounded-xl border ${status.tone}`}>
            <span className="mt-0.5 shrink-0">{status.icon}</span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">{status.title}</p>
              <p className="text-xs text-gray-300 leading-relaxed">{status.text}</p>
            </div>
          </div>

          {loadError ? (
            <button type="button" onClick={nextPuzzle} className={`w-full ${secondaryButton}`}>
              <RefreshCw className="w-4 h-4" />
              <span>Tekrar dene</span>
            </button>
          ) : round?.finished ? (
            <>
              <div className="flex gap-2">
                <button type="button" aria-label="Önceki hamle" disabled={ply === 0} onClick={() => step(-1)} className={`w-12 ${secondaryButton}`}>
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button type="button" aria-label="Sonraki çözüm hamlesi" disabled={ply === lastPly} onClick={() => step(1)} className={`w-12 ${secondaryButton}`}>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={nextPuzzle}
                  className="flex-1 min-h-11 flex items-center justify-center gap-2 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark text-sm font-bold cursor-pointer transition-colors"
                >
                  <span>Sonraki Bulmaca</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3.5 rounded-xl bg-chess-card border border-chess-border space-y-2.5">
                <p className="font-mono text-sm text-gray-200 break-words">
                  {round.positions.slice(1).map((p, i) => (
                    <span key={i} className={i + 1 === ply ? 'text-chess-accent font-bold' : i % 2 === 0 ? 'text-gray-500' : ''}>
                      {p.san}{' '}
                    </span>
                  ))}
                </p>
                {round.puzzle.themes.length > 0 && (
                  <p className="text-xs text-gray-400">{round.puzzle.themes.map(themeLabel).join(', ')}</p>
                )}
                <a
                  href={`https://lichess.org/training/${round.puzzle.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-11 text-xs text-gray-400 hover:text-white underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Lichess’te aç</span>
                </a>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={!canMove || round?.hint === 1} onClick={showHint} className={secondaryButton}>
                <Lightbulb className="w-4 h-4" />
                <span>İpucu</span>
              </button>
              <button type="button" disabled={!canMove} onClick={showSolution} className={secondaryButton}>
                <Eye className="w-4 h-4" />
                <span>Çözüm</span>
              </button>
              <button type="button" disabled={!round} onClick={nextPuzzle} className={secondaryButton}>
                <SkipForward className="w-4 h-4" />
                <span>Atla</span>
              </button>
            </div>
          )}

          <PuzzleStats progress={progress} />
          <div className="p-3.5 rounded-xl bg-chess-card border border-chess-border">
            <PuzzleFilters theme={theme} difficulty={difficulty} onChange={(change) => updateProgress({ ...progressRef.current, ...change })} />
          </div>
        </div>
      </main>
    </div>
  );
};
