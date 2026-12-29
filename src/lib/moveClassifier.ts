import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import type {
  MoveAnalysis,
  MoveClassification,
  ClassificationCount,
  GameAccuracy,
  EngineEvaluation,
  EngineScore,
  TurningPoint,
  MissedWin,
  PhaseAdvice,
} from '../types/chess';
import { isBookMove, isNamedTheoryMove } from './openingExplorer';
import { explainMove } from './moveExplainer';
import { t, msg, pct } from '../i18n';

/**
 * Centralized thresholds for move classification and accuracy calculation.
 */
export const CLASSIFICATION_THRESHOLDS = {
  // Win probability loss thresholds (matching chess.com)
  EXCELLENT_MAX_LOSS: 2.0,   // Loss <= 2.0% -> Mükemmel (Excellent)
  GOOD_MAX_LOSS: 5.0,        // Loss <= 5.0% -> İyi (Good)
  INACCURACY_MAX_LOSS: 10.0, // Loss 5.0% - 10.0% -> Şüpheli (Inaccuracy)
  MISTAKE_MAX_LOSS: 20.0,    // Loss 10.0% - 20.0% -> Hata (Mistake)
  MISS_MIN_OPPONENT_LOSS: 10.0, // Opponent's previous move lost >= this (a mistake/blunder) -> a chance to capitalize
  MISS_MIN_LOSS: 5.0,           // The move must lose at least this much win% (inaccuracy level) to count as a failure to capitalize
  MISS_MIN_WIN_AFTER: 40.0,     // A miss is not outright losing the game (that stays a Mistake/Blunder)
  // Loss > 20.0% -> Büyük Hata (Blunder)

  // MultiPV gap thresholds (centipawns)
  GREAT_MIN_GAP_CP: 150,     // Line 1 is at least 150cp better than Line 2 -> Great (!)
  BRILLIANT_MIN_GAP_CP: 150, // Line 1 is at least 150cp better than Line 2 -> Brilliant (!!)

  // Brilliant move conditions
  BRILLIANT_MAX_LOSS: 5.0,           // A brilliant sacrifice must still be at least "Good" (chess.com: <=0.05 expected points lost)
  BRILLIANT_MAX_WIN_BEFORE: 90.0,    // Position must not be trivially won before
  BRILLIANT_MAX_MATE_IN: 6,          // A sacrifice leading to forced mate within N moves stays brilliant even if already winning
  // A sacrifice that cannot be accepted because of a forced mate: allowed in clearly better positions
  // too (above this the game is already decided and mate traps are everywhere).
  BRILLIANT_MATE_TRAP_MAX_WIN_BEFORE: 95.0,
  BRILLIANT_MIN_WIN_AFTER: 50.0,     // Must maintain at least equal standing after
  BRILLIANT_MIN_MATERIAL_SACRIFICE: 2, // Must sacrifice at least 2 pawn units

  // A non-top move that loses <= this much win% is still labelled Best
  NEAR_BEST_MAX_LOSS: 0.5,

  // Book move tolerance
  BOOK_MAX_LOSS: 12.0,       // Book moves (including gambits like Danish/King's Gambit) with <= 12% loss are classified as book
  BOOK_POPULAR_MAX_LOSS: 4.0, // Popular but unnamed continuations: book only while they cost next to nothing

  // Great move conditions  
  GREAT_TURN_AROUND_BEFORE: 45.0,    // winBefore < 45% (was losing/equal)
  GREAT_TURN_AROUND_AFTER: 55.0,     // winAfter >= 55% (now winning)
};

/**
 * Clamps centipawn evaluation into standard logistic curve range [-1000, 1000]
 */
export const clampCp = (cp: number): number => {
  return Math.max(-1000, Math.min(1000, cp));
};

/**
 * Pure logistic Win Percentage formula (0 - 100%):
 * winPct(cp) = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
 */
export const winPct = (cp: number): number => {
  const clamped = clampCp(cp);
  const val = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, val));
};

/**
 * Universal evaluation-to-win-probability function handling CP, Mate, White POV, and Mover POV.
 * @param evalData Centipawn or discrete mate evaluation from White perspective (+ = White, - = Black)
 * @param mover Color of the active player ('w' | 'b')
 */
export function evaluationToWinProbability(
  evalData: { cp?: number; mate?: number | null; score?: EngineScore },
  mover: 'w' | 'b'
): number {
  const mate = evalData.score?.type === 'mate'
    ? evalData.score.mateIn
    : evalData.mate;

  // Discrete mate evaluation
  if (mate !== null && mate !== undefined) {
    if (mover === 'w') {
      return mate > 0 ? 100 : 0;
    } else {
      return mate < 0 ? 100 : 0;
    }
  }

  // Centipawn evaluation
  const cpWhite = evalData.score?.type === 'cp'
    ? evalData.score.cp
    : (evalData.cp ?? 0);

  const whiteChance = winPct(cpWhite);
  return mover === 'w' ? whiteChance : 100 - whiteChance;
}

/**
 * Legacy compatibility alias for mover win%
 */
export const moverWinPct = (cpWhite: number, mover: 'w' | 'b'): number => {
  return evaluationToWinProbability({ cp: cpWhite }, mover);
};

/**
 * Legacy compatibility alias for win chance from White perspective
 */
export function calculateWinChance(cp?: number, mate?: number | null): number {
  return evaluationToWinProbability({ cp, mate }, 'w');
}

/**
 * Calculates raw centipawn loss from player's POV.
 */
export function calculateCpl(
  evalBefore: EngineEvaluation,
  evalAfter: EngineEvaluation,
  mover: 'w' | 'b',
  isBestMove: boolean
): number {
  if (isBestMove) return 0;

  const cpBefore = evalBefore.cp ?? 0;
  const cpAfter = evalAfter.cp ?? 0;

  const moverCpBefore = mover === 'w' ? cpBefore : -cpBefore;
  const moverCpAfter = mover === 'w' ? cpAfter : -cpAfter;

  return Math.max(0, moverCpBefore - moverCpAfter);
}

