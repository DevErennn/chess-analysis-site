import { Chess } from 'chess.js';
import { t, msg } from '../i18n';

/**
 * Oyunun NASIL bittiğini (mat, terk, süre, pat, hamle tekrarı...) tespit eder.
 *
 * Bilgi şu sırayla aranır:
 *   1. Son konum şah mat ise -> mat (her zaman doğrudur)
 *   2. [ReviewEnd "..."] etiketi (Chess.com / Lichess içe aktarırken biz ekleriz)
 *   3. PGN [Termination "..."] etiketi (Chess.com: "White won by resignation" vb.)
 *   4. Konumdan çıkarım (pat, yetersiz materyal, 3 kere tekrar, 50 hamle kuralı)
 *   5. Saat bilgisi ([%clk ...]) -> süre bitimi
 *   6. Hiçbiri yoksa: kazananı söyler, nedenin PGN'de olmadığını dürüstçe belirtir.
 */

export type GameEndKind =
  | 'checkmate'
  | 'resignation'
  | 'timeout'
  | 'abandoned'
  | 'violation'
  | 'unknown-decisive'
  | 'stalemate'
  | 'repetition'
  | 'insufficient'
  | 'fifty-move'
  | 'agreement'
  | 'timeout-vs-insufficient'
  | 'draw';

export type Side = 'w' | 'b';

export interface GameEndInfo {
  kind: GameEndKind;
  winner: Side | null;
  /** Nedenin ne kadar kesin olduğu: konum/etiket = known, çıkarım = inferred, bilinmiyor = unknown */
  certainty: 'known' | 'inferred' | 'unknown';
  title: string;
  subtitle: string;
}

/** Kısa kod sözlüğü: [ReviewEnd "..."] etiketinde kullanılır. */
export type EndCode =
  | 'checkmate'
  | 'resign'
  | 'timeout'
  | 'abandoned'
  | 'violation'
  | 'stalemate'
  | 'repetition'
  | 'insufficient'
  | 'fifty'
  | 'agreement'
  | 'timevsinsufficient'
  | 'draw';

const END_CODES: EndCode[] = [
  'checkmate', 'resign', 'timeout', 'abandoned', 'violation', 'stalemate',
  'repetition', 'insufficient', 'fifty', 'agreement', 'timevsinsufficient', 'draw',
];

// ---------------------------------------------------------------------------
// İçe aktarma yardımcıları (Chess.com / Lichess -> ortak kod)
// ---------------------------------------------------------------------------

/** Chess.com sonuç kodları: yalnızca "win" olmayan (kaybeden veya beraberlik) kod anlamlıdır. */
export function endCodeFromChessCom(whiteResult?: string, blackResult?: string): EndCode | undefined {
  const code = [whiteResult, blackResult].find((r) => r && r !== 'win' && r !== 'unknown');
  switch (code) {
    case 'checkmated': return 'checkmate';
    case 'resigned': return 'resign';
    case 'timeout': return 'timeout';
    case 'abandoned': return 'abandoned';
    case 'agreed': return 'agreement';
    case 'repetition': return 'repetition';
    case 'stalemate': return 'stalemate';
    case 'insufficient': return 'insufficient';
    case '50move': return 'fifty';
    case 'timevsinsufficient': return 'timevsinsufficient';
    default: return undefined;
  }
}

/** Lichess `status` alanı. */
export function endCodeFromLichess(status?: string): EndCode | undefined {
  switch (status) {
    case 'mate': return 'checkmate';
    case 'resign': return 'resign';
    case 'stalemate': return 'stalemate';
    case 'outoftime': return 'timeout';
    case 'timeout': return 'abandoned'; // Lichess'te "oyuncu oyundan ayrıldı"
    case 'draw': return 'draw';
    case 'cheat': return 'violation';
    default: return undefined;
  }
}

