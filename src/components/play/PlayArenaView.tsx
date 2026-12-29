import React, { useState, useEffect, useRef, useCallback, useId } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard, type Arrow } from 'react-chessboard';
import {
  ArrowLeft,
  Bot,
  Users,
  Compass,
  Clock,
  RotateCw,
  Undo2,
  Redo2,
  Flag,
  Cpu,
  Play,
  RefreshCw,
  Sparkles,
  Trophy,
  SlidersHorizontal,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  BOT_PRESETS,
  TIME_CONTROL_OPTIONS,
  getBotLabelForElo,
  type TimeControlOption,
} from '../../lib/botProfiles';
import { getStockfishService } from '../../lib/stockfishService';
import type { GameMetadata, MultiPvCandidate } from '../../types/chess';
import { parsePgnMetadata } from '../../lib/chessUtils';
import {
  START_FEN,
  buildStudyPgn,
  engineSupports,
  moveNumberLabel,
  replayGame,
  setupFromFen,
  setupToFen,
  type BoardSetup,
  type LoadedGame,
  type PieceCode,
} from '../../lib/boardSetup';
import { BoardEditorPanel, type EditorTool } from './BoardEditorPanel';
import { StudyGamePanel } from './StudyGamePanel';
import { PromotionPicker } from '../common/PromotionPicker';
import { isPromotionMove } from '../../lib/puzzles';
import { t, rich } from '../../i18n';

export type PlayMode = 'vs_stockfish' | 'otb' | 'solo_study';

interface PlayArenaViewProps {
  initialMode?: PlayMode;
  onBack: () => void;
  onAnalyzeGame: (pgn: string, metadata: GameMetadata) => void;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatEvalScore(line?: MultiPvCandidate): string {
  if (!line) return '0.00';
  if (line.mate !== null && line.mate !== undefined) {
    return line.mate > 0 ? `+M${line.mate}` : `-M${Math.abs(line.mate)}`;
  }
  const cp = line.cp ?? 0;
  const pawns = (cp / 100).toFixed(2);
  return cp > 0 ? `+${pawns}` : pawns;
}

export const PlayArenaView: React.FC<PlayArenaViewProps> = ({
  initialMode = 'vs_stockfish',
  onBack,
  onAnalyzeGame,
}) => {
  const [mode, setMode] = useState<PlayMode>(initialMode);

  // Setup & configuration states
  const [botElo, setBotElo] = useState<number>(1200);
  const [humanColorPref, setHumanColorPref] = useState<'white' | 'black' | 'random'>('white');
  const [humanColor, setHumanColor] = useState<'w' | 'b'>('w');
  const [whiteName, setWhiteName] = useState<string>(t('Beyaz Oyuncu'));
  const [blackName, setBlackName] = useState<string>(t('Siyah Oyuncu'));
  const [selectedTimeId, setSelectedTimeId] = useState<string>('5+0');
  const [autoFlipOtb, setAutoFlipOtb] = useState<boolean>(false);

  // Chess game state
  const chessRef = useRef<Chess>(new Chess());
  const [fen, setFen] = useState<string>(() => chessRef.current.fen());
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [lastMoveSquares, setLastMoveSquares] = useState<{ from: string; to: string } | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [gameResultText, setGameResultText] = useState<string | null>(null);
  // Son yataya varan piyon için taş seçimi bekleniyor (yalnızca bu konumda geçerli)
  const [promotion, setPromotion] = useState<{ from: string; to: string; fen: string } | null>(null);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);

  // Clock state (in seconds)
  const activeTimeControl: TimeControlOption =
    TIME_CONTROL_OPTIONS.find((t) => t.id === selectedTimeId) ?? TIME_CONTROL_OPTIONS[0];
  const [whiteTime, setWhiteTime] = useState<number>(activeTimeControl.initialSeconds);
  const [blackTime, setBlackTime] = useState<number>(activeTimeControl.initialSeconds);
  const [clockRunning, setClockRunning] = useState<boolean>(false);

  // Solo study live engine state
  const [studyLines, setStudyLines] = useState<MultiPvCandidate[]>([]);
  const [isStudyEvaluating, setIsStudyEvaluating] = useState<boolean>(false);
  const [showSuggestionArrows, setShowSuggestionArrows] = useState<boolean>(true);