/**
 * Counts material on board in pawn units: P=1, N=3, B=3, R=5, Q=9.
 */
export function countMaterial(chess: Chess, color: 'w' | 'b'): number {
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let sum = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece && piece.color === color) {
        sum += values[piece.type] || 0;
      }
    }
  }
  return sum;
}


// ---------------------------------------------------------------------
// Sacrifice detection (capture exchange search)
// ---------------------------------------------------------------------
const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const PIECE_NAME_TR: Record<string, string> = { p: msg('Piyon'), n: msg('At'), b: msg('Fil'), r: msg('Kale'), q: msg('Vezir'), k: msg('Şah') };

function materialBalance(chess: Chess, color: 'w' | 'b'): number {
  return countMaterial(chess, color) - countMaterial(chess, color === 'w' ? 'b' : 'w');
}

/**
 * Capture-only alpha-beta search (stand-pat allowed for both sides).
 * `balance` = material (mover minus opponent) at this node; it is updated incrementally from the
 * captured pieces, so no board scanning happens inside the search.
 */
function captureSearch(
  chess: Chess,
  mover: 'w' | 'b',
  balance: number,
  alpha: number,
  beta: number,
  depth: number,
  budget: { nodes: number }
): number {
  if (depth === 0 || budget.nodes-- <= 0) return balance;
  const maximizing = chess.turn() === mover;
  let best = balance; // stand pat
  if (maximizing) {
    if (best >= beta) return best;
    alpha = Math.max(alpha, best);
  } else {
    if (best <= alpha) return best;
    beta = Math.min(beta, best);
  }
  const captures = chess.moves({ verbose: true }).filter((m) => m.captured);
  // most valuable victim / least valuable attacker first -> better pruning
  captures.sort(
    (x, y) =>
      (PIECE_VALUE[y.captured as string] ?? 0) - (PIECE_VALUE[x.captured as string] ?? 0) ||
      (PIECE_VALUE[x.piece] ?? 0) - (PIECE_VALUE[y.piece] ?? 0)
  );
  for (const m of captures) {
    const gain = PIECE_VALUE[m.captured as string] ?? 0;
    chess.move(m);
    const score = captureSearch(chess, mover, balance + (maximizing ? gain : -gain), alpha, beta, depth - 1, budget);
    chess.undo();
    if (maximizing) {
      if (score > best) best = score;
      if (best > alpha) alpha = best;
    } else {
      if (score < best) best = score;
      if (best < beta) beta = best;
    }
    if (alpha >= beta) break;
  }
  return best;
}

export interface SacrificeInfo {
  isSacrifice: boolean;
  /** Net material (pawn units) the mover gives up after all captures settle. */
  netLoss: number;
  pieceName?: string;
  square?: string;
  /** Set when taking the offered piece allows a forced mate in this many moves. */
  mateIfAccepted?: number;
}

/** Best result (pawn units) for the side to move when both sides only recapture on `square`. */
function exchangeOnSquare(chess: Chess, square: string): number {
  const captures = chess.moves({ verbose: true }).filter((m) => m.to === square && m.captured);
  if (captures.length === 0) return 0;
  const m = captures.reduce((a, b) => ((PIECE_VALUE[b.piece] ?? 0) < (PIECE_VALUE[a.piece] ?? 0) ? b : a));
  chess.move(m);
  const reply = exchangeOnSquare(chess, square);
  chess.undo();
  return Math.max(0, (PIECE_VALUE[m.captured as string] ?? 0) - reply);
}

/** Shortest mate (<= maxMoves) for the side to move using checks only; 0 when none is found. */
function forcedMateByChecks(chess: Chess, maxMoves: number, budget: { nodes: number }): number {
  if (budget.nodes-- <= 0) return 0;
  const sans = chess.moves();
  if (sans.some((s) => s.endsWith('#'))) return 1;
  if (maxMoves <= 1) return 0;
  let best = 0;
  for (const san of sans) {
    if (!san.endsWith('+')) continue;
    chess.move(san);
    let longest = 0;
    for (const reply of chess.moves()) {
      chess.move(reply);
      const n = forcedMateByChecks(chess, (best || maxMoves + 1) - 2, budget);
      chess.undo();
      if (n === 0) {
        longest = 0;
        break;
      }
      longest = Math.max(longest, n);
    }
    chess.undo();
    if (longest > 0) best = longest + 1;
    if (best === 2) break;
  }
  return best;
}

const MATE_TRAP_MAX_MOVES = 3;

/**
 * Finds an offered piece that cannot be taken because every capture of it runs into a forced mate.
 * The capture search alone misses these: it books the mating capture (24.cxb6 dxe4 25.Qxc7#) or a
 * later pawn grab as "material won back", so the offered piece no longer looks sacrificed.
 * `chess` is the position after the move; `gained` is what the move itself captured.
 */
function findMateTrap(
  chess: Chess,
  replies: Move[],
  gained: number
): { type: string; square: string; netLoss: number; mateIn: number } | null {
  const budget = { nodes: 150 };
  let trap: { type: string; square: string; netLoss: number; mateIn: number } | null = null;
  for (const square of new Set(replies.map((r) => r.to))) {
    let netLoss = 0;
    let mateIn = 0;
    let type = '';
    for (const r of replies) {
      if (r.to !== square) continue;
      const value = PIECE_VALUE[r.captured as string] ?? 0;
      chess.move(r);
      const loss = value - exchangeOnSquare(chess, square) - gained;
      const mate =
        loss >= CLASSIFICATION_THRESHOLDS.BRILLIANT_MIN_MATERIAL_SACRIFICE
          ? forcedMateByChecks(chess, MATE_TRAP_MAX_MOVES, budget)
          : -1; // not a real gain for the opponent: this capture is no acceptance
      chess.undo();
      if (mate === 0) {
        mateIn = 0; // the piece can be taken safely
        break;
      }
      if (mate > 0) {
        netLoss = Math.max(netLoss, loss);
        mateIn = Math.max(mateIn, mate);
        type = r.captured as string;
      }
    }
    if (mateIn > 0 && netLoss > (trap?.netLoss ?? 0)) trap = { type, square, netLoss, mateIn };
  }
  return trap;
}

