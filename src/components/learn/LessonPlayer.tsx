import React, { useEffect, useId, useRef, useState } from 'react';
import { Chessboard, type Arrow } from 'react-chessboard';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, Lightbulb, RotateCcw, Target, Trophy, XCircle } from 'lucide-react';
import {
  checkLessonMove,
  chooseDefence,
  expectedAt,
  lessonChess,
  movesFrom,
  splitMarks,
  TONE_RGB,
  type Lesson,
  type LessonStep,
  type Tone,
} from '../../lib/learn';
import { playBrilliantSound, playMoveAnalysisSound, playMoveSound } from '../../lib/soundEffects';
import { PromotionPicker } from '../common/PromotionPicker';
import { ProgressBar } from './ProgressBar';
import { t } from '../../i18n';

interface LessonPlayerProps {
  lesson: Lesson;
  moduleTitle: string;
  modulePercent: number;
  totalPercent: number;
  hasNext: boolean;
  onComplete: () => void;
  onNext: () => void;
  onExit: () => void;
}

/** Tek bir adımı ilgilendiren her şey; adım değişince topluca sıfırlanır. */
interface Attempt {
  solved: boolean;
  /** Son oynanan hamle ve tahtanın o anki konumu. */
  played: { fen: string; from: string; to: string } | null;
  /** Kullanıcının oynadığı hamle sayısı. */
  ply: number;
  /** Sıra rakipte; cevabı birazdan oynanacak. */
  waiting: boolean;
  /** Mat pratiği bozulduysa nedeni. */
  failure: string | null;
  found: string[];
  feedback: 'none' | 'wrong' | 'illegal' | 'hint';
  mistakes: number;
  revealed: boolean;
}
const NEW_ATTEMPT: Attempt = {
  solved: false,
  played: null,
  ply: 0,
  waiting: false,
  failure: null,
  found: [],
  feedback: 'none',
  mistakes: 0,
  revealed: false,
};

const REPLY_DELAY_MS = 450;

const MISTAKES_BEFORE_REVEAL = 2;
const TONES = Object.keys(TONE_RGB) as Tone[];
const fill = (tone: Tone): React.CSSProperties => ({ backgroundColor: `rgba(${TONE_RGB[tone]}, 0.55)` });
const reachable = (isCapture: boolean): React.CSSProperties => ({
  background: isCapture
    ? `radial-gradient(circle, transparent 58%, rgba(${TONE_RGB.target}, 0.8) 60%)`
    : `radial-gradient(circle, rgba(${TONE_RGB.move}, 0.75) 24%, transparent 27%)`,
});
const toArrow = (uci: string, tone: Tone): Arrow => ({
  startSquare: uci.slice(0, 2),
  endSquare: uci.slice(2, 4),
  color: `rgb(${TONE_RGB[tone]})`,
});

function boardMarks(step: LessonStep, attempt: Attempt, selected: string | null) {
  const squares: Record<string, React.CSSProperties> = {};
  const arrows: Arrow[] = [];

  if (attempt.played) {
    squares[attempt.played.from] = { backgroundColor: 'rgba(250, 204, 21, 0.25)' };
    squares[attempt.played.to] = { backgroundColor: 'rgba(250, 204, 21, 0.5)' };
  } else {
    if (step.reach) for (const m of movesFrom(step.fen, step.reach)) squares[m.to] = reachable(Boolean(m.captured));
    for (const tone of TONES) {
      for (const s of splitMarks(step.squares?.[tone])) squares[s] = fill(tone);
      for (const a of splitMarks(step.arrows?.[tone])) arrows.push(toArrow(a, tone));
    }
  }
  for (const s of attempt.found) squares[s] = fill('move');
  if (attempt.revealed && !attempt.solved) {
    if (step.kind === 'move') arrows.push(toArrow(expectedAt(step, attempt.ply).answers[0], 'move'));
    if (step.kind === 'squares') for (const s of step.answers) squares[s] = fill('move');
  }
  if (selected) {
    squares[selected] = fill('info');
    for (const m of movesFrom(attempt.played?.fen ?? step.fen, selected)) squares[m.to] = reachable(Boolean(m.captured));
  }
  return { squares, arrows };
}

const secondaryButton =
  'min-h-11 flex items-center justify-center gap-1.5 px-4 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