/** PGN'e [ReviewEnd "kod"] başlığı ekler (zaten varsa dokunmaz). */
export function withEndTag(pgn: string, code: EndCode | undefined): string {
  if (!pgn || !code || /\[ReviewEnd\s+"/.test(pgn)) return pgn;
  // İlk başlık satırından önce ekle; başlık yoksa PGN'in başına koy.
  return `[ReviewEnd "${code}"]\n${pgn}`;
}

// ---------------------------------------------------------------------------
// PGN okuma
// ---------------------------------------------------------------------------

function readTag(pgn: string, tag: string): string | undefined {
  const m = new RegExp(`\\[${tag}\\s+"([^"]*)"\\]`, 'i').exec(pgn);
  return m ? m[1].trim() : undefined;
}

/** Hamle metnindeki [%clk h:mm:ss(.d)] değerlerini sırayla (saniye) döndürür. */
export function readClocks(pgn: string): number[] {
  const out: number[] = [];
  const re = /\[%clk\s+(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pgn)) !== null) {
    out.push(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  }
  return out;
}

/** Serbest metin Termination -> kod. */
function codeFromTermination(text: string | undefined, result: string): EndCode | undefined {
  if (!text) return undefined;
  const t = text.toLowerCase();
  if (t.includes('timeout vs insufficient') || t.includes('time vs insufficient')) return 'timevsinsufficient';
  if (t.includes('resign')) return 'resign';
  if (t.includes('checkmate')) return 'checkmate';
  if (t.includes('stalemate')) return 'stalemate';
  if (t.includes('repetition')) return 'repetition';
  if (t.includes('insufficient')) return 'insufficient';
  if (t.includes('50-move') || t.includes('50 move') || t.includes('fifty')) return 'fifty';
  if (t.includes('agreement') || t.includes('agreed')) return 'agreement';
  if (t.includes('abandon')) return 'abandoned';
  if (t.includes('rules infraction') || t.includes('cheat')) return 'violation';
  if (t.includes('on time') || t.includes('time forfeit') || t.includes('timeout') || t.includes('out of time')) {
    return result === '1/2-1/2' ? 'timevsinsufficient' : 'timeout';
  }
  return undefined; // "Normal", "Unterminated" vb. bilgi vermez
}

// ---------------------------------------------------------------------------
// Konumdan çıkarım
// ---------------------------------------------------------------------------

const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

interface PositionFacts {
  checkmate: boolean;
  stalemate: boolean;
  insufficient: boolean;
  repetition: boolean;
  fifty: boolean;
  turn: Side;
}

function readPosition(fens: string[]): PositionFacts | null {
  const last = fens[fens.length - 1];
  if (!last) return null;
  try {
    const chess = new Chess(last);
    const key = positionKey(last);
    const occurrences = fens.filter((f) => positionKey(f) === key).length;
    const halfMoves = Number(last.split(' ')[4] ?? 0);
    return {
      checkmate: chess.isCheckmate(),
      stalemate: chess.isStalemate(),
      insufficient: chess.isInsufficientMaterial(),
      repetition: occurrences >= 3,
      fifty: halfMoves >= 100,
      turn: chess.turn(),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Ana fonksiyon
// ---------------------------------------------------------------------------

export interface DetectGameEndInput {
  /** "1-0", "0-1", "1/2-1/2", "*" */
  result: string;
  /** Başlangıçtan son konuma kadar tüm FEN'ler */
  fens: string[];
  /** Ham PGN (etiketleri ve saat bilgisini okumak için) */
  pgn?: string;
  whiteName?: string;
  blackName?: string;
}

const PLACEHOLDER_NAMES = [msg('Beyaz Oyuncu'), msg('Siyah Oyuncu'), msg('Anonim')];
const COLOR_TR: Record<Side, string> = { w: msg('Beyaz'), b: msg('Siyah') };

export function detectGameEnd(input: DetectGameEndInput): GameEndInfo | null {
  const { result, fens, pgn = '' } = input;
  if (result !== '1-0' && result !== '0-1' && result !== '1/2-1/2') return null;

  const winner: Side | null = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
  const loser: Side | null = winner ? (winner === 'w' ? 'b' : 'w') : null;
  const isDraw = winner === null;

  const label = (side: Side) => {
    const name = side === 'w' ? input.whiteName : input.blackName;
    const isRealName = name && !PLACEHOLDER_NAMES.some((p) => name === p || name === t(p));
    return isRealName ? `${name} (${t(COLOR_TR[side])})` : t(COLOR_TR[side]);
  };

  const pos = readPosition(fens);

  // 1) Konum şah mat ise kesin.
  if (pos?.checkmate && !isDraw) {
    const mated: Side = pos.turn;
    const matedWinner: Side = mated === 'w' ? 'b' : 'w';
    return build('checkmate', matedWinner, 'known');
  }

  // 2-3) Etiketler
  const rawCode = readTag(pgn, 'ReviewEnd');
  let code: EndCode | undefined = END_CODES.includes(rawCode as EndCode) ? (rawCode as EndCode) : undefined;
  if (!code) code = codeFromTermination(readTag(pgn, 'Termination'), result);

  // Sonuçla çelişen etiketleri yok say (ör. beraberlikte "resign").
  if (code) {
    const drawCodes: EndCode[] = ['stalemate', 'repetition', 'insufficient', 'fifty', 'agreement', 'timevsinsufficient', 'draw'];
    const decisiveCodes: EndCode[] = ['checkmate', 'resign', 'timeout', 'abandoned', 'violation'];
    if (isDraw && decisiveCodes.includes(code) && code !== 'timeout') code = undefined;
    else if (!isDraw && drawCodes.includes(code)) code = undefined;
    else if (isDraw && code === 'timeout') code = 'timevsinsufficient';
  }

  if (code && code !== 'draw') {
    const kind = kindFromCode(code);
    // Etiket "mat" diyor ama konum mat değilse (bozuk PGN) çıkarıma düş.
    if (!(kind === 'checkmate' && !pos?.checkmate)) {
      return build(kind, winner, 'known');
    }
  }

  // 4) Konumdan çıkarım
  if (isDraw && pos) {
    if (pos.stalemate) return build('stalemate', null, 'known');
    if (pos.insufficient) return build('insufficient', null, 'known');
    if (pos.repetition) return build('repetition', null, 'inferred');
    if (pos.fifty) return build('fifty-move', null, 'inferred');
  }
  if (isDraw) {
    // Lichess "draw" durumu veya etiket yok: anlaşma varsayımı yalnızca kaynak "draw" dediyse yapılır.
    return code === 'draw' ? build('agreement', null, 'inferred') : build('draw', null, 'unknown');
  }

  // 5) Saat: kaybedenin son saati 0 ise süre bitti
  if (loser) {
    const clocks = readClocks(pgn);
    const plies = fens.length - 1;
    if (clocks.length === plies && plies > 0) {
      // Ply i'yi (0 tabanlı) beyaz çift, siyah tek indekslerde oynar.
      const lastLoserPly = (() => {
        for (let i = plies - 1; i >= 0; i--) {
          if ((i % 2 === 0 ? 'w' : 'b') === loser) return i;
        }
        return -1;
      })();
      if (lastLoserPly >= 0 && clocks[lastLoserPly] <= 0.05) {
        return build('timeout', winner, 'inferred');
      }
    }
  }

  // 6) Bilinmiyor
  return build('unknown-decisive', winner, 'unknown');

  // -------------------------------------------------------------------------
  function build(kind: GameEndKind, w: Side | null, certainty: GameEndInfo['certainty']): GameEndInfo {
    const l: Side | null = w ? (w === 'w' ? 'b' : 'w') : null;
    const W = w ? label(w) : '';
    const L = l ? label(l) : '';
    const texts: Record<GameEndKind, [string, string]> = {
      checkmate: [t('Şah Mat'), t('{winner} kazandı. {loser} şah mat oldu.', { winner: W, loser: L })],
      resignation: [t('Terk'), t('{loser} oyunu terk etti, {winner} kazandı.', { loser: L, winner: W })],
      timeout: [t('Süre Bitti'), t('{loser} süresini doldurdu, {winner} kazandı.', { loser: L, winner: W })],
      abandoned: [t('Oyun Terk Edildi'), t('{loser} oyundan ayrıldı, {winner} kazandı.', { loser: L, winner: W })],
      violation: [t('Kural İhlali'), t('Oyun bir kural ihlali nedeniyle sonuçlandı. {winner} kazandı.', { winner: W })],
      'unknown-decisive': [
        t('Oyun Sona Erdi'),
        t('{winner} kazandı. Mat olmadan bitti; PGN\'de terk mi süre mi olduğu yazmıyor.', { winner: W }),
      ],
      stalemate: [t('Pat'), t('Sırası gelen tarafın yasal hamlesi yok ve şahı tehdit altında değil. Oyun berabere.')],
      repetition: [t('Hamle Tekrarı'), t('Aynı konum üç kez tekrarlandı. Oyun berabere.')],
      insufficient: [t('Yetersiz Materyal'), t('İki tarafta da mat yapmaya yetecek taş kalmadı. Oyun berabere.')],
      'fifty-move': [t('50 Hamle Kuralı'), t('50 hamle boyunca ne taş alındı ne piyon sürüldü. Oyun berabere.')],
      agreement: [t('Anlaşmalı Beraberlik'), t('Oyuncular beraberlik konusunda anlaştı.')],
      'timeout-vs-insufficient': [
        t('Süre / Yetersiz Materyal'),
        t('Bir tarafın süresi doldu, ancak rakibinde mat için yeterli taş yok. Oyun berabere.'),
      ],
      draw: [t('Beraberlik'), t('Oyun berabere bitti.')],
    };
    const [title, subtitle] = texts[kind];
    return { kind, winner: w, certainty, title, subtitle };
  }
}

function kindFromCode(code: EndCode): GameEndKind {
  switch (code) {
    case 'checkmate': return 'checkmate';
    case 'resign': return 'resignation';
    case 'timeout': return 'timeout';
    case 'abandoned': return 'abandoned';
    case 'violation': return 'violation';
    case 'stalemate': return 'stalemate';
    case 'repetition': return 'repetition';
    case 'insufficient': return 'insufficient';
    case 'fifty': return 'fifty-move';
    case 'agreement': return 'agreement';
    case 'timevsinsufficient': return 'timeout-vs-insufficient';
    default: return 'draw';
  }
}

// ---------------------------------------------------------------------------
// Tahtadaki rozetler
// ---------------------------------------------------------------------------

export type StickerType =
  | 'draw'
  | 'crown'
  | 'checkmate'
  | 'resign'
  | 'timeout'
  | 'abandoned'
  | 'violation';

export interface EndBadge {
  square: string;
  sticker: StickerType;
  side: Side;
}

/** FEN'den iki şahın karesini bulur. */
export function findKings(fen: string): { w?: string; b?: string } {
  const out: { w?: string; b?: string } = {};
  const rows = fen.split(' ')[0].split('/');
  rows.forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += Number(ch);
      } else {
        if (ch === 'K') out.w = `${'abcdefgh'[file]}${8 - r}`;
        if (ch === 'k') out.b = `${'abcdefgh'[file]}${8 - r}`;
        file++;
      }
    }
  });
  return out;
}

/** Bitiş türüne göre iki şahın üzerindeki rozetler. Beraberlikte ikisinde de ½. */
export function endBadgesFor(info: GameEndInfo | null, finalFen: string): EndBadge[] {
  if (!info) return [];
  const kings = findKings(finalFen);
  const badges: EndBadge[] = [];
  const add = (side: Side, sticker: StickerType) => {
    const square = kings[side];
    if (square) badges.push({ square, sticker, side });
  };

  if (!info.winner) {
    add('w', 'draw');
    add('b', 'draw');
    return badges;
  }

  const loser: Side = info.winner === 'w' ? 'b' : 'w';
  add(info.winner, 'crown');
  switch (info.kind) {
    case 'checkmate': add(loser, 'checkmate'); break;
    case 'resignation': add(loser, 'resign'); break;
    case 'timeout': add(loser, 'timeout'); break;
    case 'abandoned': add(loser, 'abandoned'); break;
    case 'violation': add(loser, 'violation'); break;
    default: break; // neden bilinmiyorsa kaybedene uydurma rozet verilmez
  }
  return badges;
}