/**
 * A move is a sacrifice when, after the opponent's best capture sequence and our recaptures,
 * we are at least `BRILLIANT_MIN_MATERIAL_SACRIFICE` pawn units down compared with before the move.
 * (Bxf4 exf4: bishop for pawn = 2 -> sacrifice.  Rxa7 Rxa7 Rxa7: plain trade = 0 -> not.)
 * A piece that cannot be taken because of a forced mate is a sacrifice too (see findMateTrap).
 */
export function detectSacrifice(fenBefore: string, from: string, to: string): SacrificeInfo {
  try {
    const chess = new Chess(fenBefore);
    const mover = chess.turn();
    const before = materialBalance(chess, mover);
    const moved = chess.move({ from, to, promotion: 'q' });
    if (!moved) return { isSacrifice: false, netLoss: 0 };

    // Our own capture counts as a gain; then the opponent picks the capture worst for us (or stands pat).
    const afterMove = before + (moved.captured ? PIECE_VALUE[moved.captured] ?? 0 : 0);
    // Losing >= 2 net needs the opponent to be able to take a piece (>= 3); otherwise nothing to scan.
    const replies = chess
      .moves({ verbose: true })
      .filter((m) => m.captured && (PIECE_VALUE[m.captured] ?? 0) >= 3);
    if (replies.length === 0) return { isSacrifice: false, netLoss: 0 };
    let worst = afterMove;
    let victim: { type: string; square: string } | null = null;
    for (const r of replies) {
      const loss = PIECE_VALUE[r.captured as string] ?? 0;
      chess.move(r);
      const score = captureSearch(chess, mover, afterMove - loss, -99, 99, 6, { nodes: 250 });
      chess.undo();
      if (score < worst) {
        worst = score;
        victim = { type: r.captured as string, square: r.to };
      }
    }
    const netLoss = before - worst;
    const isSacrifice = netLoss >= CLASSIFICATION_THRESHOLDS.BRILLIANT_MIN_MATERIAL_SACRIFICE;
    const trap = findMateTrap(chess, replies, afterMove - before);
    if (trap && (!isSacrifice || trap.square === victim?.square)) {
      return {
        isSacrifice: true,
        netLoss: Math.max(netLoss, trap.netLoss),
        pieceName: PIECE_NAME_TR[trap.type],
        square: trap.square,
        mateIfAccepted: trap.mateIn,
      };
    }
    return {
      isSacrifice,
      netLoss,
      pieceName: victim ? PIECE_NAME_TR[victim.type] : undefined,
      square: victim?.square,
    };
  } catch {
    return { isSacrifice: false, netLoss: 0 };
  }
}

/**
 * Verifies if a move is a genuine material sacrifice by rolling forward the engine's PV.
 */
export function verifyMaterialSacrifice(
  fenBefore: string,
  from: string,
  to: string,
  pvStr?: string
): {
  isSacrifice: boolean;
  sacrificedPieceName?: string;
  sacrificedSquare?: string;
  materialDiff?: number;
} {
  try {
    const chess = new Chess(fenBefore);
    const piece = chess.get(from as any);
    if (!piece) return { isSacrifice: false };

    // Moving a pawn is not considered a major piece sacrifice
    if (piece.type === 'p') return { isSacrifice: false };

    const moverColor = piece.color;
    const opponentColor = moverColor === 'w' ? 'b' : 'w';

    const initialMoverMat = countMaterial(chess, moverColor);
    const initialOppMat = countMaterial(chess, opponentColor);
    const initialBalance = initialMoverMat - initialOppMat;

    // Execute the played move
    const moveRes = chess.move({ from, to, promotion: 'q' });
    if (!moveRes) return { isSacrifice: false };

    // Simulate following PV moves (up to 4 half-moves)
    if (pvStr) {
      const pvTokens = pvStr.trim().split(/\s+/);
      const startIndex = pvTokens[0]?.toLowerCase() === `${from}${to}`.toLowerCase() ? 1 : 0;
      const simSteps = Math.min(pvTokens.length, startIndex + 4);

      for (let i = startIndex; i < simSteps; i++) {
        const pvUci = pvTokens[i];
        if (pvUci && pvUci.length >= 4) {
          const uFrom = pvUci.slice(0, 2);
          const uTo = pvUci.slice(2, 4);
          const uProm = pvUci.length > 4 ? pvUci.slice(4, 5) : undefined;
          const played = chess.move({ from: uFrom, to: uTo, promotion: uProm });
          if (!played) break;
        }
      }
    }

    const moverMatAfter = countMaterial(chess, moverColor);
    const oppMatAfter = countMaterial(chess, opponentColor);
    const balanceAfter = moverMatAfter - oppMatAfter;

    const materialLost = initialBalance - balanceAfter;

    if (materialLost >= CLASSIFICATION_THRESHOLDS.BRILLIANT_MIN_MATERIAL_SACRIFICE) {
      const names: Record<string, string> = {
        n: t('At'),
        b: t('Fil'),
        r: t('Kale'),
        q: t('Vezir'),
      };
      return {
        isSacrifice: true,
        sacrificedPieceName: names[piece.type] || 'Taş',
        sacrificedSquare: to,
        materialDiff: materialLost,
      };
    }

    return { isSacrifice: false };
  } catch {
    return { isSacrifice: false };
  }
}

export interface HangingPieceResult {
  hasHanging: boolean;
  hangingPieceType?: string;
  hangingPieceName?: string;
  hangingSquare?: string;
  materialDeficit?: number;
  isPassive?: boolean;
}

const PIECE_NAMES_TR: Record<string, string> = {
  p: msg('Piyon'),
  n: msg('At'),
  b: msg('Fil'),
  r: msg('Kale'),
  q: msg('Vezir'),
};

