export type EngineProfileId = 'stockfish-16' | 'tactical-depth' | 'master-deep' | 'fast-scan';

export type MoveClassification = 
  | 'brilliant'   // !!
  | 'great'       // !
  | 'best'        // ⭐
  | 'excellent'   // ✅
  | 'good'        // 👍
  | 'book'        // 📖
  | 'forced'      // ➡ (tek yasal hamle)
  | 'inaccuracy'  // ?!
  | 'mistake'     // ?
  | 'miss'        // ❌
  | 'blunder';    // ??

export type EngineScore =
  | { type: 'cp'; cp: number }
  | { type: 'mate'; mateIn: number };

export interface MoveAnalysis {
  moveNumber: number;
  moveIndex: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore?: number; // centipawns from White's perspective (+ is white advantage)
  evalAfter?: number;  // centipawns from White's perspective
  mateBefore?: number | null; // mate in N from White's perspective
  mateAfter?: number | null;
  scoreBefore?: EngineScore;
  scoreAfter?: EngineScore;
  bestMoveUci?: string;
  bestMoveSan?: string;
  winChanceBefore?: number;
  winChanceAfter?: number;
  winChanceLoss?: number;
  cpl?: number; // Raw centipawn loss from player's POV
  accuracy?: number; // Accuracy for this individual move (0 - 100)
  isBook?: boolean;
  classification?: MoveClassification;
  comment?: string;
  multiPvLines?: MultiPvCandidate[];
}

export interface EngineLine {
  multipv: number;
  depth: number;
  score: EngineScore;
  pv: string[];
  bestMoveUci: string;
  bestMoveSan?: string;
}

export interface EngineEvaluation {
  cp?: number;
  mate?: number | null;
  score?: EngineScore;
  bestMoveUci: string;
  bestMoveSan?: string;
  depth: number;
  pv?: string;
  lines?: MultiPvCandidate[];
  /** First-pass (shallow) result kept when this position was re-searched deeper. */
  shallow?: EngineEvaluation;
}

export interface MultiPvCandidate {
  multipv: number;
  cp?: number;
  mate?: number | null;
  score?: EngineScore;
  bestMoveUci: string;
  bestMoveSan: string;
  depth: number;
  pv: string;
  pvSanList?: string[];
}

export interface TurningPoint {
  moveIndex: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  evalBefore: number;
  evalAfter: number;
  winChanceLoss: number;
  description: string;
}

export interface MissedWin {
  moveIndex: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  bestMoveSan?: string;
  description: string;
}

export interface PhaseAdvice {
  opening: { score: number; comment: string };
  middlegame: { score: number; comment: string };
  endgame: { score: number; comment: string };
  weakestPhase: 'opening' | 'middlegame' | 'endgame';
}

export interface ClassificationCount {
  brilliant: number;
  great: number;
  best: number;
  excellent: number;
  good: number;
  book: number;
  forced: number;
  inaccuracy: number;
  mistake: number;
  miss: number;
  blunder: number;
}

export interface GameAccuracy {
  white: number;
  black: number;
}

export interface GameAnalysisResult {
  moves: MoveAnalysis[];
  accuracy: GameAccuracy;
  counts: {
    white: ClassificationCount;
    black: ClassificationCount;
  };
  coachSummary: string;
  turningPoint?: TurningPoint | null;
  missedWins?: MissedWin[];
  phaseAdvice?: PhaseAdvice;
}

export interface GameMetadata {
  white: {
    name: string;
    rating?: string | number;
    avatar?: string;
  };
  black: {
    name: string;
    rating?: string | number;
    avatar?: string;
  };
  result: string; // "1-0", "0-1", "1/2-1/2", "*"
  date?: string;
  event?: string;
  timeControl?: string;
  eco?: string;
  opening?: string;
  pgn: string;
}

export interface ChessComGameSummary {
  url: string;
  pgn: string;
  timeControl: string;
  timeClass: string;
  endTime: number;
  rated: boolean;
  white: {
    username: string;
    rating: number;
    result: string;
  };
  black: {
    username: string;
    rating: number;
    result: string;
  };
}

export interface AnalysisProgress {
  percent: number;
  currentMove: number;
  totalMoves: number;
  isComplete: boolean;
}