  // Çalışma modu: başlangıç konumu, yüklenen maç, geri alınmış hamleler ve tahta düzenleyici
  const [startFen, setStartFen] = useState<string>(START_FEN);
  const [importedGame, setImportedGame] = useState<LoadedGame | null>(null);
  const [redoMoves, setRedoMoves] = useState<string[]>([]);
  const [editor, setEditor] = useState<BoardSetup | null>(null);
  const [editorTool, setEditorTool] = useState<EditorTool>('wQ');
  const boardId = `play-board-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const isTimedMode = mode !== 'solo_study' && activeTimeControl.initialSeconds > 0;
  const currentTurn = chessRef.current.turn(); // 'w' | 'b'
  const isGameOver = Boolean(gameResultText) || chessRef.current.isGameOver();
  const engineAvailable = engineSupports(fen);
  const allMoves = [...moveHistory, ...redoMoves];
  const canAnalyze = !editor && allMoves.length > 0 && engineSupports(startFen);

  // Evaluate position in Solo Study mode whenever FEN changes
  useEffect(() => {
    if (mode !== 'solo_study') return;

    if (!engineSupports(fen)) {
      setStudyLines([]);
      setIsStudyEvaluating(false);
      return;
    }

    let cancelled = false;
    setIsStudyEvaluating(true);

    getStockfishService()
      .evaluatePositionMultiPv(fen, 12, 3)
      .then((lines) => {
        if (!cancelled) {
          setStudyLines(lines);
          setIsStudyEvaluating(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsStudyEvaluating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fen, mode]);

  // Check game over conditions from chess.js
  const evaluateGameEnd = useCallback((game: Chess) => {
    if (game.isCheckmate()) {
      const winner = game.turn() === 'w' ? t('Siyah') : t('Beyaz');
      setGameResultText(t('Şah Mat! {winner} kazandı.', { winner }));
      setClockRunning(false);
      return true;
    }
    if (game.isStalemate()) {
      setGameResultText(t('Pat! Oyun berabere.'));
      setClockRunning(false);
      return true;
    }
    if (game.isThreefoldRepetition()) {
      setGameResultText(t('Üçlü tekrar! Oyun berabere.'));
      setClockRunning(false);
      return true;
    }
    if (game.isInsufficientMaterial()) {
      setGameResultText(t('Yetersiz materyal! Oyun berabere.'));
      setClockRunning(false);
      return true;
    }
    if (game.isDraw()) {
      setGameResultText(t('Beraberlik!'));
      setClockRunning(false);
      return true;
    }
    return false;
  }, []);

  // Ticking chess clock
  useEffect(() => {
    if (!isTimedMode || !clockRunning || isGameOver) return;

    const timer = window.setInterval(() => {
      if (chessRef.current.turn() === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 1) {
            setClockRunning(false);
            setGameResultText(t('Beyazın süresi bitti! Siyah kazandı.'));
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 1) {
            setClockRunning(false);
            setGameResultText(t('Siyahın süresi bitti! Beyaz kazandı.'));
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isTimedMode, clockRunning, isGameOver]);

  // Start / reset a game
  const startNewGame = useCallback(
    (nextMode: PlayMode = mode) => {
      const fresh = new Chess();
      chessRef.current = fresh;
      setFen(fresh.fen());
      setMoveHistory([]);
      setLastMoveSquares(null);
      setSelectedSquare(null);
      setGameResultText(null);
      setIsBotThinking(false);
      setStudyLines([]);
      setPromotion(null);
      setStartFen(START_FEN);
      setImportedGame(null);
      setRedoMoves([]);
      setEditor(null);

      const tc =
        TIME_CONTROL_OPTIONS.find((t) => t.id === selectedTimeId) ?? TIME_CONTROL_OPTIONS[0];
      setWhiteTime(tc.initialSeconds);
      setBlackTime(tc.initialSeconds);
      setClockRunning(false);

      if (nextMode === 'vs_stockfish') {
        const resolvedColor: 'w' | 'b' =
          humanColorPref === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : humanColorPref === 'white'
            ? 'w'
            : 'b';
        setHumanColor(resolvedColor);
        setOrientation(resolvedColor === 'w' ? 'white' : 'black');
      } else {
        setOrientation('white');
      }
    },
    [mode, selectedTimeId, humanColorPref]
  );

  /** Çalışma tahtasını verilen konum ve hamlelerle açar; `ply` kadar hamle oynanmış olur. */
  const openStudyGame = (from: string, sans: string[], ply = sans.length) => {
    const game = replayGame(from, sans.slice(0, ply));
    const last = game.history({ verbose: true }).at(-1);
    chessRef.current = game;
    setStartFen(from);
    setFen(game.fen());
    setMoveHistory(game.history());
    setRedoMoves(sans.slice(ply));
    setLastMoveSquares(last ? { from: last.from, to: last.to } : null);
    setSelectedSquare(null);
    setGameResultText(null);
    setStudyLines([]);
    setPromotion(null);
    evaluateGameEnd(game);
  };

  const handleLoadGame = (game: LoadedGame) => {
    setImportedGame(game);
    openStudyGame(game.startFen, game.sans);
  };

  const handleStartFromEditor = () => {
    if (!editor) return;
    setImportedGame(null);
    openStudyGame(setupToFen(editor), []);
    setEditor(null);
  };

  const placeEditorPiece = (square: string, piece: PieceCode | null, from?: string) => {
    setEditor((prev) => {
      if (!prev) return prev;
      const board = { ...prev.board };
      if (from) delete board[from];
      if (piece) board[square] = piece;
      else delete board[square];
      return { ...prev, board, enPassant: '-' };
    });
  };

  const handleEditorSquareClick = (square: string) => {
    if (!editor) return;
    if (editorTool === 'move') {
      const piece = selectedSquare && editor.board[selectedSquare];
      if (piece && selectedSquare !== square) {
        placeEditorPiece(square, piece, selectedSquare);
        setSelectedSquare(null);
      } else {
        setSelectedSquare(editor.board[square] && selectedSquare !== square ? (square as Square) : null);
      }
      return;
    }
    placeEditorPiece(square, editorTool === 'erase' || editor.board[square] === editorTool ? null : editorTool);
  };

  // Switch mode cleanly
  const handleModeChange = (nextMode: PlayMode) => {
    setMode(nextMode);
    startNewGame(nextMode);
  };

  // Trigger Stockfish move when it is the bot's turn
  useEffect(() => {
    if (mode !== 'vs_stockfish' || isGameOver) return;
    if (chessRef.current.turn() === humanColor) return;

    let cancelled = false;
    setIsBotThinking(true);

    const thinkTimer = window.setTimeout(async () => {
      try {
        const botMove = await getStockfishService().getBotMove(chessRef.current.fen(), botElo);
        if (cancelled || !botMove) {
          if (!cancelled) setIsBotThinking(false);
          return;
        }

        const game = chessRef.current;
        const moverTurn = game.turn();
        const played = game.move({
          from: botMove.from,
          to: botMove.to,
          promotion: botMove.promotion || 'q',
        });

        if (played) {
          setFen(game.fen());
          setMoveHistory(game.history());
          setLastMoveSquares({ from: played.from, to: played.to });
          setSelectedSquare(null);

          if (isTimedMode) {
            setClockRunning(true);
            if (moverTurn === 'w') {
              setWhiteTime((t) => t + activeTimeControl.incrementSeconds);
            } else {
              setBlackTime((t) => t + activeTimeControl.incrementSeconds);
            }
          }

          evaluateGameEnd(game);
        }
      } finally {
        if (!cancelled) {
          setIsBotThinking(false);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(thinkTimer);
    };
  }, [
    fen,
    mode,
    humanColor,
    botElo,
    isGameOver,
    isTimedMode,
    activeTimeControl.incrementSeconds,
    evaluateGameEnd,
  ]);

  // Execute a human move on the board
  const makeHumanMove = useCallback(
    (sourceSquare: string, targetSquare: string, promotionPiece?: string): boolean => {
      if (isGameOver) return false;
      if (mode === 'vs_stockfish' && (isBotThinking || chessRef.current.turn() !== humanColor)) {
        return false;
      }

      const game = chessRef.current;
      const moverTurn = game.turn();
      if (!promotionPiece && isPromotionMove(game.fen(), sourceSquare, targetSquare)) {
        setSelectedSquare(null);
        setPromotion({ from: sourceSquare, to: targetSquare, fen: game.fen() });
        return false;
      }
      setPromotion(null);
      try {
        const move = game.move({
          from: sourceSquare,
          to: targetSquare,
          promotion: promotionPiece ?? 'q',
        });
        if (!move) return false;

        setFen(game.fen());
        setMoveHistory(game.history());
        setLastMoveSquares({ from: move.from, to: move.to });
        setSelectedSquare(null);
        // Geri alınan hamlenin aynısı oynanırsa devamı korunur, başka hamle yeni bir yol açar.
        setRedoMoves((prev) => (prev[0] === move.san ? prev.slice(1) : []));

        if (isTimedMode) {
          setClockRunning(true);
          if (moverTurn === 'w') {
            setWhiteTime((t) => t + activeTimeControl.incrementSeconds);
          } else {
            setBlackTime((t) => t + activeTimeControl.incrementSeconds);
          }
        }

        if (mode === 'otb' && autoFlipOtb) {
          setOrientation(game.turn() === 'w' ? 'white' : 'black');
        }

        evaluateGameEnd(game);
        return true;
      } catch {
        return false;
      }
    },
    [
      isGameOver,
      mode,
      isBotThinking,
      humanColor,
      isTimedMode,
      activeTimeControl.incrementSeconds,
      autoFlipOtb,
      evaluateGameEnd,
    ]
  );

  // Click-to-move handler
  const handleSquareClick = ({ square }: { piece: unknown; square: string }) => {
    if (isGameOver) return;
    if (mode === 'vs_stockfish' && (isBotThinking || chessRef.current.turn() !== humanColor)) {
      return;
    }

    const sq = square as Square;
    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }
      const moved = makeHumanMove(selectedSquare, sq);
      if (moved) return;
    }

    const piece = chessRef.current.get(sq);
    if (piece && piece.color === chessRef.current.turn()) {
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleUndo = () => {
    if (isBotThinking) return;
    const game = chessRef.current;
    if (game.history().length === 0) return;

    if (mode === 'solo_study') {
      openStudyGame(startFen, allMoves, moveHistory.length - 1);
      return;
    }

    if (mode === 'vs_stockfish') {
      // Undo both bot's reply and human's last move
      if (game.turn() === humanColor && game.history().length >= 2) {
        game.undo();
        game.undo();
      } else {
        game.undo();
      }
    } else {
      game.undo();
    }

    setFen(game.fen());
    setMoveHistory(game.history());
    setLastMoveSquares(null);
    setSelectedSquare(null);
    setGameResultText(null);
  };

  const handleResign = () => {
    if (isGameOver) return;
    setClockRunning(false);
    if (mode === 'vs_stockfish') {
      const winner = humanColor === 'w' ? t('Stockfish (Siyah)') : t('Stockfish (Beyaz)');
      setGameResultText(t('Terk ettiniz. {winner} kazandı.', { winner }));
    } else {
      const winner = currentTurn === 'w' ? blackName || t('Siyah') : whiteName || t('Beyaz');
      setGameResultText(t('Oyun terk edildi. {winner} kazandı.', { winner }));
    }
  };

  const handlePlayBestStudyMove = () => {
    const best = studyLines[0]?.bestMoveUci;
    if (!best || best.length < 4) return;
    makeHumanMove(best.slice(0, 2), best.slice(2, 4), best[4]);
  };

  const handleLaunchAnalysis = () => {
    if (mode === 'solo_study') {
      if (!canAnalyze) return;
      const studyPgn = buildStudyPgn(startFen, allMoves, importedGame);
      onAnalyzeGame(studyPgn, parsePgnMetadata(studyPgn));
      return;
    }
    const game = chessRef.current;
    const history = game.history();
    if (history.length === 0) return;

    const wName =
      mode === 'vs_stockfish'
        ? humanColor === 'w'
          ? t('Siz')
          : `Stockfish (${botElo} ELO)`
        : whiteName.trim() || t('Beyaz Oyuncu');

    const bName =
      mode === 'vs_stockfish'
        ? humanColor === 'b'
          ? t('Siz')
          : `Stockfish (${botElo} ELO)`
        : blackName.trim() || t('Siyah Oyuncu');

    const pgn = game.pgn();
    const metadata: GameMetadata = {
      white: { name: wName },
      black: { name: bName },
      event:
        mode === 'vs_stockfish'
          ? t('Stockfish ({botElo} ELO) Karşısında Maç', { botElo })
          : t('Yüz Yüze Maç'),
      result: '*',
      pgn,
    };
    onAnalyzeGame(pgn, metadata);
  };

  // Build square styles (last move, selected piece, legal targets)
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (lastMoveSquares && !editor) {
    squareStyles[lastMoveSquares.from] = { backgroundColor: 'rgba(250, 204, 21, 0.25)' };
    squareStyles[lastMoveSquares.to] = { backgroundColor: 'rgba(250, 204, 21, 0.42)' };
  }
  if (selectedSquare) {
    squareStyles[selectedSquare] = { backgroundColor: 'rgba(56, 189, 248, 0.45)' };
    const legalMoves = editor ? [] : chessRef.current.moves({ square: selectedSquare, verbose: true });
    for (const m of legalMoves) {
      squareStyles[m.to] = {
        background: m.captured
          ? 'radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.65) 60%)'
          : 'radial-gradient(circle, rgba(16, 185, 129, 0.65) 22%, transparent 25%)',
      };
    }
  }

  // Best move arrow in Solo Study mode (respects user toggle)
  const studyArrows: Arrow[] = [];
  if (
    mode === 'solo_study' &&
    showSuggestionArrows &&
    !editor &&
    studyLines[0]?.bestMoveUci &&
    studyLines[0].bestMoveUci.length >= 4
  ) {
    const uci = studyLines[0].bestMoveUci;
    studyArrows.push({
      startSquare: uci.slice(0, 2),
      endSquare: uci.slice(2, 4),
      color: 'rgba(16, 185, 129, 0.85)',
    });
  }

  const topPlayerLabel =
    orientation === 'white'
      ? mode === 'vs_stockfish'
        ? humanColor === 'b'
          ? t('Siz (Siyah)')
          : getBotLabelForElo(botElo)
        : mode === 'otb'
        ? blackName.trim() || t('Siyah Oyuncu')
        : t('Siyah Taşlar')
      : mode === 'vs_stockfish'
      ? humanColor === 'w'
        ? t('Siz (Beyaz)')
        : getBotLabelForElo(botElo)
      : mode === 'otb'
      ? whiteName.trim() || t('Beyaz Oyuncu')
      : t('Beyaz Taşlar');

  const bottomPlayerLabel =
    orientation === 'white'
      ? mode === 'vs_stockfish'
        ? humanColor === 'w'
          ? t('Siz (Beyaz)')
          : getBotLabelForElo(botElo)
        : mode === 'otb'
        ? whiteName.trim() || t('Beyaz Oyuncu')
        : t('Beyaz Taşlar')
      : mode === 'vs_stockfish'
      ? humanColor === 'b'
        ? t('Siz (Siyah)')
        : getBotLabelForElo(botElo)
      : mode === 'otb'
      ? blackName.trim() || t('Siyah Oyuncu')
      : t('Siyah Taşlar');

  const topClockSeconds = orientation === 'white' ? blackTime : whiteTime;
  const bottomClockSeconds = orientation === 'white' ? whiteTime : blackTime;
  const isTopTurn = orientation === 'white' ? currentTurn === 'b' : currentTurn === 'w';
  const isBottomTurn = !isTopTurn;

  return (
    <div className="min-h-dvh bg-chess-dark text-gray-100 flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-chess-border/70 bg-chess-dark/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('Ana Sayfa')}</span>
          </button>

          {/* Mode Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-chess-surface border border-chess-border">
            <button
              type="button"
              onClick={() => handleModeChange('vs_stockfish')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'vs_stockfish'
                  ? 'bg-chess-accent text-chess-dark font-bold shadow'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              <Bot className="hidden sm:block w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t('Stockfish ile Oyna')}</span>
              <span className="lg:hidden">Bot</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('otb')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'otb'
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              <Users className="hidden sm:block w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t('Yüz Yüze (2 Kişi)')}</span>
              <span className="lg:hidden">{t('2 Kişi')}</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('solo_study')}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'solo_study'
                  ? 'bg-emerald-500 text-slate-950 font-bold shadow'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              <Compass className="hidden sm:block w-3.5 h-3.5" />
              <span className="hidden lg:inline">{t('Tek Başına Çalış')}</span>
              <span className="lg:hidden">{t('Çalış')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLaunchAnalysis}
            disabled={!canAnalyze}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t('Oyunu Analiz Et')}</span>
            <span className="lg:hidden">{t('Analiz')}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Center: Board + Clocks */}
        <div className="lg:col-span-7 space-y-3">
          {/* Top Player Bar */}
          <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-chess-card border border-chess-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-3 h-3 rounded-full shrink-0 border ${
                  orientation === 'white'
                    ? 'bg-gray-900 border-gray-500'
                    : 'bg-white border-gray-300'
                }`}
              />
              <span className="text-sm font-bold text-white truncate">{topPlayerLabel}</span>
              {isBotThinking && isTopTurn && mode === 'vs_stockfish' && (
                <span className="text-[11px] text-chess-accent animate-pulse font-medium">
                  {t('Düşünüyor...')}
                </span>
              )}
            </div>
            {isTimedMode && (
              <div
                className={`px-3 py-1 rounded-lg font-mono text-sm font-bold flex items-center gap-1.5 border ${
                  isTopTurn && clockRunning
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                    : 'bg-chess-surface border-chess-border text-gray-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatClock(topClockSeconds)}</span>
              </div>
            )}
          </div>

          {/* Board */}
          <div className="relative w-full aspect-square max-w-[min(88vw,46dvh)] sm:max-w-[460px] lg:max-w-[min(500px,58dvh)] mx-auto rounded-2xl overflow-hidden border-2 border-chess-border shadow-2xl">
            <Chessboard
              options={{
                id: boardId,
                position: editor ? setupToFen(editor) : fen,
                boardOrientation: orientation,
                allowDragging:
                  Boolean(editor) ||
                  (!isGameOver && (mode !== 'vs_stockfish' || (!isBotThinking && currentTurn === humanColor))),
                onPieceDrop: ({ piece, sourceSquare, targetSquare }) => {
                  if (editor) {
                    if (targetSquare === sourceSquare) return false;
                    setSelectedSquare(null);
                    if (targetSquare) placeEditorPiece(targetSquare, piece.pieceType as PieceCode, sourceSquare);
                    else placeEditorPiece(sourceSquare, null);
                    return true;
                  }
                  return targetSquare ? makeHumanMove(sourceSquare, targetSquare) : false;
                },
                onSquareClick: editor ? ({ square }) => handleEditorSquareClick(square) : handleSquareClick,
                arrows: studyArrows,
                squareStyles,
                darkSquareStyle: { backgroundColor: '#769656' },
                lightSquareStyle: { backgroundColor: '#eeeed2' },
                animationDurationInMs: 150,
              }}
            />

            {promotion && promotion.fen === fen && !isGameOver && !editor && (
              <PromotionPicker
                color={currentTurn}
                onPick={(piece) => makeHumanMove(promotion.from, promotion.to, piece)}
                onCancel={() => setPromotion(null)}
              />
            )}

            {gameResultText && !editor && (
              <div className="absolute inset-x-4 bottom-4 z-20 p-4 rounded-xl bg-chess-dark/95 border border-chess-accent/60 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                  <Trophy className="w-5 h-5 text-chess-accent shrink-0" />
                  <span>{gameResultText}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLaunchAnalysis}
                    disabled={!canAnalyze}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-40"
                  >
                    {t('Analiz Et')}
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewGame()}
                    className="px-3 py-1.5 rounded-lg bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-200 font-semibold text-xs cursor-pointer"
                  >
                    {t('Yeni Oyun')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Player Bar */}
          <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-chess-card border border-chess-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-3 h-3 rounded-full shrink-0 border ${
                  orientation === 'white'
                    ? 'bg-white border-gray-300'
                    : 'bg-gray-900 border-gray-500'
                }`}
              />
              <span className="text-sm font-bold text-white truncate">{bottomPlayerLabel}</span>
              {isBotThinking && isBottomTurn && mode === 'vs_stockfish' && (
                <span className="text-[11px] text-chess-accent animate-pulse font-medium">
                  {t('Düşünüyor...')}
                </span>
              )}
            </div>
            {isTimedMode && (
              <div
                className={`px-3 py-1 rounded-lg font-mono text-sm font-bold flex items-center gap-1.5 border ${
                  isBottomTurn && clockRunning
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                    : 'bg-chess-surface border-chess-border text-gray-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatClock(bottomClockSeconds)}</span>
              </div>
            )}
          </div>

          {/* Board Action Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={moveHistory.length === 0 || isBotThinking || Boolean(editor)}
              className="px-3.5 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-200 disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>{t('Geri Al')}</span>
            </button>

            {mode === 'solo_study' && (
              <button
                type="button"
                onClick={() => openStudyGame(startFen, allMoves, moveHistory.length + 1)}
                disabled={redoMoves.length === 0 || Boolean(editor)}
                className="px-3.5 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-200 disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
              >
                <Redo2 className="w-3.5 h-3.5" />
                <span>{t('İleri Al')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
              className="px-3.5 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer flex items-center gap-1.5"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{t('Tahtayı Çevir')}</span>
            </button>

            <button
              type="button"
              onClick={() => startNewGame()}
              className="px-3.5 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('Yeni Oyun')}</span>
            </button>

            {mode !== 'solo_study' && !isGameOver && moveHistory.length > 0 && (
              <button
                type="button"
                onClick={handleResign}
                className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold text-red-300 cursor-pointer flex items-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t('Terk Et')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Mode Settings + Live Engine / Move History */}
        <div className="lg:col-span-5 space-y-4">
          {/* VS STOCKFISH SETTINGS */}
          {mode === 'vs_stockfish' && (
            <div className="p-5 rounded-2xl bg-chess-card border border-chess-border space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-chess-accent" />
                  <span>{t('Stockfish Seviyesi & Ayarlar')}</span>
                </h2>
                <span className="px-2.5 py-1 rounded-lg bg-chess-accent/15 border border-chess-accent/40 text-chess-accent text-xs font-mono font-bold">
                  {botElo} ELO
                </span>
              </div>

              {/* ELO Slider 100 - 3200 */}
              <div className="space-y-2">
                <input
                  type="range"
                  min={100}
                  max={3200}
                  step={100}
                  value={botElo}
                  onChange={(e) => setBotElo(Number(e.target.value))}
                  className="w-full accent-chess-accent cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-gray-400 font-mono">
                  <span>100</span>
                  <span>800</span>
                  <span>1600</span>
                  <span>2400</span>
                  <span>3200</span>
                </div>
                <div className="text-xs text-gray-300 font-medium">
                  {t('Seçili Bot:')} <strong className="text-white">{getBotLabelForElo(botElo)}</strong>
                </div>
              </div>

              {/* Quick Bot Presets */}
              <div className="grid grid-cols-2 gap-1.5">
                {BOT_PRESETS.map((bot) => (
                  <button
                    key={bot.elo}
                    type="button"
                    onClick={() => setBotElo(bot.elo)}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      botElo === bot.elo
                        ? 'bg-chess-accent/15 border-chess-accent/60 text-white'
                        : 'bg-chess-surface/80 hover:bg-chess-cardHover border-chess-border text-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate">{t(bot.name)}</span>
                      <span className="text-[11px] font-mono text-chess-accent">{bot.elo}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Color & Time Control */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-chess-border/60">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1.5 font-medium">
                    {t('Tarafınız')}
                  </label>
                  <div className="flex gap-1">
                    {(['white', 'black', 'random'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setHumanColorPref(c)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          humanColorPref === c
                            ? 'bg-chess-accent text-chess-dark border-chess-accent font-bold'
                            : 'bg-chess-surface border-chess-border text-gray-300'
                        }`}
                      >
                        {c === 'white' ? t('Beyaz') : c === 'black' ? t('Siyah') : t('Rastgele')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-gray-400 mb-1.5 font-medium">
                    {t('Süre Koşulu')}
                  </label>
                  <select
                    value={selectedTimeId}
                    onChange={(e) => setSelectedTimeId(e.target.value)}
                    className="w-full bg-chess-surface border border-chess-border rounded-lg px-2.5 py-1.5 text-xs text-gray-100 outline-none"
                  >
                    {TIME_CONTROL_OPTIONS.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {t(tc.label)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startNewGame('vs_stockfish')}
                className="w-full py-2.5 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t('Bu Ayarlarla Maça Başla')}</span>
              </button>
            </div>
          )}

          {/* TWO-PLAYER OTB SETTINGS */}
          {mode === 'otb' && (
            <div className="p-5 rounded-2xl bg-chess-card border border-chess-border space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>{t('Yüz Yüze Maç Ayarları')}</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1 font-medium">
                    {t('Beyaz Oyuncu Adı')}
                  </label>
                  <input
                    type="text"
                    value={whiteName}
                    onChange={(e) => setWhiteName(e.target.value)}
                    placeholder={t('Beyaz Oyuncu')}
                    className="w-full bg-chess-surface border border-chess-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1 font-medium">
                    {t('Siyah Oyuncu Adı')}
                  </label>
                  <input
                    type="text"
                    value={blackName}
                    onChange={(e) => setBlackName(e.target.value)}
                    placeholder={t('Siyah Oyuncu')}
                    className="w-full bg-chess-surface border border-chess-border rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1 font-medium">
                    {t('Süre Koşulu')}
                  </label>
                  <select
                    value={selectedTimeId}
                    onChange={(e) => setSelectedTimeId(e.target.value)}
                    className="w-full bg-chess-surface border border-chess-border rounded-xl px-3 py-2 text-xs text-gray-100 outline-none"
                  >
                    {TIME_CONTROL_OPTIONS.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {t(tc.label)}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer py-2">
                  <input
                    type="checkbox"
                    checked={autoFlipOtb}
                    onChange={(e) => setAutoFlipOtb(e.target.checked)}
                    className="rounded accent-cyan-400"
                  />
                  <span>{t('Hamle sonrası tahtayı çevir')}</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => startNewGame('otb')}
                className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t('Süreyi & Maçı Sıfırla')}</span>
              </button>
            </div>
          )}

          {/* SOLO STUDY LIVE ENGINE GUIDANCE */}
          {mode === 'solo_study' && editor && (
            <BoardEditorPanel
              setup={editor}
              onChange={setEditor}
              tool={editorTool}
              onToolChange={(tool) => {
                setEditorTool(tool);
                setSelectedSquare(null);
              }}
              onStart={handleStartFromEditor}
              onCancel={() => {
                setEditor(null);
                setSelectedSquare(null);
              }}
            />
          )}

          {mode === 'solo_study' && !editor && (
            <StudyGamePanel
              fen={fen}
              getPgn={() => buildStudyPgn(startFen, allMoves, importedGame)}
              onLoad={handleLoadGame}
              onEdit={() => {
                setSelectedSquare(null);
                setPromotion(null);
                setEditor(setupFromFen(fen));
              }}
            />
          )}

          {mode === 'solo_study' && !editor && (
            <div className="p-5 rounded-2xl bg-chess-card border border-emerald-500/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>{t('Canlı Motor Rehberi (Çalışma Modu)')}</span>
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSuggestionArrows((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      showSuggestionArrows
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-chess-surface border-chess-border text-gray-400 hover:text-gray-200'
                    }`}
                    title={showSuggestionArrows ? t('Tahtadaki öneri okunu gizle') : t('Tahtadaki öneri okunu göster')}
                  >
                    {showSuggestionArrows ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('Öneri Oku: Açık')}</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{t('Öneri Oku: Kapalı')}</span>
                      </>
                    )}
                  </button>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold">
                    {!engineAvailable ? '–' : isStudyEvaluating ? '...' : formatEvalScore(studyLines[0])}
                  </span>
                </div>
              </div>

              <p className="text-xs text-gray-400 leading-relaxed">
                {rich('Tahtada istediğiniz hamleyi oynayın; Stockfish her hamleden sonra sıradaki taraf için {best} yeşil ok ile gösterir.', {
                  best: <strong className="text-emerald-300">{t('yapılması gereken en iyi hamleyi')}</strong>,
                })}
              </p>

              {/* Top Engine Lines */}
              <div className="space-y-2">
                {studyLines.length === 0 ? (
                  <div className="p-3 rounded-xl bg-chess-surface/60 border border-chess-border text-xs text-gray-400">
                    {!engineAvailable
                      ? t('Motor bu konumda kapalı: Stockfish taraf başına en fazla 16 taş ve 8 piyon destekler. Hamleler elle oynanabilir.')
                      : isStudyEvaluating
                      ? t('Stockfish pozisyonu analiz ediyor...')
                      : t('Hazır')}
                  </div>
                ) : (
                  studyLines.map((line, idx) => (
                    <div
                      key={line.multipv}
                      className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                        idx === 0
                          ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100'
                          : 'bg-chess-surface/70 border-chess-border text-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-chess-dark/80 text-[11px]">
                          {formatEvalScore(line)}
                        </span>
                        <span className="font-bold text-white shrink-0">{line.bestMoveSan}</span>
                        <span className="text-gray-400 truncate font-mono text-[11px]">
                          {line.pvSanList?.slice(1, 5).join(' ') || ''}
                        </span>
                      </div>
                      {idx === 0 && (
                        <button
                          type="button"
                          onClick={handlePlayBestStudyMove}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer"
                        >
                          {t('Oyna')}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Move History Card */}
          <div className="p-4 rounded-2xl bg-chess-card border border-chess-border">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                {t('Hamle Geçmişi')} ({moveHistory.length})
              </h3>
              <span className="text-[11px] text-gray-400">
                {t('Sıra:')} <strong className="text-white">{currentTurn === 'w' ? t('Beyaz') : t('Siyah')}</strong>
              </span>
            </div>
            {allMoves.length === 0 ? (
              <p className="text-xs text-gray-500 py-3 text-center">
                {t('Başlamak için tahtada bir hamle yapın.')}
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto flex flex-wrap gap-1.5 text-xs font-mono">
                {mode === 'solo_study' && (
                  <button
                    type="button"
                    disabled={Boolean(editor)}
                    onClick={() => openStudyGame(startFen, allMoves, 0)}
                    className="px-2 py-0.5 rounded bg-chess-surface border border-chess-border/70 text-gray-400 hover:text-white cursor-pointer"
                  >
                    {t('Başlangıç')}
                  </button>
                )}
                {allMoves.map((san, idx) => {
                  const label = `${moveNumberLabel(startFen, idx)}${san}`;
                  if (mode !== 'solo_study') {
                    return (
                      <span
                        key={`${san}-${idx}`}
                        className="px-2 py-0.5 rounded bg-chess-surface border border-chess-border/70 text-gray-200"
                      >
                        {label}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={`${san}-${idx}`}
                      type="button"
                      disabled={Boolean(editor)}
                      onClick={() => openStudyGame(startFen, allMoves, idx + 1)}
                      className={`px-2 py-0.5 rounded border cursor-pointer hover:text-white ${
                        idx === moveHistory.length - 1
                          ? 'bg-emerald-500/25 border-emerald-400/60 text-white'
                          : idx >= moveHistory.length
                          ? 'bg-transparent border-chess-border/50 text-gray-500'
                          : 'bg-chess-surface border-chess-border/70 text-gray-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