const primaryButton =
  'flex-1 min-h-11 flex items-center justify-center gap-2 px-4 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark text-sm font-bold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  moduleTitle,
  modulePercent,
  totalPercent,
  hasNext,
  onComplete,
  onNext,
  onExit,
}) => {
  const [index, setIndex] = useState(0);
  /** Geçilmiş en ileri adım: geri dönülen soruyu yeniden çözmek gerekmez. */
  const [furthest, setFurthest] = useState(0);
  const [attempt, setAttempt] = useState<Attempt>(NEW_ATTEMPT);
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const boardId = `lesson-board-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const step = lesson.steps[index];
  const isTask = step.kind !== 'explain';
  const isMoveTask = step.kind === 'move' || step.kind === 'mate';
  const fen = attempt.played?.fen ?? step.fen;
  const isUnsolved = isTask && !attempt.solved && !finished;
  const isOpen = isUnsolved && !attempt.waiting && attempt.failure === null;
  // Mat pratiğinde takılan kullanıcı dersin kalanından mahrum kalmasın.
  const canSkip = attempt.failure !== null && attempt.mistakes >= MISTAKES_BEFORE_REVEAL;
  const canContinue = !isTask || attempt.solved || index < furthest || canSkip;
  const hint = step.kind === 'move' ? t(expectedAt(step, attempt.ply).hint) : step.kind === 'explain' ? '' : t(step.hint);

  // Rakibin cevabı: çok hamleli soruda yazılı hamle, mat pratiğinde en iyi kaçış.
  useEffect(() => {
    if (!attempt.waiting) return;
    const timer = window.setTimeout(() => {
      const scripted = step.kind === 'move' ? step.then?.[attempt.ply - 1]?.reply : undefined;
      const reply = scripted
        ? movesFrom(fen, scripted.slice(0, 2)).find((m) => m.lan === scripted)
        : chooseDefence(fen);
      if (!reply) return;
      playMoveAnalysisSound({ san: reply.san });
      const outOfMoves = step.kind === 'mate' && attempt.ply >= step.maxMoves;
      const failure =
        step.kind === 'mate' && reply.captured
          ? t('Rakip şah korumasız taşını aldı.')
          : outOfMoves
            ? t('Hamle hakkın bitti, şah hâlâ kaçıyor.')
            : null;
      setAttempt((a) => ({
        ...a,
        waiting: false,
        played: { fen: reply.after, from: reply.from, to: reply.to },
        failure,
        mistakes: a.mistakes + (failure ? 1 : 0),
      }));
    }, REPLY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [attempt.waiting, attempt.ply, fen, step]);

  const goTo = (next: number) => {
    setIndex(next);
    setFurthest((f) => Math.max(f, next));
    setAttempt(NEW_ATTEMPT);
    setSelected(null);
    setPromotion(null);
  };

  const advance = () => {
    if (index + 1 < lesson.steps.length) {
      goTo(index + 1);
      return;
    }
    setFinished(true);
    playBrilliantSound();
    onComplete();
  };

  const reject = (feedback: 'wrong' | 'illegal') => {
    setAttempt((a) => ({ ...a, feedback, mistakes: a.mistakes + (step.kind === 'mate' ? 0 : 1) }));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    boardRef.current?.animate(
      [0, -8, 8, -6, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 380, easing: 'ease-out' }
    );
  };

  const playMove = (from: string, to: string, piece?: string): boolean => {
    if ((step.kind !== 'move' && step.kind !== 'mate') || !isOpen || from === to) return false;
    setSelected(null);
    if (!piece && movesFrom(fen, from).some((m) => m.to === to && m.promotion)) {
      setPromotion({ from, to });
      return false;
    }
    const result = checkLessonMove(step, from, to, piece, { fen, ply: attempt.ply });
    if (result.kind !== 'correct') {
      reject(result.kind);
      return false;
    }
    playMoveAnalysisSound({ san: result.san });
    const ply = attempt.ply + 1;
    const position = lessonChess(result.fen);
    const solved = step.kind === 'mate' ? position.isCheckmate() : ply > (step.then?.length ?? 0);
    const failure = step.kind === 'mate' && position.isStalemate() ? t('Pat oldu: siyahın oynayacak hamlesi kalmadı.') : null;
    setAttempt((a) => ({
      ...a,
      ply,
      solved,
      failure,
      waiting: !solved && !failure,
      played: { fen: result.fen, from, to },
      feedback: 'none',
      revealed: false,
      // Mat pratiğinde yalnızca bozulan denemeler sayılır; çok hamleli soruda her hamle yeni bir sorudur.
      mistakes: step.kind === 'mate' ? a.mistakes + (failure ? 1 : 0) : 0,
    }));
    return true;
  };

  const onSquareClick = (square: string) => {
    if (!isOpen || promotion) return;
    if (step.kind === 'squares') {
      if (attempt.found.includes(square)) return;
      if (!step.answers.includes(square)) {
        reject('wrong');
        return;
      }
      playMoveSound();
      const found = [...attempt.found, square];
      setAttempt((a) => ({ ...a, found, feedback: 'none', solved: found.length === step.answers.length }));
      return;
    }
    const chess = lessonChess(fen);
    const isOwn = chess.get(square as Parameters<typeof chess.get>[0])?.color === chess.turn();
    if (isOwn) setSelected(square === selected ? null : square);
    else if (selected) playMove(selected, square);
  };

  const { squares, arrows } = boardMarks(step, attempt, selected);

  let message: { tone: string; icon: React.ReactNode; title: string; text: string } | null = null;
  if (isTask && attempt.solved) {
    message = {
      tone: 'border-emerald-500/50 bg-emerald-950/30',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      title: t('Doğru!'),
      text: t(step.success),
    };
  } else if (attempt.failure) {
    message = {
      tone: 'border-red-500/40 bg-red-950/20',
      icon: <XCircle className="w-5 h-5 text-red-400" />,
      title: t('Olmadı, bir daha dene'),
      text: attempt.failure,
    };
  } else if (isTask && attempt.feedback === 'hint') {
    message = {
      tone: 'border-amber-500/40 bg-amber-950/20',
      icon: <Lightbulb className="w-5 h-5 text-amber-400" />,
      title: t('İpucu'),
      text: hint,
    };
  } else if (isTask && attempt.feedback !== 'none') {
    message = {
      tone: 'border-red-500/40 bg-red-950/20',
      icon: <XCircle className="w-5 h-5 text-red-400" />,
      title: attempt.feedback === 'illegal' ? t('Bu taş oraya gidemez') : step.kind === 'move' ? t('Bu hamle değil') : t('Bu kare değil'),
      text: hint,
    };
  }

  return (
    <div className="min-h-dvh bg-chess-dark text-gray-100">
      <header className="sticky top-0 z-30 border-b border-chess-border/70 bg-chess-dark/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2 flex items-center gap-3">
          <button type="button" onClick={onExit} className={`shrink-0 ${secondaryButton}`}>
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Dersler')}</span>
          </button>
          <div className="min-w-0">
            <p className="text-[11px] text-gray-400 truncate">{moduleTitle}</p>
            <h1 className="text-sm sm:text-base font-bold text-white leading-tight">{t(lesson.title)}</h1>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-3 lg:py-6 grid grid-cols-1 max-lg:landscape:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[380px_minmax(0,1fr)] gap-3 lg:gap-8">
        <div
          ref={boardRef}
          className="relative max-lg:landscape:order-2 lg:order-2 w-full aspect-square max-w-[min(100%,calc(100dvh-320px))] max-lg:landscape:w-[min(55vw,calc(100dvh-84px))] max-lg:landscape:max-w-none max-lg:landscape:sticky max-lg:landscape:top-[72px] lg:max-w-[min(640px,calc(100dvh-120px))] mx-auto rounded-xl overflow-hidden border-2 border-chess-border shadow-2xl self-start"
        >
          <Chessboard
            options={{
              id: boardId,
              position: fen,
              boardOrientation: step.flip ? 'black' : 'white',
              allowDragging: isOpen && isMoveTask && !promotion,
              allowDrawingArrows: false,
              onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? playMove(sourceSquare, targetSquare) : false),
              onSquareClick: ({ square }) => onSquareClick(square),
              arrows,
              squareStyles: squares,
              darkSquareStyle: { backgroundColor: '#769656' },
              lightSquareStyle: { backgroundColor: '#eeeed2' },
              animationDurationInMs: 180,
            }}
          />
          {promotion && (
            <PromotionPicker
              color={lessonChess(fen).turn()}
              onPick={(piece) => {
                setPromotion(null);
                playMove(promotion.from, promotion.to, piece);
              }}
              onCancel={() => setPromotion(null)}
            />
          )}
        </div>

        <div className="w-full max-w-[640px] mx-auto space-y-3">
          {finished ? (
            <section role="status" className="p-5 rounded-2xl bg-chess-card border border-chess-accent/40 space-y-5">
              <div className="flex items-start gap-3">
                <Trophy className="w-6 h-6 shrink-0 text-chess-accent" />
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-white">{modulePercent === 100 ? t('Modülü tamamladın!') : t('Dersi tamamladın!')}</h2>
                  <p className="text-sm text-gray-300 leading-relaxed">{t(lesson.benefit)}</p>
                </div>
              </div>
              <ProgressBar label={moduleTitle} percent={modulePercent} />
              <ProgressBar label={t('Tüm eğitim')} percent={totalPercent} />
              <div className="flex gap-2">
                <button type="button" onClick={onExit} className={hasNext ? secondaryButton : primaryButton}>
                  {t('Derslere Dön')}
                </button>
                {hasNext && (
                  <button type="button" onClick={onNext} className={primaryButton}>
                    <span>{t('Sonraki Ders')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </section>
          ) : (
            <>
              {/* Telefonda yer açmak için fayda yalnızca derse girişte görünür. */}
              <p className={`${index > 0 ? 'hidden lg:flex' : 'flex'} items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-chess-accent/10 border border-chess-accent/30 text-[13px] text-gray-100 leading-snug`}>
                <Target className="w-4 h-4 mt-0.5 shrink-0 text-chess-accent" />
                <span>
                  <strong className="text-chess-accent">{t('Kazancın:')}</strong> {t(lesson.benefit)}
                </span>
              </p>

              <div className="flex gap-1.5" role="img" aria-label={t('Adım {v} / {length}', { v: index + 1, length: lesson.steps.length })}>
                {lesson.steps.map((_, i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= index ? 'bg-chess-accent' : 'bg-chess-border'}`} />
                ))}
              </div>

              <div className="space-y-1">
                {isTask && (
                  <p className="flex justify-between text-xs font-bold text-amber-400 tabular-nums">
                    <span>{attempt.failure ? t('Deneme bitti') : attempt.solved ? t('Çözüldü') : t('Sıra sende')}</span>
                    {step.kind === 'mate' && (
                      <span className="text-gray-300">
                        {t('Hamle {i} / {n}', { i: attempt.ply, n: step.maxMoves })}
                      </span>
                    )}
                  </p>
                )}
                <p className="text-[15px] lg:text-base text-gray-100 leading-relaxed">{t(step.text)}</p>
              </div>

              {message && (
                <div role="status" className={`flex items-start gap-3 p-3 rounded-xl border ${message.tone}`}>
                  <span className="mt-0.5 shrink-0">{message.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{message.title}</p>
                    <p className="text-[13px] text-gray-300 leading-relaxed">{message.text}</p>
                  </div>
                </div>
              )}

              <div className="flex gap-2 max-lg:sticky max-lg:bottom-0 max-lg:py-2 max-lg:bg-chess-dark">
                <button type="button" aria-label={t('Önceki adım')} disabled={index === 0} onClick={() => goTo(index - 1)} className={secondaryButton}>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {step.kind === 'mate' && isUnsolved && attempt.ply > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttempt((a) => ({ ...NEW_ATTEMPT, mistakes: a.mistakes }));
                      setSelected(null);
                    }}
                    className={`flex-1 ${secondaryButton}`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t('Baştan')}</span>
                  </button>
                )}
                {isUnsolved && attempt.failure === null &&
                  (step.kind !== 'mate' && attempt.mistakes >= MISTAKES_BEFORE_REVEAL ? (
                    <button type="button" disabled={attempt.revealed} onClick={() => setAttempt((a) => ({ ...a, revealed: true }))} className={`flex-1 ${secondaryButton}`}>
                      <Eye className="w-4 h-4" />
                      <span>{t('Cevabı Göster')}</span>
                    </button>
                  ) : (
                    <button type="button" disabled={attempt.feedback !== 'none'} onClick={() => setAttempt((a) => ({ ...a, feedback: 'hint' }))} className={`flex-1 ${secondaryButton}`}>
                      <Lightbulb className="w-4 h-4" />
                      <span>{t('İpucu')}</span>
                    </button>
                  ))}
                {canContinue && (
                  <button type="button" onClick={advance} className={primaryButton}>
                    <span>{canSkip ? t('Geç') : index + 1 === lesson.steps.length ? t('Dersi Bitir') : t('Devam')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
