import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';
import { 
  ArrowLeft, 
  Copy, 
  Check, 
  Share2, 
  Volume2, 
  VolumeX, 
  BookOpen, 
  FlaskConical, 
  RotateCcw, 
  Undo2,
  X,
  Target,
  Flame,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Play,
  Pause,
  RotateCw,
  Pin,
  PinOff
} from 'lucide-react';
import type { 
  GameMetadata, 
  MoveAnalysis, 
  GameAnalysisResult, 
  ClassificationCount,
  EngineEvaluation,
  EngineProfileId,
  MoveClassification
} from '../../types/chess';
import { getStockfishService, consistentEvalPair } from '../../lib/stockfishService';
import { 
  classifyMove, 
  calculateAccuracy, 
  countClassifications, 
  generateCoachSummary,
  detectTurningPoint,
  detectMissedWins,
  calculatePhaseAdvice
} from '../../lib/moveClassifier';
import { detectOpening } from '../../lib/openingExplorer';
import { ENGINE_PROFILES, DEFAULT_PROFILE_ID } from '../../lib/engineProfiles';
import { 
  isSoundMuted, 
  toggleSoundMuted, 
  playMoveAnalysisSound, 
  playMoveSound 
} from '../../lib/soundEffects';
import { EvalBar } from './EvalBar';
import { MoveScoreStrip } from './MoveScoreStrip';
import { GameEndBanner } from './GameEndBanner';
import { detectGameEnd, endBadgesFor } from '../../lib/gameEnd';
import { normalizeScore } from '../../lib/evalDisplay';
import { BoardWithArrows } from './BoardWithArrows';
import { EvalGraph } from './EvalGraph';
import { MoveHistoryTable } from './MoveHistoryTable';
import { AnalysisControls } from './AnalysisControls';
import { GameSummaryCard } from './GameSummaryCard';
import { ClassificationBadge } from './ClassificationBadge';
import { ShareReportModal } from './ShareReportModal';
import { MistakePracticeModal } from './MistakePracticeModal';
import { MultiPvPanel } from './MultiPvPanel';
import { DebugTable } from './DebugTable';
import { MoveShareModal } from './MoveShareModal';