/**
 * Pasif ve Aktif Feda Tespiti (Hanging Piece Check):
 * Hamle yapıldıktan sonra rakibin yasal hamlelerini tarayarak,
 * oyuncunun değerli bir taşını (Vezir, Kale, Fil/At) kasten boşta (hanging) bırakıp bırakmadığını
 * veya daha düşük değerli bir taşa feda edip etmediğini kontrol eder.
 * 
 * Örnek: Donald Byrne vs Bobby Fischer (17... Be6!!):
 * Fil e6'ya oynandığında b6'daki Vezir bilerek boşta bırakılmıştır (Pasif Feda).
 */
export function hasHangingPiece(
  fenBefore: string,
  from: string,
  to: string
): HangingPieceResult {
  try {
    const chess = new Chess(fenBefore);
    const movingPiece = chess.get(from as any);
    if (!movingPiece) return { hasHanging: false };

    // 1. Hamleyi tahtada oynat
    const moveRes = chess.move({ from, to, promotion: 'q' });
    if (!moveRes) return { hasHanging: false };

    // 2. Rakibin yasal hamlelerini çıkar
    const opponentMoves = chess.moves({ verbose: true });

    let bestHanging: HangingPieceResult = { hasHanging: false };
    let maxDeficit = 0;

    const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

    for (const oppMove of opponentMoves) {
      if (!oppMove.captured) continue;

      const capturedType = oppMove.captured;
      const capturedVal = values[capturedType] || 0;
      const attackerVal = values[oppMove.piece] || 0;

      // Sadece değerli taşlar (At, Fil, Kale, Vezir)
      if (capturedVal < 3) continue;

      // Rakibin bu taşı almasını simüle et
      const sim = new Chess(chess.fen());
      sim.move(oppMove);

      // Bizim bu kareyi geri alma (recapture) imkanımız var mı?
      const ourResponses = sim.moves({ verbose: true });
      const canRecapture = ourResponses.some(
        (r) => r.to === oppMove.to && r.captured
      );

      let netDeficit = 0;

      if (!canRecapture) {
        // Taş tamamen bedavaya (hanging / undefended) bırakılmış
        netDeficit = capturedVal;
      } else {
        // Geri alınabiliyor ama rakip daha düşük değerli bir taşla aldı (örn: Fil Veziri aldı -> 9 - 3 = 6)
        if (capturedVal > attackerVal) {
          netDeficit = capturedVal - attackerVal;
        }
      }

      // En az 2 piyon değerinde kayıp varsa (feda eşiği)
      if (netDeficit >= CLASSIFICATION_THRESHOLDS.BRILLIANT_MIN_MATERIAL_SACRIFICE && netDeficit > maxDeficit) {
        maxDeficit = netDeficit;
        const isPassive = oppMove.to !== to;
        bestHanging = {
          hasHanging: true,
          hangingPieceType: capturedType,
          hangingPieceName: PIECE_NAMES_TR[capturedType] || 'Taş',
          hangingSquare: oppMove.to,
          materialDeficit: netDeficit,
          isPassive,
        };
      }
    }

    return bestHanging;
  } catch {
    return { hasHanging: false };
  }
}

/**
 * Normalizes SAN notation for robust engine move matching.
 * Strips checks (+), mates (#), annotations (!, ?), and promotion equality (=).
 */
