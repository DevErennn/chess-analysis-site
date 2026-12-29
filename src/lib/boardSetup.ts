import { Chess, type Square } from 'chess.js';
import { msg, t } from '../i18n';

/** Kullanıcının kurduğu tahta, PGN/FEN okuma-yazma ve motorun kabul ettiği konum sınırları. */
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type PieceCode = `${'w' | 'b'}${'K' | 'Q' | 'R' | 'B' | 'N' | 'P'}`;
export type BoardMap = Record<string, PieceCode>;

export interface BoardSetup {
  board: BoardMap;
  turn: 'w' | 'b';
  /** İstenen rok hakları ("KQkq" harfleri); şah/kale yerinde değilse FEN'e yazılmaz. */
  castling: string;
  /** Geçerken alma karesi ve hamle numarası yalnızca yüklenen FEN'den gelir. */
  enPassant: string;
  moveNumber: number;
}

export const FILES = 'abcdefgh';
export const ALL_SQUARES = [...'87654321'].flatMap((r) => [...FILES].map((f) => f + r));

const CASTLING_HOMES: Record<string, [string, PieceCode, string, PieceCode]> = {
  K: ['e1', 'wK', 'h1', 'wR'],
  Q: ['e1', 'wK', 'a1', 'wR'],
  k: ['e8', 'bK', 'h8', 'bR'],
  q: ['e8', 'bK', 'a8', 'bR'],
};

/** Şah ve kale yerinde olduğu için verilebilecek rok hakları. */
export const possibleCastling = (board: BoardMap): string =>
  Object.entries(CASTLING_HOMES)
    .filter(([, [ks, k, rs, r]]) => board[ks] === k && board[rs] === r)
    .map(([c]) => c)
    .join('');

function parsePlacement(placement: string): BoardMap | null {
  const rows = placement.split('/');
  if (rows.length !== 8) return null;
  const board: BoardMap = {};
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r]) {
      if (/[1-8]/.test(ch)) file += Number(ch);
      else if (/[pnbrqk]/i.test(ch)) {
        if (file > 7) return null;
        board[`${FILES[file]}${8 - r}`] = `${ch === ch.toUpperCase() ? 'w' : 'b'}${ch.toUpperCase()}` as PieceCode;
        file++;
      } else return null;
    }
    if (file !== 8) return null;
  }
  return board;
}

/** Eksik alanlı FEN de kabul edilir (yalnızca taş dizilimi yeterli). */
export function setupFromFen(fen: string): BoardSetup | null {
  const [placement = '', turn = 'w', castling = '-', ep = '-', , num = '1'] = fen.trim().split(/\s+/);
  const board = parsePlacement(placement);
  if (!board || !/^[wb]$/.test(turn)) return null;
  return {
    board,
    turn: turn as 'w' | 'b',
    castling: castling.replace(/[^KQkq]/g, ''),
    enPassant: new RegExp(`^[a-h]${turn === 'w' ? 6 : 3}$`).test(ep) ? ep : '-',
    moveNumber: Math.max(1, parseInt(num, 10) || 1),
  };
}

export function setupToFen(setup: BoardSetup): string {
  const rows = [...'87654321'].map((rank) =>
    [...FILES]
      .map((f) => {
        const p = setup.board[f + rank];
        return p ? (p[0] === 'w' ? p[1] : p[1].toLowerCase()) : '1';
      })
      .join('')
      .replace(/1+/g, (m) => String(m.length)),
  );
  const allowed = possibleCastling(setup.board);
  const castling = [...'KQkq'].filter((c) => setup.castling.includes(c) && allowed.includes(c)).join('') || '-';
  return `${rows.join('/')} ${setup.turn} ${castling} ${setup.enPassant} 0 ${setup.moveNumber}`;
}

/** Konum oynanamıyorsa nedenini (çeviri anahtarı) döndürür. */
export function setupProblem(setup: BoardSetup): string | null {
  const entries = Object.entries(setup.board);
  const kings = (c: 'w' | 'b') => entries.filter(([, p]) => p === `${c}K`);
  if (kings('w').length !== 1 || kings('b').length !== 1) return msg('Oynamak için her iki tarafın da tam bir şahı olmalı.');
  if (entries.some(([sq, p]) => p[1] === 'P' && /[18]$/.test(sq))) return msg('Piyonlar 1. ve 8. yatayda duramaz.');
  try {
    const chess = new Chess(setupToFen(setup));
    const waiting = setup.turn === 'w' ? 'b' : 'w';
    if (chess.isAttacked(kings(waiting)[0][0] as Square, setup.turn)) {
      return msg('Sırası olmayan tarafın şahı tehdit altında olamaz; sırayı değiştir ya da taşları düzenle.');
    }
    return null;
  } catch {
    return msg('Bu konum geçerli bir satranç konumu değil.');
  }
}

