import { getItem, setItem } from './deviceStorage';
import { Chess, type Move, type Square } from 'chess.js';

/** move: gidilebilir/iyi, target: alınan veya tehdit edilen, focus: dikkat edilecek, info: ikinci grup */
export type Tone = 'move' | 'target' | 'focus' | 'info';

export const TONE_RGB: Record<Tone, string> = {
  move: '16, 185, 129',
  target: '239, 68, 68',
  focus: '250, 176, 5',
  info: '56, 132, 248',
};

/** Tahta işaretleri; kareler ve oklar boşlukla ayrılır: { move: 'e4 d4' }, { target: 'e4d5' } */
interface BoardMarks {
  fen: string;
  arrows?: Partial<Record<Tone, string>>;
  squares?: Partial<Record<Tone, string>>;
  /** Bu karedeki taşın gidebildiği kareler kurallardan hesaplanıp işaretlenir. */
  reach?: string;
  /** Tahtayı siyahın tarafından göster. */
  flip?: boolean;
}

interface TaskText {
  /** Yanlış denemede ve "İpucu" düğmesinde görünür. */
  hint: string;
  success: string;
}

export interface ExplainStep extends BoardMarks {
  kind: 'explain';
  text: string;
}
/** Tahtada doğru hamleyi oynama sorusu. */
export interface MoveStep extends BoardMarks, TaskText {
  kind: 'move';
  text: string;
  /** Kabul edilen hamleler (UCI); terfide taş harfi eklenir: e7e8q */
  answers: string[];
  /** Çok hamleli sorular: rakibin cevabı ve ardından beklenen hamle. */
  then?: Array<{ reply: string; answers: string[]; hint?: string }>;
}
/** Serbest pratik: rakip kaçar, kullanıcı hamle sınırı içinde mat eder. */
export interface MateStep extends BoardMarks, TaskText {
  kind: 'mate';
  text: string;
  maxMoves: number;
}
/** Tahtada doğru kareye/karelere dokunma sorusu; hepsi bulununca biter. */
export interface SquareStep extends BoardMarks, TaskText {
  kind: 'squares';
  text: string;
  answers: string[];
}
export type LessonStep = ExplainStep | MoveStep | MateStep | SquareStep;

export interface Lesson {
  id: string;
  title: string;
  /** Dersin maç kazandıran tek net faydası. */
  benefit: string;
  steps: LessonStep[];
}

export interface LearnModule {
  id: string;
  title: string;
  summary: string;
  /** Boşsa modül henüz hazırlanıyordur. */
  lessons: Lesson[];
}

export interface LearnLevel {
  id: number;
  title: string;
  focus: string;
  modules: LearnModule[];
}

// ---------------------------------------------------------------- tahta

/** Ders konumlarında şah bulunmayabilir; bu yüzden FEN doğrulaması kapalıdır. */
export const lessonChess = (fen: string): Chess => new Chess(fen, { skipValidation: true });

export const splitMarks = (marks: string | undefined): string[] => marks?.split(' ').filter(Boolean) ?? [];

export function movesFrom(fen: string, square: string): Move[] {
  return lessonChess(fen).moves({ square: square as Square, verbose: true });
}

export type MoveCheck = { kind: 'illegal' } | { kind: 'wrong' } | { kind: 'correct'; fen: string; san: string };

/** Kullanıcının `ply` numaralı hamlesi için kabul edilenler ve ipucu. */
export function expectedAt(step: MoveStep, ply: number): { answers: string[]; hint: string } {
  const later = ply > 0 ? step.then?.[ply - 1] : undefined;
  return { answers: later?.answers ?? step.answers, hint: later?.hint ?? step.hint };
}

/** `at`: çok hamleli sorularda o anki konum ve kullanıcının kaçıncı hamlesi olduğu. */
export function checkLessonMove(
  step: MoveStep | MateStep,
  from: string,
  to: string,
  promotion?: string,
  at: { fen: string; ply: number } = { fen: step.fen, ply: 0 }
): MoveCheck {
  const move = movesFrom(at.fen, from).find((m) => m.to === to && m.promotion === promotion);
  if (!move) return { kind: 'illegal' };
  if (step.kind === 'move' && !expectedAt(step, at.ply).answers.includes(move.lan)) return { kind: 'wrong' };
  return { kind: 'correct', fen: move.after, san: move.san };
}

/** Mat pratiğinde kaçan şah: taş alabilirse alır, tek hamlelik mattan kaçınır, merkeze ve geniş alana gider. */
export function chooseDefence(fen: string): Move | null {
  const score = (m: Move): number => {
    const next = lessonChess(m.after);
    const allowsMate = next.moves().some((san) => san.endsWith('#'));
    const file = m.to.charCodeAt(0) - 97;
    const rank = Number(m.to[1]) - 1;
    const centre = -Math.max(Math.abs(file - 3.5), Math.abs(rank - 3.5));
    return (m.captured ? 1000 : 0) - (allowsMate ? 100 : 0) + centre * 10 - (Math.abs(file - 3.5) + Math.abs(rank - 3.5));
  };
  const moves = lessonChess(fen).moves({ verbose: true });
  return moves.length === 0 ? null : moves.reduce((best, m) => (score(m) > score(best) ? m : best));
}

// ---------------------------------------------------------------- ilerleme

/** Tamamlanan ders kimlikleri. */
export type LearnProgress = ReadonlySet<string>;

const STORAGE_KEY = 'chess_review_learn_v1';

export function parseLearnProgress(raw: string | null): LearnProgress {
  try {
    const done: unknown = (JSON.parse(raw ?? 'null') as { done?: unknown } | null)?.done;
    return new Set(Array.isArray(done) ? done.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function loadLearnProgress(): LearnProgress {
  try {
    return parseLearnProgress(getItem(STORAGE_KEY));
  } catch {
    return new Set();
  }
}

export function saveLearnProgress(progress: LearnProgress): void {
  try {
    setItem(STORAGE_KEY, JSON.stringify({ done: [...progress] }));
  } catch {
    // Gizli sekme veya dolu depolama: ilerleme yalnızca bu oturumda tutulur.
  }
}

const moduleFraction = (module: LearnModule, done: LearnProgress): number =>
  module.lessons.length === 0 ? 0 : module.lessons.filter((l) => done.has(l.id)).length / module.lessons.length;

/** Modüllerin ortalaması. Hazırlanan modüller de sayılır; böylece yenisi yayımlanınca yüzde geriye düşmez. */
export function percentDone(modules: LearnModule[], done: LearnProgress): number {
  if (modules.length === 0) return 0;
  const average = modules.reduce((sum, m) => sum + moduleFraction(m, done), 0) / modules.length;
  // Son ders bitmeden %100 görünmesin.
  return average === 1 ? 100 : Math.min(99, Math.round(average * 100));
}

export function nextLesson(modules: LearnModule[], done: LearnProgress): Lesson | null {
  return modules.flatMap((m) => m.lessons).find((l) => !done.has(l.id)) ?? null;
}