export function cleanSan(san?: string): string {
  if (!san) return '';
  return san.replace(/[+#?!]/g, '').replace(/=/g, '').trim().toLowerCase();
}

/**
 * Calculates MultiPV gap between best move and 2nd best move from mover's POV.
 */
export function getMultiPvGap(evalBefore: EngineEvaluation, color: 'w' | 'b'): number {
  if (!evalBefore.lines || evalBefore.lines.length < 2) return 0;
  const line1 = evalBefore.lines[0];
  const line2 = evalBefore.lines[1];

  const cp1 = line1.cp ?? 0;
  const cp2 = line2.cp ?? 0;

  const moverCp1 = color === 'w' ? cp1 : -cp1;
  const moverCp2 = color === 'w' ? cp2 : -cp2;

  return Math.max(0, moverCp1 - moverCp2);
}

/**
 * Classifies a move using comprehensive chess engine logic:
 * - POV-aware Win Probability Loss
 * - Strict loss=0 guarantee for best moves
 * - MultiPV context (only move / alternative gap)
 * - True material sacrifice detection
 * - Opening book integration
 * - Critical phase transitions (winning to losing, missed mates)
 */
function classifyMoveCore(
  moveSan: string,
  from: string,
  to: string,
  color: 'w' | 'b',
  fenBefore: string,
  _fenAfter: string,
  evalBefore: EngineEvaluation,
  evalAfter: EngineEvaluation,
  moveIndex: number,
  allSans: string[] = [],
  context: { prevOpponentLoss?: number; provisional?: boolean } = {}
): {
  classification: MoveClassification;
  winChanceBefore: number;
  winChanceAfter: number;
  winChanceLoss: number;
  cpl: number;
  accuracy: number;
  isBook: boolean;
  comment: string;
} {
  const winBefore = evaluationToWinProbability(evalBefore, color);
  const winAfter = evaluationToWinProbability(evalAfter, color);

  // ---------------------------------------------------------------
  // 0. Forced Move Detection (only 1 legal move in position)
  // ---------------------------------------------------------------
  let isForcedMove = false;
  try {
    const chessBefore = new Chess(fenBefore);
    if (chessBefore.moves().length === 1) {
      isForcedMove = true;
    }
  } catch {
    // Ignore invalid FEN in unit tests with mock FENs
  }

  if (isForcedMove) {
    return {
      classification: 'forced',
      winChanceBefore: winBefore,
      winChanceAfter: winAfter,
      winChanceLoss: 0,
      cpl: 0,
      accuracy: 100,
      isBook: false,
      comment: t('Zorunlu hamle (oynanabilecek tek yasal hamle).'),
    };
  }

  // ---------------------------------------------------------------
  // isBestMove detection: robust multi-strategy matching
  // ---------------------------------------------------------------
  const playedUci = `${from}${to}`.toLowerCase();
  const engineBestUci = (
    evalBefore.bestMoveUci ||
    evalBefore.lines?.[0]?.bestMoveUci ||
    ''
  ).toLowerCase();
  const normMoveSan = cleanSan(moveSan);
  const normBestSan = cleanSan(
    evalBefore.bestMoveSan || evalBefore.lines?.[0]?.bestMoveSan
  );

  // Strategy 1: UCI from/to square match (4 chars)
  const uciMatch = engineBestUci.length >= 4 && playedUci === engineBestUci.slice(0, 4);

  // Strategy 2: Normalized SAN match with bestMoveSan (ignoring +, #, !, =)
  const sanMatch = !!(normBestSan && normBestSan === normMoveSan);

  // Strategy 3: top MultiPV line only. Lower lines are NOT "best" – they are
  // graded by their real win% loss (a 2nd-best move used to be promoted to
  // best/great/brilliant when it was within 35cp of line 1).
  let candidateMatch = false;
  const topLine = evalBefore.lines?.[0];
  if (topLine) {
    const lineUci = (topLine.bestMoveUci || '').toLowerCase();
    const lineSan = cleanSan(topLine.bestMoveSan);
    candidateMatch =
      (lineUci.length >= 4 && playedUci === lineUci.slice(0, 4)) ||
      (!!lineSan && lineSan === normMoveSan);
  }

  const isTopMove = uciMatch || sanMatch || candidateMatch;
  const rawWinLoss = Math.max(0, winBefore - winAfter);
  // chess.com style: a move that is practically as good as the top move is "Best",
  // but only the real top move may become Great (!) – and Brilliant (!!) is judged
  // by its own win% loss, not by being the engine's first choice.
  const isBestMove = isTopMove || rawWinLoss <= CLASSIFICATION_THRESHOLDS.NEAR_BEST_MAX_LOSS;

  // ---------------------------------------------------------------
  // Win loss: 0 if best move, otherwise max(0, before - after)
  // ---------------------------------------------------------------
  let winLoss = isBestMove ? 0 : Math.max(0, winBefore - winAfter);
  const cpl = calculateCpl(evalBefore, evalAfter, color, isBestMove);

  const isBook = isBookMove(allSans, moveIndex);
  const multiPvGap = getMultiPvGap(evalBefore, color);

  let classification: MoveClassification = 'good';
  let comment = '';

  // ---------------------------------------------------------------
  // 1. Opening Book Moves
  // ---------------------------------------------------------------
  const bookMaxLoss = isBook && isNamedTheoryMove(allSans, moveIndex)
    ? CLASSIFICATION_THRESHOLDS.BOOK_MAX_LOSS
    : CLASSIFICATION_THRESHOLDS.BOOK_POPULAR_MAX_LOSS;
  if (isBook && winLoss <= bookMaxLoss) {
    return {
      classification: 'book',
      winChanceBefore: winBefore,
      winChanceAfter: winAfter,
      winChanceLoss: 0,
      cpl: 0,
      accuracy: 100,
      isBook: true,
      comment: t('Kitap hamlesi (Açılış teorisi devam yolu).'),
    };
  }

  // ---------------------------------------------------------------
  // 2. Brilliant Move (!!) — must be best move with genuine material sacrifice
  //    in a non-trivial, competitive position
  // ---------------------------------------------------------------
  // A sacrifice that leads to a short forced mate is brilliant even when the position was
  // already winning (the beauty is the sacrifice itself, e.g. Morphy's 16.Qb8+ in the Opera Game).
  const mateAfter = evalAfter.score?.type === 'mate' ? evalAfter.score.mateIn : evalAfter.mate;
  const matingSacrifice =
    mateAfter !== null &&
    mateAfter !== undefined &&
    (color === 'w' ? mateAfter > 0 : mateAfter < 0) &&
    Math.abs(mateAfter) <= CLASSIFICATION_THRESHOLDS.BRILLIANT_MAX_MATE_IN;

  if (
    rawWinLoss <= CLASSIFICATION_THRESHOLDS.BRILLIANT_MAX_LOSS &&
    (winBefore < CLASSIFICATION_THRESHOLDS.BRILLIANT_MATE_TRAP_MAX_WIN_BEFORE || matingSacrifice) &&
    winAfter >= CLASSIFICATION_THRESHOLDS.BRILLIANT_MIN_WIN_AFTER
  ) {
    const sac = detectSacrifice(fenBefore, from, to);

    if (
      sac.isSacrifice &&
      (winBefore < CLASSIFICATION_THRESHOLDS.BRILLIANT_MAX_WIN_BEFORE || matingSacrifice || sac.mateIfAccepted)
    ) {
      classification = 'brilliant';
      const pieceName = sac.pieceName || 'Taş';
      const square = sac.square || to;
      comment = t('Göz Alıcı Feda (Brilliant): {piece} fedası ({square} karesinde)! Malzeme vererek avantajını koruyan dahiyane devam yolu.', { piece: t(pieceName), square });
      return {
        classification,
        winChanceBefore: winBefore,
        winChanceAfter: winAfter,
        winChanceLoss: 0,
        cpl: 0,
        accuracy: 100,
        isBook: false,
        comment,
      };
    }
  }

  // ---------------------------------------------------------------
  // 3. Great Move (!) — best move that dramatically turns the game
  //    OR the only move that maintains a decisive advantage/holds draw (gap >= 120cp)
  //    OR critical tactical breakthrough (promotion, pin, counter-check)
  // ---------------------------------------------------------------
  if (isTopMove) {
    const turnedPosition =
      winBefore <= CLASSIFICATION_THRESHOLDS.GREAT_TURN_AROUND_BEFORE &&
      winAfter >= 50.0 &&
      winAfter - winBefore >= 8.0;

    const onlyWinningMove =
      multiPvGap >= 120 &&
      winAfter >= 45.0;

    const isPromotionOrCheck = moveSan.includes('=') || moveSan.includes('+');
    const tacticalGreatMove =
      isPromotionOrCheck &&
      multiPvGap >= 80 &&
      winAfter >= 55.0;

    if (turnedPosition || onlyWinningMove || tacticalGreatMove) {
      classification = 'great';
      comment = turnedPosition
        ? t('! Pozisyonu tersine çeviren harika ve kritik hamle!')
        : onlyWinningMove
        ? t('! Taktiksel üstünlüğü koruyan tek ve kusursuz hamle!')
        : t('! Vezir çıkma veya şah çekişiyle kazancı perçinleyen harika hamle!');
      return {
        classification,
        winChanceBefore: winBefore,
        winChanceAfter: winAfter,
        winChanceLoss: 0,
        cpl: 0,
        accuracy: 100,
        isBook: false,
        comment,
      };
    }
  }

  // ---------------------------------------------------------------
  // 4. Best Move (⭐)
  // ---------------------------------------------------------------
  if (isBestMove) {
    classification = 'best';
    comment = t('Motorun önerdiği en güçlü hamle.');
    return {
      classification,
      winChanceBefore: winBefore,
      winChanceAfter: winAfter,
      winChanceLoss: 0,
      cpl: 0,
      accuracy: 100,
      isBook: false,
      comment,
    };
  }

  // ---------------------------------------------------------------
  // 5. Classify non-best moves by win probability loss
  // ---------------------------------------------------------------

  // Critical collapses: forced-mate thrown away, or big lead evaporated
  const mateBefore = evalBefore.score?.type === 'mate' ? evalBefore.score.mateIn : evalBefore.mate;
  const isWinningMateBefore =
    mateBefore !== null &&
    mateBefore !== undefined &&
    (color === 'w' ? mateBefore > 0 : mateBefore < 0);
  const threwAwayMate = isWinningMateBefore && winAfter < 75.0;
  const leadCollapsing = winBefore >= 70.0 && winAfter <= 40.0;
  const isStillDecisivelyWinning = winAfter >= 65.0;

  // Miss (Kaçırılan hamle): a winning chance was there (the opponent just erred, or a forced mate
  // existed) and the move failed to take it - but the player is not simply losing afterwards.
  // Previously these were all reported as Mistake/Blunder.
  const prevOpponentLoss = context.prevOpponentLoss ?? 0;
  // (A forced mate thrown away into an EQUAL/worse position stays a Blunder; only when the player
  //  is still clearly better is it a Miss.)
  const failedToCapitalize =
    (threwAwayMate && isStillDecisivelyWinning) ||
    (winAfter >= CLASSIFICATION_THRESHOLDS.MISS_MIN_WIN_AFTER &&
      prevOpponentLoss >= CLASSIFICATION_THRESHOLDS.MISS_MIN_OPPONENT_LOSS &&
      winLoss > CLASSIFICATION_THRESHOLDS.MISS_MIN_LOSS);

  if (failedToCapitalize) {
    classification = 'miss';
    comment = threwAwayMate
      ? t('Kaçırılan fırsat! Zorunlu mat yolu vardı, ancak bu hamle onu kaçırdı.')
      : t('Kaçırılan fırsat! Rakibin hatasından yararlanılamadı, daha güçlü bir devam vardı.');
  } else if (!isStillDecisivelyWinning && (winLoss > CLASSIFICATION_THRESHOLDS.MISTAKE_MAX_LOSS || threwAwayMate || leadCollapsing)) {
    classification = 'blunder';
    comment = threwAwayMate
      ? t('Büyük hata! Zorunlu mat kazancı kaçırıldı.')
      : leadCollapsing
      ? t('Büyük hata! Belirgin kazanç pozisyonu kaybedilen konuma düştü.')
      : t('Büyük hata (Gaf)! Rakibe ciddi bir üstünlük veya taktiksel fırsat verdi.');
  } else if (winLoss > CLASSIFICATION_THRESHOLDS.MISTAKE_MAX_LOSS) {
    classification = 'mistake';
    comment = isStillDecisivelyWinning
      ? t('Hata: Daha hızlı kazandıran bir yol vardı, ancak pozisyon hala belirgin üstün.')
      : t('Pozisyonel veya taktiksel hata, daha iyi bir devam yolu vardı.');
  } else if (winLoss > CLASSIFICATION_THRESHOLDS.INACCURACY_MAX_LOSS) {
    classification = 'mistake';
    comment = t('Pozisyonel veya taktiksel hata, daha iyi bir devam yolu vardı.');
  } else if (winLoss > CLASSIFICATION_THRESHOLDS.GOOD_MAX_LOSS) {
    classification = 'inaccuracy';
    comment = t('Küçük bir avantaj kaybı (Şüpheli hamle).');
  } else if (winLoss > CLASSIFICATION_THRESHOLDS.EXCELLENT_MAX_LOSS) {
    classification = 'good';
    comment = t('Sağlam ve güvenli bir devam hamlesi.');
  } else {
    classification = 'excellent';
    comment = t('En iyi hamleye çok yakın güçlü bir alternatif.');
  }

  return {
    classification,
    winChanceBefore: winBefore,
    winChanceAfter: winAfter,
    winChanceLoss: winLoss,
    cpl,
    accuracy: calculateMoveAccuracy(winLoss),
    isBook: false,
    comment,
  };
}

/**
 * Hamleyi sınıflandırır ve pozisyona özel Türkçe açıklama üretir.
 * Sınıflandırma kararı classifyMoveCore'da verilir; burada yalnızca `comment` alanı,
 * hamlenin NEDEN o sınıfta olduğunu anlatan açıklamayla değiştirilir.
 * Açıklama üretilemezse çekirdeğin sabit cümlesi korunur.
 */
export function classifyMove(
  ...args: Parameters<typeof classifyMoveCore>
): ReturnType<typeof classifyMoveCore> {
  let result = classifyMoveCore(...args);
  // İlk (sığ) geçişte ya da derin doğrulaması olmayan modda Parlak (!!) verilmez: Best olarak gösterilir.
  if (args[10]?.provisional && result.classification === 'brilliant') {
    result = { ...result, classification: 'best' };
  }
  const [moveSan, from, to, color, fenBefore, , evalBefore, evalAfter, , , context] = args;

  try {
    let isForced = false;
    try {
      isForced = new Chess(fenBefore).moves().length === 1;
    } catch {
      /* geçersiz FEN (testlerde sahte FEN olabilir) */
    }

    const sac = result.classification === 'brilliant' ? detectSacrifice(fenBefore, from, to) : undefined;

    const explanation = explainMove({
      san: moveSan,
      from,
      to,
      color,
      fenBefore,
      evalBefore,
      evalAfter,
      classification: result.classification,
      winBefore: result.winChanceBefore,
      winAfter: result.winChanceAfter,
      winLoss: result.winChanceLoss,
      isForced,
      isBook: result.isBook,
      prevOpponentLoss: context?.prevOpponentLoss ?? 0,
      sacrifice: sac ? { pieceName: sac.pieceName, square: sac.square, mateIfAccepted: sac.mateIfAccepted } : undefined,
    });

    if (explanation) return { ...result, comment: explanation };
  } catch {
    /* açıklama üretilemedi -> sabit cümle kalsın */
  }
  return result;
}

/**
 * Calculates per-move accuracy using Lichess open-source formula:
 * acc = clamp(103.1668 * exp(-0.04354 * loss) - 3.1669, 0, 100)
 */
export function calculateMoveAccuracy(loss: number): number {
  if (loss <= 0) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
}

/**
 * Computes game accuracy using Lichess-style volatility-weighted & harmonic mean.
 */
export function calculateAccuracy(moves: MoveAnalysis[]): GameAccuracy {
  const whiteMoves = moves.filter((m) => m.color === 'w');
  const blackMoves = moves.filter((m) => m.color === 'b');

  const computePlayerAccuracy = (list: MoveAnalysis[]): number => {
    if (list.length === 0) return 100;

    const accList: number[] = [];
    const losses: number[] = [];

    for (const m of list) {
      if (m.classification === 'book' || m.isBook) {
        accList.push(100);
        losses.push(0);
      } else {
        const loss = m.winChanceLoss ?? 0;
        losses.push(loss);
        accList.push(calculateMoveAccuracy(loss));
      }
    }

    const n = list.length;
    const meanLoss = losses.reduce((a, b) => a + b, 0) / n;
    const variance = losses.reduce((a, b) => a + Math.pow(b - meanLoss, 2), 0) / n;
    const stdDev = Math.sqrt(variance);

    const arithMean = accList.reduce((a, b) => a + b, 0) / n;
    const harmonicSum = accList.reduce((acc, score) => acc + 1 / Math.max(score, 1), 0);
    const harmonicMean = n / harmonicSum;

    const blendWeight = Math.min(1, Math.max(0, stdDev / 15));
    const combined = (1 - blendWeight * 0.4) * arithMean + (blendWeight * 0.4) * harmonicMean;

    return Math.round(Math.max(0, Math.min(100, combined)) * 10) / 10;
  };

  return {
    white: computePlayerAccuracy(whiteMoves),
    black: computePlayerAccuracy(blackMoves),
  };
}

/**
 * Counts move classifications for white and black.
 */
export function countClassifications(moves: MoveAnalysis[]): {
  white: ClassificationCount;
  black: ClassificationCount;
} {
  const emptyCounts = (): ClassificationCount => ({
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    forced: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  });

  const counts = {
    white: emptyCounts(),
    black: emptyCounts(),
  };

  for (const m of moves) {
    const cl = m.classification || 'good';
    if (m.color === 'w') {
      counts.white[cl] = (counts.white[cl] || 0) + 1;
    } else {
      counts.black[cl] = (counts.black[cl] || 0) + 1;
    }
  }

  return counts;
}

/**
 * Detects the pivotal turning point based on Win Probability swing and lead change.
 */
export function detectTurningPoint(moves: MoveAnalysis[]): TurningPoint | null {
  if (moves.length === 0) return null;

  let bestCandidate: MoveAnalysis | null = null;
  let maxImpactScore = 0;

  for (const m of moves) {
    const winBefore = m.winChanceBefore ?? 50;
    const winAfter = m.winChanceAfter ?? 50;
    const loss = m.winChanceLoss ?? 0;

    // A lead change or major swing is heavily weighted
    const leadChange = (winBefore >= 55 && winAfter <= 45) || (winBefore <= 45 && winAfter >= 55);
    const impactScore = loss + (leadChange ? 25 : 0);

    if (impactScore > maxImpactScore && loss >= 15) {
      maxImpactScore = impactScore;
      bestCandidate = m;
    }
  }

  if (!bestCandidate) return null;

  const moverColor = bestCandidate.color === 'w' ? t('Beyaz') : t('Siyah');
  const opponentColor = bestCandidate.color === 'w' ? t('Siyah') : t('Beyaz');
  const moveLabel = `${bestCandidate.moveNumber}${bestCandidate.color === 'w' ? '.' : '...'} ${bestCandidate.san}`;

  return {
    moveIndex: bestCandidate.moveIndex,
    moveNumber: bestCandidate.moveNumber,
    color: bestCandidate.color,
    san: bestCandidate.san,
    from: bestCandidate.from,
    to: bestCandidate.to,
    evalBefore: bestCandidate.evalBefore ?? 0,
    evalAfter: bestCandidate.evalAfter ?? 0,
    winChanceLoss: bestCandidate.winChanceLoss ?? 0,
    description: t('{move} hamlesi oyunun kırılma anı oldu. {mover} bu hamleyle {pct} galibiyet şansı kaybederek inisiyatifi {opponent} taşlara devretti.', {
      move: moveLabel, mover: moverColor, opponent: opponentColor, pct: pct((bestCandidate.winChanceLoss ?? 0).toFixed(0)),
    }),
  };
}

/**
 * Detects missed wins (positions where a decisive advantage was thrown away).
 */
export function detectMissedWins(moves: MoveAnalysis[]): MissedWin[] {
  const missed: MissedWin[] = [];

  for (const m of moves) {
    const winBefore = m.winChanceBefore ?? 50;
    const winAfter = m.winChanceAfter ?? 50;
    if (winBefore >= 80 && winAfter <= 55 && m.classification !== 'best' && m.classification !== 'forced') {
      missed.push({
        moveIndex: m.moveIndex,
        moveNumber: m.moveNumber,
        color: m.color,
        san: m.san,
        bestMoveSan: m.bestMoveSan,
        description: t('Hamle {n}: {pct} kazanç şansı varken oynanan {san} hamlesi kazancı kaçırdı. Motorun önerisi: {best}.', {
          n: m.moveNumber, pct: pct(winBefore.toFixed(0)), san: m.san, best: m.bestMoveSan || t('en iyi hamle'),
        }),
      });
    }
  }

  return missed.slice(0, 3);
}

/**
 * Dynamic Phase Analysis based on real piece count, material weight, and queens.
 */
export function calculatePhaseAdvice(moves: MoveAnalysis[]): PhaseAdvice {
  if (moves.length === 0) {
    return {
      opening: { score: 100, comment: t('Açılış aşaması.') },
      middlegame: { score: 100, comment: t('Oyun ortası.') },
      endgame: { score: 100, comment: t('Oyun sonu.') },
      weakestPhase: 'opening',
    };
  }

  const openingMoves: MoveAnalysis[] = [];
  const middlegameMoves: MoveAnalysis[] = [];
  const endgameMoves: MoveAnalysis[] = [];

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const fen = m.fenBefore;

    // Piece census from FEN
    const piecePart = fen.split(' ')[0] || '';
    const hasWhiteQueen = piecePart.includes('Q');
    const hasBlackQueen = piecePart.includes('q');
    const queensCount = (hasWhiteQueen ? 1 : 0) + (hasBlackQueen ? 1 : 0);

    // Minor & major piece count (excluding pawns and kings)
    const majorMinors = (piecePart.match(/[rnbqRNBQ]/g) || []).length;

    // Opening: First 12 moves, or theoretical/development phase
    if (i < 16 && majorMinors >= 10) {
      openingMoves.push(m);
    } else if (queensCount === 0 || majorMinors <= 6) {
      // Endgame: Queens traded off OR very few pieces remaining
      endgameMoves.push(m);
    } else {
      // Middlegame: Active queens, coordinated pieces
      middlegameMoves.push(m);
    }
  }

  const getPhaseScore = (list: MoveAnalysis[]): number => {
    if (list.length === 0) return 85;
    const acc = calculateAccuracy(list);
    return Math.round((acc.white + acc.black) / 2);
  };

  const openingScore = getPhaseScore(openingMoves);
  const middlegameScore = getPhaseScore(middlegameMoves);
  const endgameScore = getPhaseScore(endgameMoves);

  let weakestPhase: 'opening' | 'middlegame' | 'endgame' = 'opening';
  let minScore = openingScore;

  if (middlegameMoves.length > 0 && middlegameScore < minScore) {
    minScore = middlegameScore;
    weakestPhase = 'middlegame';
  }
  if (endgameMoves.length > 0 && endgameScore < minScore) {
    weakestPhase = 'endgame';
  }

  const adviceMap = {
    opening: t('Açılış teorisinde daha erken taş geliştirip şah güvenliğini (rok) sağlamalısınız.'),
    middlegame: t('Oyun ortasında taktiksel hesaplamalara ve taş koordinasyonuna daha fazla dikkat edin.'),
    endgame: t('Oyun sonunda aktif şah kullanımı ve geçer piyon yaratma stratejileri üzerinde çalışın.'),
  };

  return {
    opening: {
      score: openingScore,
      comment: adviceMap.opening,
    },
    middlegame: {
      score: middlegameScore,
      comment: adviceMap.middlegame,
    },
    endgame: {
      score: endgameScore,
      comment: adviceMap.endgame,
    },
    weakestPhase,
  };
}

/**
 * Generates insightful coach summary based on accuracy and key turning points.
 */
export function generateCoachSummary(
  accuracy: GameAccuracy,
  counts: { white: ClassificationCount; black: ClassificationCount },
  result: string,
  turningPoint: TurningPoint | null,
  phaseAdvice: PhaseAdvice
): string {
  const winner = result === '1-0' ? t('Beyaz') : result === '0-1' ? t('Siyah') : null;
  const whiteTotalErrors = counts.white.mistake + counts.white.blunder;
  const blackTotalErrors = counts.black.mistake + counts.black.blunder;

  let summary = '';

  if (winner) {
    summary += t('{winner} tarafı {pct} doğrulukla oynayarak zafere ulaştı.', { winner, pct: pct(result === '1-0' ? accuracy.white : accuracy.black) }) + ' ';
  } else {
    summary += t('Karşılaşma çekişmeli bir beraberlikle tamamlandı (Beyaz: {white}, Siyah: {black}).', { white: pct(accuracy.white), black: pct(accuracy.black) }) + ' ';
  }

  if (turningPoint) {
    summary += turningPoint.description + ' ';
  } else if (whiteTotalErrors === 0 && blackTotalErrors === 0) {
    summary += t('Her iki taraf da kritik taktiksel hatalardan kaçınarak temiz bir oyun sergiledi.') + ' ';
  }

  summary += t('Gelişim tavsiyesi: {comment} - {phase} evresine odaklanılmalı.', {
    comment: phaseAdvice[phaseAdvice.weakestPhase].comment,
    phase: phaseAdvice.weakestPhase === 'opening' ? t('Açılış') : phaseAdvice.weakestPhase === 'middlegame' ? t('Oyun ortası') : t('Oyun sonu'),
  });

  return summary;
}