/** Stockfish taraf başına en fazla 16 taş ve 8 piyon kabul eder; fazlasında hesap yapmaz. */
export function engineSupports(fen: string): boolean {
  const placement = fen.split(' ')[0];
  return [/[KQRBNP]/g, /[kqrbnp]/g].every((re) => (placement.match(re)?.length ?? 0) <= 16) &&
    [/P/g, /p/g].every((re) => (placement.match(re)?.length ?? 0) <= 8);
}

/** Yerinde olmayan kale/şah için verilmiş rok hakkı motoru kilitler; bu haklar silinir. */
export function sanitizeCastling(fen: string): string {
  const fields = fen.split(' ');
  if (fields.length < 3 || fields[2] === '-') return fen;
  const board = parsePlacement(fields[0]);
  if (!board) return fen;
  const allowed = possibleCastling(board);
  fields[2] = [...fields[2]].filter((c) => allowed.includes(c)).join('') || '-';
  return fields.join(' ');
}

// ---------------------------------------------------------------------------
// PGN / FEN
// ---------------------------------------------------------------------------

export interface LoadedGame {
  startFen: string;
  sans: string[];
  headers: Record<string, string>;
}

const looksLikeFen = (text: string) => /^[pnbrqk1-8]+(\/[pnbrqk1-8]+){7}(\s|$)/i.test(text);

/** PGN ya da FEN okur; okunamazsa hata nedenini (çeviri anahtarı) döndürür. */
export function loadGameText(raw: string): LoadedGame | { error: string } {
  const text = raw.replace(/^\uFEFF/, '').trim();
  if (!text) return { error: msg('Önce bir PGN ya da FEN yapıştırın.') };

  if (looksLikeFen(text)) {
    const setup = setupFromFen(text);
    if (!setup) return { error: msg('FEN okunamadı; metni kontrol edin.') };
    const problem = setupProblem(setup);
    return problem ? { error: problem } : { startFen: setupToFen(setup), sans: [], headers: {} };
  }

  try {
    // Dosyada birden çok maç varsa ilki alınır.
    const events = [...text.matchAll(/^\[Event /gm)];
    let pgn = events.length > 1 ? text.slice(0, events[1].index) : text;

    let startFen = START_FEN;
    const fenTag = /\[FEN\s+"([^"]+)"\]/i.exec(pgn);
    if (fenTag) {
      const setup = setupFromFen(fenTag[1]);
      if (!setup) return { error: msg('FEN okunamadı; metni kontrol edin.') };
      const problem = setupProblem(setup);
      if (problem) return { error: problem };
      startFen = setupToFen(setup);
      pgn = pgn.replace(fenTag[0], `[FEN "${startFen}"]`);
    }

    const chess = new Chess();
    chess.loadPgn(pgn);
    const sans = chess.history();
    if (sans.length === 0 && !fenTag) return { error: msg('PGN içinde hamle bulunamadı.') };
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(chess.getHeaders())) if (v && !/^[?.]+$/.test(v)) headers[k] = v;
    return { startFen, sans, headers };
  } catch {
    return { error: msg('PGN okunamadı; hamlelerin eksiksiz ve kurallı olduğundan emin olun.') };
  }
}

export function replayGame(startFen: string, sans: string[]): Chess {
  const chess = new Chess(startFen);
  for (const san of sans) chess.move(san);
  return chess;
}

/** Yüklenen maç değiştirilmediyse başlıkları aynen korunur; değiştiyse yalnızca oyuncu adları kalır. */
export function buildStudyPgn(startFen: string, sans: string[], imported: LoadedGame | null, now = new Date()): string {
  const chess = replayGame(startFen, sans);
  const same = !!imported && imported.startFen === startFen && imported.sans.join(' ') === sans.join(' ');
  const pad = (n: number) => String(n).padStart(2, '0');
  const result = chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0') : chess.isDraw() ? '1/2-1/2' : '*';

  const headers: Record<string, string> = same
    ? { ...imported.headers, Result: imported.headers.Result || result }
    : {
        Event: t('Tek Başına Çalışma'),
        Site: 'Chess Review',
        Date: `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`,
        White: imported?.headers.White || t('Beyaz (Çalışma)'),
        Black: imported?.headers.Black || t('Siyah (Çalışma)'),
        Result: result,
      };
  for (const [k, v] of Object.entries(headers)) {
    if (k !== 'FEN' && k !== 'SetUp') chess.setHeader(k, v.replace(/["\\]/g, "'"));
  }
  return `${chess.pgn().replace(/(\d+)\. \.\.\. /g, '$1... ')}\n`;
}

/** Listede gösterilecek hamle numarası: "24." / "24..." ya da (siyahın olağan hamlesinde) boş. */
export function moveNumberLabel(startFen: string, index: number): string {
  const [, turn, , , , num] = startFen.split(' ');
  const ply = (Number(num) - 1) * 2 + (turn === 'b' ? 1 : 0) + index;
  if (ply % 2 === 0) return `${ply / 2 + 1}. `;
  return index === 0 ? `${(ply + 1) / 2}... ` : '';
}