interface AnalysisViewProps {
  pgn: string;
  metadata: GameMetadata;
  onBack: () => void;
  onOpenFeedback?: () => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  pgn,
  metadata,
  onBack,
  onOpenFeedback,
}) => {
  const [copied, setCopied] = useState(false);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [profileId, setProfileId] = useState<EngineProfileId>(DEFAULT_PROFILE_ID);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [isRefining, setIsRefining] = useState(false);
  const [refineProgress, setRefineProgress] = useState({ done: 0, total: 0 });
  const [isMuted, setIsMuted] = useState<boolean>(() => isSoundMuted());
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isMoveShareModalOpen, setIsMoveShareModalOpen] = useState(false);
  const [isMistakeTrainerOpen, setIsMistakeTrainerOpen] = useState(false);
  // Kısa ekranlarda (küçük telefon) sabit tahta içeriğe yer bırakmaz; varsayılan olarak serbest başlar.
  // Telefon dik tutulduğunda yükseklik >= 720px ise sabit, değilse serbest. Kullanıcı üstteki düğmeyle değiştirebilir.
  const [isBoardPinned, setIsBoardPinned] = useState(
    () => typeof window === 'undefined' || window.innerHeight >= 720 || window.innerWidth >= 1024
  );
  const [isDebugMode, setIsDebugMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('debug') === '1' || params.get('debug') === 'true';
  });

  // Interactive Sandbox ("Ne Olurdu?") mode state
  const [isSandboxMode, setIsSandboxMode] = useState(false);
  const [sandboxFen, setSandboxFen] = useState<string>('');
  const [sandboxMoves, setSandboxMoves] = useState<{ san: string; from: string; to: string }[]>([]);
  const [sandboxEval, setSandboxEval] = useState<EngineEvaluation | null>(null);
  const [isSandboxThinking, setIsSandboxThinking] = useState(false);
  const [sandboxActiveMove, setSandboxActiveMove] = useState<MoveAnalysis | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const [sandboxSelected, setSandboxSelected] = useState<string | null>(null);
  const sandboxRequestIdRef = useRef<number>(0);
  // Her denenen hamleden ÖNCEKİ durum: "Geri Al" için (konum, motor değerlendirmesi, son hamle bilgisi).
  const sandboxHistoryRef = useRef<
    Array<{ fen: string; evalRes: EngineEvaluation | null; activeMove: MoveAnalysis | null }>
  >([]);

  // 1. Parse base moves and FEN sequence from PGN
  const { initialMoves, fens } = useMemo(() => {
    try {
      const chess = new Chess();
      chess.loadPgn(pgn);
      const history = chess.history({ verbose: true });

      const replay = new Chess();
      const fenList: string[] = [replay.fen()];
      const moveList: MoveAnalysis[] = [];

      for (let i = 0; i < history.length; i++) {
        const m = history[i];
        const fenBefore = replay.fen();
        replay.move(m);
        const fenAfter = replay.fen();
        fenList.push(fenAfter);

        moveList.push({
          moveNumber: Math.floor(i / 2) + 1,
          moveIndex: i,
          color: m.color,
          san: m.san,
          from: m.from,
          to: m.to,
          fenBefore,
          fenAfter,
        });
      }

      return { initialMoves: moveList, fens: fenList };
    } catch {
      return { initialMoves: [], fens: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'] };
    }
  }, [pgn]);

  // Analyzed moves state
  const [analyzedMoves, setAnalyzedMoves] = useState<MoveAnalysis[]>(initialMoves);
  const [currentStep, setCurrentStep] = useState<number>(0);

  // Sound playback tracking step changes
  const prevStepRef = useRef<number>(currentStep);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      prevStepRef.current = currentStep;
      return;
    }

    const prev = prevStepRef.current;
    prevStepRef.current = currentStep;

    if (!isSandboxMode) {
      if (currentStep > prev && currentStep > 0) {
        const move = analyzedMoves[currentStep - 1];
        const isGameOver = currentStep === fens.length - 1 && metadata.result !== '*';
        playMoveAnalysisSound(move, isGameOver);
      } else if (currentStep < prev) {
        playMoveSound();
      }
    }
  }, [currentStep, analyzedMoves, fens.length, metadata.result, isSandboxMode]);

  const handleToggleMute = useCallback(() => {
    const next = toggleSoundMuted();
    setIsMuted(next);
  }, []);

  // Detect Opening
  const openingInfo = useMemo(() => {
    const sans = analyzedMoves.map((m) => m.san);
    return detectOpening(sans, metadata);
  }, [analyzedMoves, metadata]);

  // Turning Point, Missed Wins & Phase Advice
  const turningPoint = useMemo(() => detectTurningPoint(analyzedMoves), [analyzedMoves]);
  const missedWins = useMemo(() => detectMissedWins(analyzedMoves), [analyzedMoves]);
  const phaseAdvice = useMemo(() => calculatePhaseAdvice(analyzedMoves), [analyzedMoves]);

  // Mistakes count for practice trainer
  const mistakesCount = useMemo(() => {
    return analyzedMoves.filter(
      (m) =>
        (m.classification === 'blunder' ||
          m.classification === 'mistake' ||
          m.classification === 'inaccuracy') &&
        Boolean(m.bestMoveUci && m.bestMoveUci !== '(none)')
    ).length;
  }, [analyzedMoves]);

  // Computed analysis summary (Accuracy, counts, coach)
  const analysisResult: GameAnalysisResult = useMemo(() => {
    const accuracy = calculateAccuracy(analyzedMoves);
    const counts = countClassifications(analyzedMoves);
    const coachSummary = generateCoachSummary(
      accuracy, 
      counts, 
      metadata.result, 
      turningPoint, 
      phaseAdvice
    );
    return { 
      moves: analyzedMoves, 
      accuracy, 
      counts, 
      coachSummary,
      turningPoint,
      missedWins,
      phaseAdvice,
    };
  }, [analyzedMoves, metadata.result, turningPoint, missedWins, phaseAdvice]);

  // Current FEN and active move
  const currentFen = fens[currentStep] || fens[0] || 'start';
  const activeMove = currentStep > 0 ? analyzedMoves[currentStep - 1] : undefined;

  // Run full game analysis with Stockfish
  const startFullAnalysis = useCallback(async () => {
    if (isAnalyzing || isRefining || fens.length === 0) return;

    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setRefineProgress({ done: 0, total: 0 });

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const profile = ENGINE_PROFILES[profileId] ?? ENGINE_PROFILES[DEFAULT_PROFILE_ID];
    const stockfish = getStockfishService();
    const allSans = initialMoves.map((item) => item.san);

    // Turns the engine evaluations into classified moves. `provisional` = first (shallow) pass:
    // a Brilliant needs the deep verification, so it is shown as Best until the deep pass confirms it.
    const buildMoves = (evals: EngineEvaluation[], provisional: boolean) => {
      const out = [...initialMoves];
      const winLossByIndex: number[] = [];
      for (let i = 0; i < out.length; i++) {
        const m = out[i];
        const rawBefore = evals[i];
        const rawAfter = evals[i + 1];
        if (!rawBefore || !rawAfter) continue;

        const [evalBefore, evalAfter] = consistentEvalPair(rawBefore, rawAfter);
        const r = classifyMove(
          m.san, m.from, m.to, m.color, m.fenBefore, m.fenAfter,
          evalBefore, evalAfter, i, allSans,
          { prevOpponentLoss: i > 0 ? winLossByIndex[i - 1] ?? 0 : 0, provisional }
        );
        winLossByIndex[i] = r.winChanceLoss;

        out[i] = {
          ...m,
          evalBefore: evalBefore.cp,
          evalAfter: evalAfter.cp,
          mateBefore: evalBefore.mate,
          mateAfter: evalAfter.mate,
          scoreBefore: evalBefore.score,
          scoreAfter: evalAfter.score,
          bestMoveUci: evalBefore.bestMoveUci,
          bestMoveSan: evalBefore.bestMoveSan,
          winChanceBefore: r.winChanceBefore,
          winChanceAfter: r.winChanceAfter,
          winChanceLoss: r.winChanceLoss,
          cpl: r.cpl,
          accuracy: r.accuracy,
          isBook: r.isBook,
          classification: r.classification,
          comment: r.comment,
          multiPvLines: evalBefore.lines,
        };
      }
      return out;
    };

    try {
      // Pass 1 (fast, shallow) for every position -> results are shown right away.
      // Pass 2 (deep) only for the critical positions -> labels are refined in the background.
      const evals = await stockfish.analyzePositions(fens, {
        depth: profile.firstPassDepth,
        refineDepth: profile.refineDepth,
        multiPv: profile.multiPv,
        criticalSwing: profile.criticalSwing,
        criticalGap: profile.criticalGap,
        moves: initialMoves.map((mv) => ({ from: mv.from, to: mv.to })),
        profileId,
        signal: controller.signal,
        onProgress: (prog) => {
          setAnalysisProgress(prog.percent);
        },
        onFirstPass: (firstEvals) => {
          if (controller.signal.aborted || firstEvals.length !== fens.length) return;
          setAnalyzedMoves(buildMoves(firstEvals, true));
          setAnalysisProgress(100);
          setIsAnalyzing(false);
          setIsRefining(true);
        },
        onRefineProgress: (p) => {
          if (!controller.signal.aborted) setRefineProgress(p);
        },
      });

      if (!controller.signal.aborted && evals.length === fens.length) {
        setAnalyzedMoves(buildMoves(evals, !profile.canAwardBrilliant));
        setAnalysisProgress(100);
      }
    } catch (err) {
      console.error('Analysis error:', err);
    } finally {
      setIsAnalyzing(false);
      setIsRefining(false);
    }
  }, [isAnalyzing, isRefining, fens, initialMoves, profileId]);

  // Stop analysis
  const stopAnalysis = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    getStockfishService().stop();
    setIsAnalyzing(false);
    setIsRefining(false);
  }, []);

  // Sandbox Mode Handlers
  const handleStartSandbox = () => {
    setIsPlaying(false);
    setIsSandboxMode(true);
    sandboxHistoryRef.current = [];
    setSandboxSelected(null);
    setSandboxFen(currentFen);
    setSandboxMoves([]);
    setSandboxActiveMove(null);
    setSandboxEval(null);
    setIsSandboxThinking(true);

    const reqId = ++sandboxRequestIdRef.current;
    getStockfishService().evaluatePosition(currentFen, 12, true).then((res) => {
      if (sandboxRequestIdRef.current === reqId) {
        setSandboxEval(res);
        setIsSandboxThinking(false);
      }
    });
  };

  const handleExitSandbox = () => {
    sandboxRequestIdRef.current++;
    sandboxHistoryRef.current = [];
    setSandboxSelected(null);
    setIsSandboxMode(false);
    setSandboxFen('');
    setSandboxMoves([]);
    setSandboxActiveMove(null);
    setSandboxEval(null);
    setIsSandboxThinking(false);
  };

  const handleResetSandbox = () => {
    sandboxHistoryRef.current = [];
    setSandboxSelected(null);
    setSandboxFen(currentFen);
    setSandboxMoves([]);
    setSandboxActiveMove(null);
    setIsSandboxThinking(true);

    const reqId = ++sandboxRequestIdRef.current;
    getStockfishService().evaluatePosition(currentFen, 12, true).then((res) => {
      if (sandboxRequestIdRef.current === reqId) {
        setSandboxEval(res);
        setIsSandboxThinking(false);
      }
    });
  };

  /** Son denenen hamleyi geri alır (her basışta bir hamle geri). */
  const handleUndoSandbox = () => {
    const snap = sandboxHistoryRef.current.pop();
    if (!snap) return;
    setSandboxSelected(null);

    // Süren hesaplamaların sonuçları artık geçersiz.
    const reqId = ++sandboxRequestIdRef.current;
    setSandboxFen(snap.fen);
    setSandboxMoves((prev) => prev.slice(0, -1));
    setSandboxActiveMove(snap.activeMove);
    playMoveSound();

    if (snap.evalRes) {
      setSandboxEval(snap.evalRes);
      setIsSandboxThinking(false);
    } else {
      // O konumun değerlendirmesi hamle oynandığında henüz bitmemişti: yeniden hesapla.
      setSandboxEval(null);
      setIsSandboxThinking(true);
      getStockfishService().evaluatePosition(snap.fen, 12, true).then((res) => {
        if (sandboxRequestIdRef.current === reqId) {
          setSandboxEval(res);
          setIsSandboxThinking(false);
        }
      });
    }
  };

  /** Dokunarak taşıma: önce taşa, sonra hedef kareye dokun. */
  const handleSandboxSquareClick = (square: string) => {
    if (!isSandboxMode) return;
    try {
      const chess = new Chess(sandboxFen);
      if (sandboxSelected && sandboxSelected !== square) {
        if (handleSandboxPieceDrop(sandboxSelected, square)) return; // hamle yapıldı (seçim temizlenir)
      }
      const piece = chess.get(square as never);
      setSandboxSelected(piece && piece.color === chess.turn() && sandboxSelected !== square ? square : null);
    } catch {
      setSandboxSelected(null);
    }
  };

  const sandboxLegalTargets = useMemo(() => {
    if (!isSandboxMode || !sandboxSelected) return [];
    try {
      return new Chess(sandboxFen)
        .moves({ square: sandboxSelected as never, verbose: true })
        .map((m) => ({ square: m.to as string, capture: !!m.captured || m.flags.includes('e') }));
    } catch {
      return [];
    }
  }, [isSandboxMode, sandboxSelected, sandboxFen]);

  const handleSandboxPieceDrop = (sourceSquare: string, targetSquare: string): boolean => {
    try {
      const chess = new Chess(sandboxFen);
      const move = chess.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: 'q',
      });
      if (!move) return false;

      const nextFen = chess.fen();
      const prevFen = sandboxFen;
      const prevEval = sandboxEval;
      sandboxHistoryRef.current.push({ fen: sandboxFen, evalRes: sandboxEval, activeMove: sandboxActiveMove });
      setSandboxSelected(null);

      setSandboxFen(nextFen);
      setSandboxMoves((prev) => [...prev, { san: move.san, from: sourceSquare, to: targetSquare }]);
      playMoveSound();

      // Check if played move matches previous engine best move
      const playedUci = `${sourceSquare}${targetSquare}`.toLowerCase();
      const bestUci = (prevEval?.bestMoveUci || '').toLowerCase().slice(0, 4);
      const isBest = bestUci.length >= 4 && playedUci === bestUci;

      // Optimistic classification on destination square
      const optimisticClassification: MoveClassification = isBest ? 'best' : 'good';
      setSandboxActiveMove({
        moveNumber: Math.floor(sandboxMoves.length / 2) + 1,
        moveIndex: sandboxMoves.length,
        color: move.color,
        san: move.san,
        from: sourceSquare,
        to: targetSquare,
        fenBefore: prevFen,
        fenAfter: nextFen,
        classification: optimisticClassification,
        comment: isBest ? 'Motorun önerdiği en güçlü hamle.' : 'Hamle oynandı.',
        bestMoveUci: prevEval?.bestMoveUci,
        bestMoveSan: prevEval?.bestMoveSan,
      });

      setIsSandboxThinking(true);
      const reqId = ++sandboxRequestIdRef.current;
      // Hamleden önceki konumun değerlendirmesi henüz bitmediyse (hızlı hamle) önce onu da hesapla;
      // aksi halde hamle hiçbir zaman gerçek sınıflandırılmaz ve "İyi" olarak takılı kalırdı.
      // Not: sandbox motoru tek iş parçacıklı; yeni istek eskisini durdurur. Bu yüzden iki hesap SIRAYLA yapılır.
      const stockfish = getStockfishService();
      (async () => {
        const before = prevEval ?? (await stockfish.evaluatePosition(prevFen, 12, true));
        if (sandboxRequestIdRef.current !== reqId) return; // bu arada başka hamle/geri alma oldu
        const res = await stockfish.evaluatePosition(nextFen, 12, true);
        return [before, res] as const;
      })().then((pair) => {
        if (!pair) return;
        const [before, res] = pair;
        if (sandboxRequestIdRef.current === reqId) {
          setSandboxEval(res);
          setIsSandboxThinking(false);

          // Once evaluation finishes, compute precise classification
          if (before && res) {
            const classRes = classifyMove(
              move.san,
              sourceSquare,
              targetSquare,
              move.color,
              prevFen,
              nextFen,
              before,
              res,
              sandboxMoves.length,
              sandboxMoves.map((m) => m.san)
            );

            setSandboxActiveMove({
              moveNumber: Math.floor(sandboxMoves.length / 2) + 1,
              moveIndex: sandboxMoves.length,
              color: move.color,
              san: move.san,
              from: sourceSquare,
              to: targetSquare,
              fenBefore: prevFen,
              fenAfter: nextFen,
              evalBefore: before.cp,
              evalAfter: res.cp,
              mateBefore: before.mate,
              mateAfter: res.mate,
              scoreBefore: before.score,
              scoreAfter: res.score,
              classification: classRes.classification,
              comment: classRes.comment,
              winChanceBefore: classRes.winChanceBefore,
              winChanceAfter: classRes.winChanceAfter,
              winChanceLoss: classRes.winChanceLoss,
              accuracy: classRes.accuracy,
              bestMoveUci: before.bestMoveUci,
              bestMoveSan: before.bestMoveSan,
            });
          }
        }
      });

      return true;
    } catch {
      return false;
    }
  };

  // Sandbox response arrow
  const sandboxArrows = useMemo(() => {
    if (!isSandboxMode || !sandboxEval?.bestMoveUci || sandboxEval.bestMoveUci === '(none)') {
      return undefined;
    }
    const from = sandboxEval.bestMoveUci.slice(0, 2);
    const to = sandboxEval.bestMoveUci.slice(2, 4);
    return [
      {
        startSquare: from,
        endSquare: to,
        color: 'rgba(38, 194, 163, 0.95)',
      },
    ];
  }, [isSandboxMode, sandboxEval]);

  // Jump to specific classification moves
  const lastJumpIndexRef = useRef<Record<string, number>>({});
  const handleSelectClassification = (key: keyof ClassificationCount) => {
    if (isSandboxMode) {
      handleExitSandbox();
    }
    const matchingIndices: number[] = [];
    analyzedMoves.forEach((m, idx) => {
      if (m.classification === key) {
        matchingIndices.push(idx + 1);
      }
    });

    if (matchingIndices.length === 0) return;

    const lastIdx = lastJumpIndexRef.current[key] ?? -1;
    const nextIdx = (lastIdx + 1) % matchingIndices.length;
    lastJumpIndexRef.current[key] = nextIdx;

    setCurrentStep(matchingIndices[nextIdx]);
  };

  // Navigation handlers
  const handleFirst = () => { if (isSandboxMode) handleExitSandbox(); setCurrentStep(0); };
  const handlePrev = () => { if (isSandboxMode) handleExitSandbox(); setCurrentStep((p) => Math.max(0, p - 1)); };
  const handleNext = () => { if (isSandboxMode) handleExitSandbox(); setCurrentStep((p) => Math.min(fens.length - 1, p + 1)); };
  const handleLast = () => { if (isSandboxMode) handleExitSandbox(); setCurrentStep(fens.length - 1); };
  const handleTogglePlay = () => {
    if (isSandboxMode) handleExitSandbox();
    if (!isPlaying && currentStep >= fens.length - 1) {
      setCurrentStep(0);
    }
    setIsPlaying((p) => !p);
  };
  const handleFlipBoard = () => setOrientation((p) => (p === 'white' ? 'black' : 'white'));

  // Auto-play timer (avoids nested setState inside updater and resets cleanly at end)
  useEffect(() => {
    if (!isPlaying || isSandboxMode) return;
    if (currentStep >= fens.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setCurrentStep((prev) => Math.min(fens.length - 1, prev + 1));
    }, 900);

    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStep, fens.length, isSandboxMode]);

  // Trigger analysis automatically on first load
  useEffect(() => {
    startFullAnalysis();
    return () => {
      stopAnalysis();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isSandboxMode) handleExitSandbox();
        setCurrentStep((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isSandboxMode) handleExitSandbox();
        setCurrentStep((p) => Math.min(fens.length - 1, p + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (isSandboxMode) handleExitSandbox();
        setCurrentStep(0);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (isSandboxMode) handleExitSandbox();
        setCurrentStep(fens.length - 1);
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (isSandboxMode) handleExitSandbox();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setOrientation((p) => (p === 'white' ? 'black' : 'white'));
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fens.length, handleToggleMute, isSandboxMode]);

  const handleCopyPgn = async () => {
    try {
      await navigator.clipboard.writeText(pgn);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Evaluation display scores
  // Telefonda tahta genişliği: sabitken ekran yüksekliğinin %40'ı ile sınırlı (altında içerik kalsın),
  // serbestken tüm genişlik. Oyuncu satırları ve kontroller tahtayla aynı genişlikte hizalanır.
  const boardColWidth = isBoardPinned
    ? 'max-w-[min(100%,37dvh)] sm:max-w-[min(72vw,46dvh)]'
    : 'max-w-[min(100%,560px)] sm:max-w-[min(72vw,560px)]';

  // Oyuncu satırları ve hızlı kontroller tahtadan bağımsız, daha geniştir (düğmeler ve isimler sığsın).
  const rowColWidth = 'max-w-[420px] sm:max-w-[440px]';

  // Oyunun nasıl bittiği (mat, terk, süre, pat, hamle tekrarı...). Son hamlede tahtada ve kartta gösterilir.
  const gameEnd = useMemo(
    () =>
      detectGameEnd({
        result: metadata.result,
        fens,
        pgn: metadata.pgn,
        whiteName: metadata.white.name,
        blackName: metadata.black.name,
      }),
    [metadata.result, metadata.pgn, metadata.white.name, metadata.black.name, fens]
  );
  const showGameEnd = !isSandboxMode && gameEnd !== null && fens.length > 1 && currentStep === fens.length - 1;
  const endBadges = useMemo(
    () => endBadgesFor(gameEnd, fens[fens.length - 1] ?? ''),
    [gameEnd, fens]
  );

  // Başlangıç konumunda (adım 0) ilk hamlenin "önceki" değerlendirmesi gösterilir.
  const firstMove = analyzedMoves[0];
  const barScore = isSandboxMode
    ? normalizeScore(sandboxEval ? { score: sandboxEval.score, cp: sandboxEval.cp, mate: sandboxEval.mate } : null)
    : activeMove
    ? normalizeScore({ score: activeMove.scoreAfter, cp: activeMove.evalAfter, mate: activeMove.mateAfter })
    : normalizeScore(
        firstMove ? { score: firstMove.scoreBefore, cp: firstMove.evalBefore, mate: firstMove.mateBefore } : null
      );
  const currentEvalCp = barScore?.cp ?? 0;
  const currentEvalMate = barScore?.mate ?? null;
  const hasBarEval = barScore !== null;
  const barIsCheckmate = (isSandboxMode ? sandboxActiveMove?.san : activeMove?.san)?.endsWith('#') ?? false;

  // Players
  const isWhiteBottom = orientation === 'white';
  const topPlayer = isWhiteBottom ? metadata.black : metadata.white;
  const bottomPlayer = isWhiteBottom ? metadata.white : metadata.black;
  const topPlayerWon = isWhiteBottom ? metadata.result === '0-1' : metadata.result === '1-0';
  const bottomPlayerWon = isWhiteBottom ? metadata.result === '1-0' : metadata.result === '0-1';

  // "Ne olurdu?" paneli: hem masaüstünde hem telefonda aynı panel gösterilir.
  const sandboxPanel = isSandboxMode ? (
              <div className="w-full max-w-[500px] p-3.5 rounded-2xl bg-indigo-950/40 border-2 border-indigo-500/60 shadow-xl space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FlaskConical className="w-4 h-4 text-indigo-400 animate-spin shrink-0" />
                    <span className="text-xs font-bold text-indigo-300">Varyant Deneme Modu</span>
                    <span className="hidden sm:inline text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                      Taşları sürükleyebilirsiniz
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleUndoSandbox}
                      disabled={sandboxMoves.length === 0}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-chess-card hover:bg-chess-cardHover border border-chess-border text-gray-200 hover:text-white text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-chess-card"
                      title="Son denenen hamleyi geri al"
                      aria-label="Son denenen hamleyi geri al"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Geri Al</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetSandbox}
                      className="p-1.5 rounded-lg bg-chess-card hover:bg-chess-cardHover border border-chess-border text-gray-300 hover:text-white text-xs cursor-pointer"
                      title="Pozisyonu Sıfırla"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleExitSandbox}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer shadow"
                    >
                      <X className="w-3 h-3" />
                      <span className="whitespace-nowrap">Analize Dön</span>
                    </button>
                  </div>
                </div>

                {/* Sandbox Realtime Status */}
                <div className="flex items-center justify-between text-xs bg-chess-surface/70 px-3 py-2 rounded-xl border border-indigo-500/30 font-mono">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-400">Değerlendirme:</span>
                    <span className="font-bold text-white">
                      {isSandboxThinking ? (
                        <span className="text-gray-400 animate-pulse">Hesaplanıyor...</span>
                      ) : sandboxEval?.mate ? (
                        <span className="text-amber-400">#{sandboxEval.mate > 0 ? `+${sandboxEval.mate}` : sandboxEval.mate}</span>
                      ) : (
                        <span className="text-emerald-400">
                          {((sandboxEval?.cp ?? 0) / 100 > 0 ? '+' : '') + ((sandboxEval?.cp ?? 0) / 100).toFixed(2)}
                        </span>
                      )}
                    </span>
                  </div>
                  {sandboxEval?.bestMoveSan && (
                    <div className="text-[11px] text-teal-300 font-sans">
                      Motor Yanıtı: <strong className="font-mono text-white">{sandboxEval.bestMoveSan}</strong>
                    </div>
                  )}
                </div>

                {sandboxActiveMove && <MoveScoreStrip move={sandboxActiveMove} />}

                {/* Sandbox Last Move Feedback (motor sonucu bekleniyorsa tahmini rozet gösterilmez) */}
                {sandboxActiveMove && isSandboxThinking && (
                  <div className="px-3 py-1.5 rounded-xl bg-chess-surface/60 border border-indigo-500/30 text-xs text-gray-400">
                    {sandboxActiveMove.san}: motor değerlendiriyor…
                  </div>
                )}
                {sandboxActiveMove?.classification && !isSandboxThinking && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-chess-surface/60 border border-indigo-500/30 text-xs animate-in fade-in">
                    <ClassificationBadge
                      classification={sandboxActiveMove.classification}
                      size="sm"
                    />
                    <span className="text-gray-200">
                      <strong className="text-white mr-1">{sandboxActiveMove.san}:</strong>
                      <span className="text-gray-300">{sandboxActiveMove.comment || 'Hamle oynandı.'}</span>
                    </span>
                  </div>
                )}

                {/* Sandbox Moves History */}
                {sandboxMoves.length > 0 && (
                  <div className="text-[11px] text-gray-300 flex items-center gap-1 flex-wrap">
                    <span className="text-gray-500">Denenen hat:</span>
                    {sandboxMoves.map((m, idx) => (
                      <span key={idx} className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-200 font-mono">
                        {m.san}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full max-w-[500px] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleStartSandbox}
                  className="w-full py-2 px-3 rounded-xl bg-chess-surface hover:bg-chess-surface/90 border border-chess-border hover:border-indigo-500/50 text-xs font-bold text-indigo-300 hover:text-indigo-200 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                  title="Farklı bir hamle denemek için serbest modu açın"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="sm:hidden">🧪 Ben oynasam? (Varyant Dene)</span>
                  <span className="hidden sm:inline">🧪 Bu hamleyi oynasaydım ne olurdu? (Varyant Dene)</span>
                </button>
              </div>
            );

  return (
    <div
      className={`bg-chess-dark text-gray-100 flex flex-col select-none min-h-dvh ${
        isBoardPinned ? 'lg:h-screen lg:supports-[height:100dvh]:h-[100dvh] lg:overflow-hidden' : ''
      }`}
    >
      {/* Top Navbar */}
      <header className="shrink-0 border-b border-chess-border/70 bg-chess-surface/90 backdrop-blur-md z-30">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-chess-accent" />
              <span className="hidden xs:inline sm:inline">Geri Dön</span>
            </button>

            <div className="h-4 w-px bg-chess-border hidden sm:block" />

            {/* Players summary */}
            <div className="hidden sm:flex items-center gap-2 text-xs">
              <span className="font-bold text-white truncate max-w-[130px]">
                {metadata.white.name}
              </span>
              <span className="text-gray-500 font-mono">({metadata.white.rating || '?'})</span>
              <span className="text-gray-500 font-bold">vs</span>
              <span className="font-bold text-white truncate max-w-[130px]">
                {metadata.black.name}
              </span>
              <span className="text-gray-500 font-mono">({metadata.black.rating || '?'})</span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Accuracy quick pill */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-lg bg-chess-surface border border-chess-border text-xs font-mono">
              <span className="text-gray-400">Doğruluk:</span>
              {isAnalyzing ? (
                <span className="text-chess-accent font-semibold animate-pulse">
                  Hesaplanıyor (%{analysisProgress})...
                </span>
              ) : isRefining ? (
                <span className="text-yellow-400 font-semibold animate-pulse" title="Sonuçlar hazır; kritik hamleler derin taramayla doğrulanıyor, etiketler güncellenebilir.">
                  Hassas tarama {refineProgress.done}/{refineProgress.total}…
                </span>
              ) : (
                <>
                  <span className="font-bold text-white">%{analysisResult.accuracy.white}</span>
                  <span className="text-gray-600">|</span>
                  <span className="font-bold text-white">%{analysisResult.accuracy.black}</span>
                </>
              )}
            </div>

            {/* Sound Mute Toggle */}
            <button
              type="button"
              onClick={handleToggleMute}
              className={`p-2.5 sm:p-2 rounded-lg border transition-colors cursor-pointer ${
                isMuted
                  ? 'bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20'
                  : 'bg-chess-card hover:bg-chess-cardHover border border-chess-border text-gray-300'
              }`}
              title={isMuted ? 'Sesi Aç (M)' : 'Sesi Kapat (M)'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-chess-accent" />}
            </button>

            {/* Mistake Practice Trainer Button */}
            {mistakesCount > 0 && (
              <button
                type="button"
                onClick={() => setIsMistakeTrainerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-bold text-amber-300 transition-colors cursor-pointer shadow-sm hover:border-amber-400"
                title="Hatalı pozisyonları bulmaca şeklinde çözün"
              >
                <Target className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">🎯 Hatalarımdan Öğren ({mistakesCount} Pozisyon)</span>
                <span className="sm:hidden font-mono font-bold">🎯 ({mistakesCount})</span>
              </button>
            )}

            {/* Hey Yaptığım Hamleye Bak! Social Move Share Button */}
            <button
              type="button"
              onClick={() => setIsMoveShareModalOpen(true)}
              className="inline-flex items-center gap-1 min-h-10 min-w-10 justify-center px-2 sm:min-h-0 sm:min-w-0 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-red-500/20 via-orange-500/20 to-amber-500/20 hover:from-red-500/30 hover:to-amber-500/30 border border-red-500/40 hover:border-red-500/60 text-xs font-black text-amber-300 transition-all cursor-pointer shadow-sm shadow-red-500/10"
              title="Hey yaptığım hamleye bak! (Instagram ve WhatsApp kartı)"
            >
              <Flame className="w-3.5 h-3.5 text-red-400 animate-pulse" />
              <span className="hidden md:inline">Hey yaptığım hamleye bak! 🔥</span>
              <span className="hidden sm:inline md:hidden font-bold">Paylaş</span>
            </button>

            {/* Share / Export Modal Button */}
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="inline-flex items-center gap-1 min-h-10 min-w-10 justify-center px-2 sm:min-h-0 sm:min-w-0 sm:px-3 py-1.5 rounded-lg bg-chess-accent/15 hover:bg-chess-accent/25 border border-chess-accent/40 text-xs font-bold text-chess-accent transition-colors cursor-pointer"
              title="Analiz Raporunu Paylaş ve İndir"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Paylaş &amp; İndir</span>
            </button>

            {/* Copy PGN Button */}
            <button
              type="button"
              onClick={handleCopyPgn}
              className="inline-flex items-center gap-1 min-h-10 min-w-10 justify-center px-2 sm:min-h-0 sm:min-w-0 sm:px-3 py-1.5 rounded-lg bg-chess-card hover:bg-chess-cardHover border border-chess-border text-xs text-gray-300 transition-colors cursor-pointer"
              title="Orijinal PGN'i Kopyala"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 hidden sm:inline">Kopyalandı!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">PGN</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Analysis Workspace (Fixed-viewport split pane so board is always visible) */}
      <main
        className={`max-w-7xl mx-auto w-full px-3 sm:px-6 py-2 sm:py-3 flex-1 flex flex-col ${
          isBoardPinned ? 'lg:min-h-0 lg:overflow-hidden' : ''
        }`}
      >
        <div
          className={`flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-2.5 lg:gap-5 ${
            isBoardPinned ? 'lg:min-h-0 lg:overflow-hidden' : ''
          }`}
        >
          {/* Left / Top Pane: Board + Eval Bar (Always visible, never scrolls off-screen) */}
          <div
            className={`lg:col-span-7 shrink-0 lg:h-full flex flex-col items-center lg:justify-center gap-1.5 sm:gap-2 pb-1 lg:pb-0 border-b border-chess-border/50 lg:border-b-0 overflow-hidden ${
              isBoardPinned ? 'sticky top-0 z-20 bg-chess-dark lg:static lg:z-auto' : ''
            }`}
          >
            {/* Opening Tag Banner */}
            {openingInfo && (
              <div className={`w-full ${rowColWidth} lg:max-w-[500px] flex items-center justify-between px-3 py-1 sm:py-1.5 rounded-xl bg-chess-surface border border-chess-border text-xs shadow-sm`}>
                <div className="flex items-center gap-2 overflow-hidden">
                  <BookOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-mono font-bold text-chess-accent shrink-0 text-[11px] sm:text-xs">
                    {openingInfo.eco}
                  </span>
                  <span className="text-gray-200 truncate font-semibold text-[11px] sm:text-xs">
                    {openingInfo.turkishName || openingInfo.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBoardPinned((p) => !p)}
                  title={isBoardPinned ? 'Tahtayı serbest bırak' : 'Tahtayı sabitle'}
                  className="lg:hidden inline-flex items-center gap-1 text-[11px] text-gray-300 bg-chess-card px-2.5 py-1.5 min-h-9 rounded-lg border border-chess-border shrink-0 font-medium ml-2 cursor-pointer"
                >
                  {isBoardPinned ? <Pin className="w-3 h-3 text-chess-accent" /> : <PinOff className="w-3 h-3" />}
                  <span>{isBoardPinned ? 'Sabit' : 'Serbest'}</span>
                </button>
              </div>
            )}

            {/* Top Player Info */}
            <div className={`w-full ${rowColWidth} lg:max-w-[500px] flex items-center justify-between text-xs px-1`}>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border shadow shrink-0 ${
                    isWhiteBottom ? 'bg-black border-gray-600' : 'bg-white border-gray-300'
                  }`}
                />
                <span className="font-bold text-white text-xs sm:text-sm truncate">{topPlayer.name}</span>
                {topPlayer.rating && (
                  <span className="text-gray-400 font-mono text-[11px]">({topPlayer.rating})</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {topPlayerWon && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[11px] border border-emerald-500/30 whitespace-nowrap shrink-0">
                    Kazandı ({metadata.result})
                  </span>
                )}
                {!openingInfo && (
                  <button
                    type="button"
                    onClick={() => setIsBoardPinned((p) => !p)}
                    title={isBoardPinned ? 'Tahtayı serbest bırak' : 'Tahtayı sabitle'}
                    className="lg:hidden inline-flex items-center gap-1 text-[11px] text-gray-300 bg-chess-card px-2.5 py-1.5 min-h-9 rounded-lg border border-chess-border shrink-0 font-medium cursor-pointer"
                  >
                    {isBoardPinned ? <Pin className="w-3 h-3 text-chess-accent" /> : <PinOff className="w-3 h-3" />}
                    <span>{isBoardPinned ? 'Sabit' : 'Serbest'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Board and Eval Bar Area */}
            <div className={`w-full ${boardColWidth} lg:max-w-[min(480px,54dvh)] flex flex-col lg:flex-row lg:items-stretch gap-1.5 lg:gap-3`}>
              {/* Eval Bar: telefonda tahtanın üstünde ince yatay şerit (yer kazandırır), masaüstünde dikey */}
              <div className="lg:hidden">
                <EvalBar
                  horizontal
                  cp={currentEvalCp}
                  mate={currentEvalMate}
                  hasEval={hasBarEval}
                  isCheckmate={barIsCheckmate}
                  orientation={orientation}
                />
              </div>
              <div className="hidden lg:block self-stretch">
                <EvalBar
                  cp={currentEvalCp}
                  mate={currentEvalMate}
                  hasEval={hasBarEval}
                  isCheckmate={barIsCheckmate}
                  orientation={orientation}
                  height="100%"
                />
              </div>

              {/* Chessboard with interactive arrows */}
              <div className="flex-1 min-w-0">
                <BoardWithArrows
                  fen={isSandboxMode ? sandboxFen : currentFen}
                  orientation={orientation}
                  activeMove={isSandboxMode ? (sandboxActiveMove ?? undefined) : activeMove}
                  showBestMoveArrow={!isSandboxMode}
                  isSandboxMode={isSandboxMode}
                  onPieceDrop={handleSandboxPieceDrop}
                  customArrows={isSandboxMode ? sandboxArrows : undefined}
                  endBadges={showGameEnd ? endBadges : undefined}
                  isEvaluating={isSandboxMode && isSandboxThinking}
                  onSquareClick={handleSandboxSquareClick}
                  selectedSquare={sandboxSelected}
                  legalTargets={sandboxLegalTargets}
                />
              </div>
            </div>

            {/* Bottom Player Info */}
            <div className={`w-full ${rowColWidth} lg:max-w-[500px] flex items-center justify-between text-xs px-1`}>
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border shadow shrink-0 ${
                    isWhiteBottom ? 'bg-white border-gray-300' : 'bg-black border-gray-600'
                  }`}
                />
                <span className="font-bold text-white text-xs sm:text-sm truncate">{bottomPlayer.name}</span>
                {bottomPlayer.rating && (
                  <span className="text-gray-400 font-mono text-[11px]">({bottomPlayer.rating})</span>
                )}
              </div>
              {bottomPlayerWon && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[11px] border border-emerald-500/30 whitespace-nowrap shrink-0">
                  Kazandı ({metadata.result})
                </span>
              )}
            </div>

            {/* Mobile Quick Playback Bar (always visible right under sticky board on mobile) */}
            <div className={`lg:hidden w-full ${rowColWidth} flex items-center gap-1.5`}>
              <button
                type="button"
                onClick={handleFirst}
                disabled={currentStep === 0}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-lg bg-chess-surface border border-chess-border text-gray-300 disabled:opacity-40 cursor-pointer"
                title="İlk hamle"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentStep === 0}
                className="flex-1 min-h-11 rounded-lg bg-chess-surface border border-chess-border text-gray-200 disabled:opacity-40 cursor-pointer flex items-center justify-center"
                title="Önceki hamle"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-11 min-w-12 px-3 rounded-lg bg-chess-accent text-chess-dark font-bold cursor-pointer flex items-center justify-center"
                title={isPlaying ? 'Duraklat' : 'Oynat'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentStep >= fens.length - 1}
                className="flex-1 min-h-11 rounded-lg bg-chess-surface border border-chess-border text-gray-200 disabled:opacity-40 cursor-pointer flex items-center justify-center"
                title="Sonraki hamle"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleLast}
                disabled={currentStep >= fens.length - 1}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-lg bg-chess-surface border border-chess-border text-gray-300 disabled:opacity-40 cursor-pointer"
                title="Son hamle"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleFlipBoard}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-lg bg-chess-surface border border-chess-border text-gray-300 cursor-pointer"
                title="Tahtayı çevir"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>

            {/* Desktop-only Sandbox & Move Explanation inside sticky board column */}
            <div className="hidden lg:flex lg:flex-col lg:items-center lg:gap-3 w-full">
            {sandboxPanel}

            {/* Oyun nasıl bitti? (yalnızca son hamlede) */}
            {showGameEnd && gameEnd && (
              <GameEndBanner info={gameEnd} result={metadata.result} className="w-full max-w-[500px]" />
            )}

            {/* Oynanan hamlenin değerlendirme puanı */}
            {!isSandboxMode && activeMove && (
              <MoveScoreStrip move={activeMove} className="w-full max-w-[500px] px-1" />
            )}

            {/* Move Explanation Bar (When not in sandbox) */}
            {!isSandboxMode && activeMove && (
              <div className={`w-full max-w-[500px] p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-md transition-all ${
                activeMove.classification === 'brilliant'
                  ? 'bg-cyan-950/40 border-cyan-400/50 shadow-cyan-500/10'
                  : activeMove.classification === 'blunder'
                  ? 'bg-red-950/20 border-red-500/40 shadow-red-500/5'
                  : 'bg-chess-card border-chess-border'
              }`}>
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  {activeMove.classification && (
                    <div className="shrink-0 mt-0.5 sm:mt-0">
                      <ClassificationBadge
                        classification={activeMove.classification}
                        size="md"
                      />
                    </div>
                  )}
                  <div className="text-xs text-gray-200 leading-snug">
                    <span className="font-bold text-white mr-1.5">{activeMove.san}:</span>
                    <span className={activeMove.classification === 'brilliant' ? 'text-cyan-200 font-medium' : 'text-gray-300'}>
                      {activeMove.comment || 'İyi hamle.'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  {activeMove.bestMoveSan && activeMove.bestMoveSan !== activeMove.san && (
                    <div className="text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 rounded-md font-mono">
                      En iyi: <strong className="font-bold">{activeMove.bestMoveSan}</strong>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsMoveShareModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-red-500/15 to-amber-500/15 hover:from-red-500/25 hover:to-amber-500/25 border border-red-500/35 text-[11px] font-bold text-amber-300 transition-colors cursor-pointer"
                    title="Bu hamleyi Instagram veya WhatsApp'ta paylaş"
                  >
                    <Flame className="w-3 h-3 text-red-400" />
                    <span>Paylaş 🔥</span>
                  </button>
                </div>
              </div>
            )}

            {/* Multi-PV & EvalGraph moved to right column so left board stays compact and sticky */}
            </div>
          </div>

          {/* Right / Bottom Pane: Independently scrollable Controls, Move Explanation, MultiPV, EvalGraph, Move List & Summary */}
          <div
            className={`lg:col-span-5 space-y-4 ${
              isBoardPinned ? 'pb-4 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-y-auto lg:pr-1' : ''
            }`}
          >
            {/* Telefon/dar ekran: Varyant Dene paneli (masaüstünde tahta sütununda gösterilir) */}
            <div className="lg:hidden w-full flex justify-center">{sandboxPanel}</div>

            {showGameEnd && gameEnd && (
              <GameEndBanner info={gameEnd} result={metadata.result} className="lg:hidden w-full" />
            )}

            {/* Mobile-only Move Score, Explanation & Sandbox */}
            {!isSandboxMode && activeMove && (
              <MoveScoreStrip move={activeMove} className="lg:hidden w-full px-1" />
            )}
            {!isSandboxMode && activeMove && (
              <div className={`lg:hidden w-full p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-md transition-all ${
                activeMove.classification === 'brilliant'
                  ? 'bg-cyan-950/40 border-cyan-400/50 shadow-cyan-500/10'
                  : activeMove.classification === 'blunder'
                  ? 'bg-red-950/20 border-red-500/40 shadow-red-500/5'
                  : 'bg-chess-card border-chess-border'
              }`}>
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  {activeMove.classification && (
                    <div className="shrink-0 mt-0.5 sm:mt-0">
                      <ClassificationBadge
                        classification={activeMove.classification}
                        size="md"
                      />
                    </div>
                  )}
                  <div className="text-xs text-gray-200 leading-snug">
                    <span className="font-bold text-white mr-1.5">{activeMove.san}:</span>
                    <span className={activeMove.classification === 'brilliant' ? 'text-cyan-200 font-medium' : 'text-gray-300'}>
                      {activeMove.comment || 'İyi hamle.'}
                    </span>
                  </div>
                </div>
                {activeMove.bestMoveSan && activeMove.bestMoveSan !== activeMove.san && (
                  <div className="text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-1 rounded-md font-mono self-end sm:self-center">
                    En iyi: <strong className="font-bold">{activeMove.bestMoveSan}</strong>
                  </div>
                )}
              </div>
            )}

            {/* Analysis Controls */}
            <AnalysisControls
              currentStep={currentStep}
              totalSteps={fens.length - 1}
              isPlaying={isPlaying}
              isAnalyzing={isAnalyzing}
              analysisProgress={analysisProgress}
              isRefining={isRefining}
              refineProgress={refineProgress}
              profileId={profileId}
              onFirst={handleFirst}
              onPrev={handlePrev}
              onNext={handleNext}
              onLast={handleLast}
              onTogglePlay={handleTogglePlay}
              onFlipBoard={handleFlipBoard}
              onStartAnalysis={startFullAnalysis}
              onStopAnalysis={stopAnalysis}
              onChangeProfile={setProfileId}
            />

            {/* Multi-PV Top 3 Engine Lines Panel */}
            <MultiPvPanel
              fen={isSandboxMode ? sandboxFen : currentFen}
              isSandboxMode={isSandboxMode}
              isAnalyzing={isAnalyzing}
            />

            {/* Evaluation Timeline Graph */}
            <EvalGraph
              moves={analyzedMoves}
              currentStep={currentStep}
              onSelectStep={setCurrentStep}
            />

            {/* Move History Table */}
            <MoveHistoryTable
              moves={analyzedMoves}
              currentStep={currentStep}
              onSelectStep={(step) => {
                if (isSandboxMode) handleExitSandbox();
                setCurrentStep(step);
              }}
              gameEnd={gameEnd}
              result={metadata.result}
            />

            {/* Game Summary & Classification Counts */}
            <GameSummaryCard
              metadata={metadata}
              accuracy={analysisResult.accuracy}
              counts={analysisResult.counts}
              coachSummary={analysisResult.coachSummary}
              turningPoint={analysisResult.turningPoint}
              missedWins={analysisResult.missedWins}
              phaseAdvice={analysisResult.phaseAdvice}
              isAnalyzing={isAnalyzing}
              analysisProgress={analysisProgress}
              onShare={() => setIsShareModalOpen(true)}
              onOpenMistakes={() => setIsMistakeTrainerOpen(true)}
              mistakesCount={mistakesCount}
              onSelectStep={(step) => {
                if (isSandboxMode) handleExitSandbox();
                setCurrentStep(step);
              }}
              onSelectClassification={handleSelectClassification}
            />
            {/* Developer Diagnostics Debug Table */}
            {isDebugMode && (
              <div className="w-full pt-2">
                <DebugTable
                  moves={analyzedMoves}
                  currentStep={currentStep}
                  onSelectStep={(step) => {
                    if (isSandboxMode) handleExitSandbox();
                    setCurrentStep(step);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Share & Export Report Modal */}
      <ShareReportModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        metadata={metadata}
        analysisResult={analysisResult}
        openingInfo={openingInfo}
      />

      {/* Mistake Practice Trainer Modal */}
      <MistakePracticeModal
        isOpen={isMistakeTrainerOpen}
        onClose={() => setIsMistakeTrainerOpen(false)}
        moves={analyzedMoves}
        onGoToMoveInGame={(moveIndex) => {
          setIsMistakeTrainerOpen(false);
          setCurrentStep(moveIndex + 1);
        }}
      />

      {/* Hey Yaptığım Hamleye Bak! Social Move Share Modal */}
      <MoveShareModal
        isOpen={isMoveShareModalOpen}
        onClose={() => setIsMoveShareModalOpen(false)}
        fen={isSandboxMode ? (sandboxFen || currentFen) : (currentFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')}
        activeMove={(isSandboxMode ? sandboxActiveMove : activeMove) ?? null}
        metadata={metadata}
        orientation={orientation}
      />

      {/* Footer */}
      <footer className="border-t border-chess-border/60 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-gray-500 bg-chess-surface/40 flex flex-col sm:flex-row items-center justify-between px-4 sm:px-6 gap-3">
        <div className="hidden sm:flex items-center gap-2">
          <span>Klavye: <kbd className="px-1.5 py-0.5 rounded bg-chess-card border border-chess-border text-gray-300">←</kbd> <kbd className="px-1.5 py-0.5 rounded bg-chess-card border border-chess-border text-gray-300">→</kbd>, <kbd className="px-1.5 py-0.5 rounded bg-chess-card border border-chess-border text-gray-300">Boşluk</kbd> Oynat, <kbd className="px-1.5 py-0.5 rounded bg-chess-card border border-chess-border text-gray-300">F</kbd> Çevir</span>
        </div>
        
        <div className="flex items-center gap-3 text-[11px] flex-wrap justify-center">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/15 border border-red-500/35 text-red-200 font-semibold shadow-sm">
            <img src="/turkish.png" alt="Türk Bayrağı" className="w-3.5 h-3.5 object-contain rounded-full shadow-sm" />
            <span>%100 Türk Geliştiriciler Tarafından Geliştirildi</span>
          </div>
          <span>Geliştiriciler: <a href="https://github.com/DevErennn/chess-analysis-site" target="_blank" rel="noreferrer" className="inline-flex items-center min-h-10 px-1 text-gray-400 hover:text-white underline font-medium">DevErennn & DevOnurrr</a></span>
          {onOpenFeedback && (
            <button
              type="button"
              onClick={onOpenFeedback}
              className="inline-flex items-center min-h-10 px-2 text-chess-accent hover:underline cursor-pointer"
            >
              💬 Görüş & Öneri
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsDebugMode((p) => !p)}
            className="inline-flex items-center min-h-10 px-2 text-amber-400 hover:text-amber-300 font-mono underline cursor-pointer"
          >
            {isDebugMode ? '🛠️ Debug Gizle' : '🛠️ Debug'}
          </button>
        </div>
      </footer>
    </div>
  );
};
