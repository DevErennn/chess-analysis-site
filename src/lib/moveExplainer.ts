import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import type { EngineEvaluation, MoveClassification } from '../types/chess';
import { t, msg, pct, getLocale } from '../i18n';

/**
 * Pozisyona duyarlı hamle açıklaması üretir.
 *
 * Eskiden her sınıf için sabit bir cümle gösteriliyordu ("Pozisyonel veya taktiksel hata...").
 * Bu modül oynanan hamleyi, motorun en iyi hamlesini ve rakibin en iyi cevabını tahtada
 * oynatarak NEDEN iyi/kötü olduğunu somut gerekçelerle anlatır.
 *
 * Not: moveClassifier.ts bu dosyayı içe aktarır; bu yüzden burada moveClassifier'dan
 * HİÇBİR şey import edilmez (döngüsel bağımlılığı önlemek için).
 */

type Color = 'w' | 'b';

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** "e4 karesindeki ____" yapısında kullanılan yalın isimler */
const NAME: Record<string, string> = { p: msg('piyon'), n: msg('at'), b: msg('fil'), r: msg('kale'), q: msg('vezir'), k: msg('şah') };
/** "Kendi taşınız" belirtme hâli: "vezirinizi" */
const MINE_ACC: Record<string, string> = {
  p: msg('piyonunuzu'), n: msg('atınızı'), b: msg('filinizi'), r: msg('kalenizi'), q: msg('vezirinizi'), k: msg('şahınızı'),
};
/** "Rakibin taşı" belirtme hâli: "vezirini" */
const THEIRS_ACC: Record<string, string> = {
  p: msg('piyonunu'), n: msg('atını'), b: msg('filini'), r: msg('kalesini'), q: msg('vezirini'), k: msg('şahını'),
};

export interface ExplainInput {
  san?: string;
  from: string;
  to: string;
  color: Color;
  fenBefore: string;
  evalBefore: EngineEvaluation;
  evalAfter: EngineEvaluation;
  classification: MoveClassification;
  /** Hamleyi yapanın galibiyet olasılığı (0-100) */
  winBefore: number;
  winAfter: number;
  winLoss: number;
  isForced?: boolean;
  isBook?: boolean;
  /** Rakibin önceki hamlesinin kaybettirdiği win% (Kaçırma tespiti için) */
  prevOpponentLoss?: number;
  /** Brilliant için: feda edilen taş bilgisi */
  sacrifice?: { pieceName?: string; square?: string; mateIfAccepted?: number };
}

// ---------------------------------------------------------------------------
// Küçük yardımcılar
// ---------------------------------------------------------------------------

interface WhiteScore {
  mate: number | null;
  cp: number;
}

/** Skoru Beyaz bakış açısıyla döndürür (+ Beyaz lehine). */
function whiteScore(ev: EngineEvaluation): WhiteScore {
  const mate = ev.score?.type === 'mate' ? ev.score.mateIn : ev.mate ?? null;
  const cp = ev.score?.type === 'cp' ? ev.score.cp : ev.cp ?? 0;
  return { mate: mate ?? null, cp };
}

/** Beyaz bakış açılı skoru "+1.4", "−0.3", "#3", "−#2" olarak yazar. */
export function formatScore(ev: EngineEvaluation): string {
  const s = whiteScore(ev);
  if (s.mate !== null && s.mate !== 0) {
    return `${s.mate < 0 ? '−' : ''}#${Math.abs(s.mate)}`;
  }
  const pawns = s.cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : '−'}${Math.abs(pawns).toFixed(1)}`;
}

/** Mat, hamle yapan oyuncu lehine mi (pozitif) aleyhine mi (negatif)? 0 -> mat yok. */
function moverMate(ev: EngineEvaluation, color: Color): number {
  const s = whiteScore(ev);
  if (s.mate === null || s.mate === 0) return 0;
  const sign = color === 'w' ? 1 : -1;
  return s.mate * sign > 0 ? Math.abs(s.mate) : -Math.abs(s.mate);
}

function parseUci(uci?: string): { from: string; to: string; promotion?: string } | null {
  if (!uci || uci.length < 4 || uci === '(none)') return null;
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

function tryMove(chess: Chess, uci?: string): Move | null {
  const p = parseUci(uci);
  if (!p) return null;
  try {
    return chess.move({ from: p.from, to: p.to, promotion: p.promotion ?? 'q' });
  } catch {
    return null;
  }
}

function material(chess: Chess, color: Color): number {
  let sum = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) sum += VALUE[sq.type] ?? 0;
    }
  }
  return sum;
}

function balance(chess: Chess, color: Color): number {
  return material(chess, color) - material(chess, color === 'w' ? 'b' : 'w');
}

/**
 * Bir hamle sırasını (UCI listesi) oynatıp, `mover` açısından malzeme değişimini döndürür.
 * `startFen` konumundan başlar; `prefix` verilirse önce o hamle oynanır.
 */
function pvMaterialDelta(
  startFen: string,
  mover: Color,
  prefixUci: string | null,
  pv: string[],
  maxPlies: number
): number | null {
  try {
    const chess = new Chess(startFen);
    const base = balance(chess, mover);
    if (prefixUci && !tryMove(chess, prefixUci)) return null;
    for (const uci of pv.slice(0, maxPlies)) {
      if (!tryMove(chess, uci)) break;
    }
    return balance(chess, mover) - base;
  } catch {
    return null;
  }
}

function pvOf(ev: EngineEvaluation, index = 0): string[] {
  const raw = ev.lines?.[index]?.pv ?? (index === 0 ? ev.pv : '') ?? '';
  return raw ? raw.trim().split(/\s+/) : [];
}

/** Rakibin bir yakalamasının net kazancı (basit takas hesabı). */
function captureGain(afterMoveFen: string, oppMove: Move): { gain: number; recapturable: boolean } {
  const victim = VALUE[oppMove.captured ?? ''] ?? 0;
  const attacker = VALUE[oppMove.piece] ?? 0;
  try {
    const sim = new Chess(afterMoveFen);
    sim.move(oppMove);
    const recapturable = sim.moves({ verbose: true }).some((m) => m.to === oppMove.to && m.captured);
    if (!recapturable) return { gain: victim, recapturable: false };
    return { gain: Math.max(0, victim - attacker), recapturable: true };
  } catch {
    return { gain: 0, recapturable: false };
  }
}

/** Hamleden sonra rakibin yapabileceği en kârlı yakalama. */
function bestOpponentCapture(
  afterMoveFen: string
): { move: Move; gain: number; recapturable: boolean } | null {
  try {
    const chess = new Chess(afterMoveFen);
    let best: { move: Move; gain: number; recapturable: boolean } | null = null;
    for (const m of chess.moves({ verbose: true })) {
      if (!m.captured) continue;
      const { gain, recapturable } = captureGain(afterMoveFen, m);
      if (!best || gain > best.gain) best = { move: m, gain, recapturable };
    }
    return best;
  } catch {
    return null;
  }
}

/** Hamleden ÖNCE rakip sıra onda olsaydı, hangi taşımızı kazanabilirdi? (tehdit tespiti) */
function threatsBefore(fenBefore: string, mover: Color): Map<string, number> {
  const threats = new Map<string, number>(); // kare -> kazanç
  try {
    const parts = fenBefore.split(' ');
    if (new Chess(fenBefore).inCheck()) return threats;
    parts[1] = mover === 'w' ? 'b' : 'w';
    parts[3] = '-';
    const flipped = new Chess(parts.join(' '));
    const flippedFen = flipped.fen();
    for (const m of flipped.moves({ verbose: true })) {
      if (!m.captured) continue;
      const { gain } = captureGain(flippedFen, m);
      if (gain >= 2) threats.set(m.to, Math.max(threats.get(m.to) ?? 0, gain));
    }
  } catch {
    /* geçersiz FEN -> tehdit yok say */
  }
  return threats;
}

/** Oynanan / önerilen hamlenin amacını kısa bir yan cümle olarak anlatır. */
function describePurpose(fenBefore: string, move: Move, history = 0): string {
  const theirs = move.captured ? t(THEIRS_ACC[move.captured]) : '';

  // Mat / şah
  try {
    const chess = new Chess(fenBefore);
    chess.move(move);
    if (chess.isCheckmate()) return t('rakibe şah mat veriyor');
  } catch {
    /* yoksay */
  }

  if (move.promotion) {
    return t('piyonu terfi ettirerek yeni bir taş kazanıyor');
  }
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    return t('rok yaparak şahı güvene alıp kaleyi oyuna sokuyor');
  }
  if (move.captured) {
    let free = false;
    try {
      const chess = new Chess(fenBefore);
      chess.move(move);
      free = !chess.moves({ verbose: true }).some((m) => m.to === move.to && m.captured);
    } catch {
      /* yoksay */
    }
    const gainText = free
      ? t('rakibin {theirs} karşılıksız alıyor', { theirs })
      : t('rakibin {theirs} alıp takas başlatıyor', { theirs });
    return move.san.includes('+') ? t('{gain} ve aynı anda şah çekiyor', { gain: gainText }) : gainText;
  }
  if (move.san.includes('+')) return t('şah çekerek rakibi zorunlu cevaba mecbur ediyor');

  const backRank = move.color === 'w' ? '1' : '8';
  if ((move.piece === 'n' || move.piece === 'b') && move.from[1] === backRank && history <= 24) {
    return t('bir hafif taşı oyuna sokarak gelişimi hızlandırıyor');
  }
  if (move.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(move.to)) {
    return t('merkezde alan kazanıyor');
  }
  if (move.piece === 'r') return t('kaleyi daha aktif bir konuma getiriyor');
  if (move.piece === 'q') return t('veziri daha etkin bir kareye taşıyor');
  if (move.piece === 'k') return t('şahın konumunu düzenliyor');
  if (move.piece === 'p') return t('piyon yapısını ilerleterek alan kazanıyor');
  return t('taşın konumunu iyileştiriyor');
}

/** Hamle yapan açısından değerlendirme farkı yazısı: "(+1.4 → −0.3)" */
function evalSwing(before: EngineEvaluation, after: EngineEvaluation): string {
  const a = formatScore(before);
  const b = formatScore(after);
  return a === b ? `(${a})` : `(${a} → ${b})`;
}

/** Mover açısından 1. ve 2. MultiPV hattı arasındaki cp farkı. */
function multiPvGap(ev: EngineEvaluation, color: Color): number {
  const l = ev.lines;
  if (!l || l.length < 2) return 0;
  const toCp = (line: (typeof l)[number]): number => {
    const mate = line.score?.type === 'mate' ? line.score.mateIn : line.mate ?? null;
    let cp = line.score?.type === 'cp' ? line.score.cp : line.cp ?? 0;
    if (mate !== null && mate !== undefined && mate !== 0) cp = mate > 0 ? 10000 - mate : -10000 - mate;
    return color === 'w' ? cp : -cp;
  };
  return Math.max(0, toCp(l[0]) - toCp(l[1]));
}

// ---------------------------------------------------------------------------
// Ana fonksiyon
// ---------------------------------------------------------------------------

export function explainMove(input: ExplainInput): string {
  const {
    from, to, color, fenBefore, evalBefore, evalAfter, classification,
    winBefore, winAfter, winLoss, isForced, isBook, prevOpponentLoss = 0, sacrifice,
  } = input;

  if (isForced) {
    return t('Zorunlu hamle: bu konumda oynanabilecek tek yasal hamle buydu.');
  }
  if (isBook) {
    return t('Açılış teorisinde bilinen ve güvenilir bir devam yolu; konum dengesi korunuyor.');
  }

  // --- Tahtayı kur --------------------------------------------------------
  const before = new Chess(fenBefore);
  const played = (() => {
    try {
      return new Chess(fenBefore).move({ from, to, promotion: 'q' });
    } catch {
      return null;
    }
  })();
  if (!played) return t('Hamle oynandı.');

  const after = new Chess(fenBefore);
  after.move({ from, to, promotion: 'q' });
  const fenAfter = after.fen();

  const bestUci = evalBefore.bestMoveUci || evalBefore.lines?.[0]?.bestMoveUci || '';
  const playedUci = `${from}${to}`;
  const bestIsPlayed = bestUci.slice(0, 4).toLowerCase() === playedUci.toLowerCase();
  const bestMove = bestIsPlayed ? null : tryMove(new Chess(fenBefore), bestUci);
  const bestSan = bestMove?.san ?? evalBefore.bestMoveSan ?? '';

  const swing = evalSwing(evalBefore, evalAfter);
  const mateAfterForMover = moverMate(evalAfter, color);
  const mateBeforeForMover = moverMate(evalBefore, color);
  const history = before.history().length;

  // ------------------------------------------------------------------------
  // Göz Alıcı (brilliant)
  // ------------------------------------------------------------------------
  if (classification === 'brilliant') {
    const what = sacrifice?.pieceName
      ? sacrifice.square
        ? t('{square} karesinde {piece} feda ediliyor', { square: sacrifice.square, piece: t(sacrifice.pieceName.toLowerCase()) })
        : t('{piece} feda ediliyor', { piece: t(sacrifice.pieceName.toLowerCase()) })
      : t('malzeme feda ediliyor');
    const mateNote =
      mateAfterForMover > 0
        ? ' ' + t('ve {n} hamlede mata giden bir yol açılıyor', { n: mateAfterForMover })
        : sacrifice?.mateIfAccepted
        ? ' ' + t('ve rakip taşı alırsa {n} hamlede mat oluyor', { n: sacrifice.mateIfAccepted })
        : '';
    return t('Göz alıcı hamle! {what}; ama bu fedanın karşılığı fazlasıyla alınıyor{mateNote}. Dışarıdan zararlı görünen hamle aslında pozisyonu koruyor veya büyütüyor {swing}.', { what: capitalize(what), mateNote, swing });
  }

  // ------------------------------------------------------------------------
  // Harika (!)
  // ------------------------------------------------------------------------
  if (classification === 'great') {
    const gap = multiPvGap(evalBefore, color);
    const turned = winBefore <= 45 && winAfter >= 50;
    if (turned) {
      return t('Zor durumdan çıkışı sağlayan kritik hamle: değerlendirme {swing} yönünde dönüyor. Bu hamle olmasaydı oyun elden gidebilirdi.', { swing });
    }
    if (gap >= 120) {
      return t('Burada tek iyi hamle buydu: diğer seçeneklerin en iyisi bile yaklaşık {gap} piyon daha kötüydü. Rakibin planına en doğru cevabı buldunuz {swing}.', { gap: (gap / 100).toFixed(1), swing });
    }
    return t('Taktik açıdan çok güçlü: {purpose}. Alternatifler belirgin biçimde daha zayıftı {swing}.', { purpose: describePurpose(fenBefore, played, history), swing });
  }

  // ------------------------------------------------------------------------
  // En iyi / Mükemmel / İyi
  // ------------------------------------------------------------------------
  if (classification === 'best' || classification === 'excellent' || classification === 'good') {
    const purpose = describePurpose(fenBefore, played, history);
    if (classification === 'best') {
      const oppMistakeNote =
        prevOpponentLoss >= 10 ? ' ' + t('Rakibin önceki hatasını doğru değerlendirdiniz.') : '';
      return t('Motorun ilk tercihi: {purpose}. Pozisyondaki dengeyi veya avantajı koruyor {swing}.', { purpose, swing }) + oppMistakeNote;
    }
    const lossText = winLoss > 0.1 ? ' ' + t('(yalnızca yaklaşık {pct} kazanma şansı farkı)', { pct: pct(winLoss.toFixed(1)) }) : '';
    const alt = bestSan && !bestIsPlayed ? ' ' + t('Motor {bestSan} önerdi, ancak fark çok küçük{lossText}.', { bestSan, lossText }) : '';
    return t('{purpose}; sağlam ve güvenli bir seçim {swing}.', { purpose: capitalize(purpose), swing }) + alt;
  }

  // ------------------------------------------------------------------------
  // Kötü hamleler: Şüpheli / Hata / Büyük hata / Kaçırma
  // ------------------------------------------------------------------------
  const reasons: string[] = [];

  // (1) Rakibe mat yolu açmak
  if (mateAfterForMover < 0 && Math.abs(mateAfterForMover) <= 6) {
    reasons.push(t('Bu hamle rakibe {n} hamlede mat imkânı veriyor', { n: Math.abs(mateAfterForMover) }));
  } else if (mateBeforeForMover > 0 && mateAfterForMover <= 0 && bestMove) {
    // Kaçırılan zorunlu mat, taş kaybı gerekçesinden daha önemlidir.
    reasons.push(
      t('Burada {n} hamlede zorunlu mat vardı ({bestSan}) ve bu hamle onu kaçırdı', { n: mateBeforeForMover, bestSan })
    );
  } else {
    // (2) Taş kaybı: rakibin bir sonraki yakalaması
    const opp = bestOpponentCapture(fenAfter);
    const hangs = opp && (opp.gain >= 2 || (opp.gain >= 1 && !opp.recapturable));
    if (hangs && opp) {
      const victimType = opp.move.captured as string;
      const victimSquare = opp.move.to;
      const threats = threatsBefore(fenBefore, color);
      const movedPieceHung = victimSquare === to;
      const alreadyThreatened = threats.has(victimSquare);
      const oppSan = opp.move.san;

      if (movedPieceHung) {
        reasons.push(
          opp.recapturable
            ? t('{to} karesine giden {piece} yetersiz korunuyor: rakip {oppSan} ile alıp takasta {gain} piyonluk üstünlük elde ediyor', { to, piece: t(NAME[victimType]), oppSan, gain: opp.gain })
            : t('{to} karesine giden {piece} korumasız kalıyor ve rakip {oppSan} ile {mine} bedavaya alabiliyor', { to, piece: t(NAME[victimType]), oppSan, mine: t(MINE_ACC[victimType]) })
        );
      } else if (alreadyThreatened) {
        reasons.push(
          t('{square} karesindeki {piece} zaten saldırı altındaydı ve bu hamle tehdidi çözmedi; rakip {oppSan} ile {mine} alabiliyor', { square: victimSquare, piece: t(NAME[victimType]), oppSan, mine: t(MINE_ACC[victimType]) })
        );
      } else {
        reasons.push(
          t('Bu hamleden sonra {square} karesindeki {piece} savunmasız kalıyor; rakip {oppSan} ile {mine} kazanabiliyor', { square: victimSquare, piece: t(NAME[victimType]), oppSan, mine: t(MINE_ACC[victimType]) })
        );
      }
    }
  }

  // (3) Kaçırılan mat / kazanç
  if (reasons.length === 0) {
    if (bestMove) {
      const bestLine = pvOf(evalBefore);
      const playedLine = pvOf(evalAfter);
      const bestDelta = pvMaterialDelta(fenBefore, color, null, bestLine, 6);
      const playedDelta = pvMaterialDelta(fenBefore, color, playedUci, playedLine, 5);
      const materialMiss =
        bestDelta !== null && playedDelta !== null ? bestDelta - playedDelta : 0;

      if (bestMove.captured && VALUE[bestMove.captured] >= 1 && materialMiss >= 1) {
        reasons.push(
          t('{bestSan} ile rakibin {theirs} kazanma fırsatı vardı; oynanan hamle bu kazancı verdi', { bestSan, theirs: t(THEIRS_ACC[bestMove.captured]) })
        );
      } else if (materialMiss >= 2) {
        reasons.push(
          t('En iyi hat ({bestSan}) yaklaşık {materialMiss} piyonluk malzeme kazandırıyordu; bu hamlede o fırsat kaçtı', { bestSan, materialMiss })
        );
      } else if (bestMove.san.includes('#')) {
        reasons.push(t('{bestSan} ile rakibe şah mat verilebiliyordu', { bestSan }));
      }
    }
  }

  // (4) Genel durum değişimi (somut taktik bulunamadıysa)
  if (reasons.length === 0) {
    if (winBefore >= 70 && winAfter < 55) {
      reasons.push(t('Elinizdeki belirgin üstünlük büyük ölçüde eridi; rakip pozisyona geri döndü'));
    } else if (winBefore >= 45 && winAfter < 35) {
      reasons.push(t('Eşit pozisyon sizin aleyhinize bozuldu; rakip inisiyatifi ele geçirdi'));
    } else if (winBefore < 45) {
      reasons.push(t('Zaten zor olan pozisyonunuz biraz daha kötüleşti'));
    } else {
      reasons.push(
        t('Taktik bir kayıp yok, ancak hamle pozisyonel olarak daha zayıf: daha aktif bir taş yerleşimi veya plan mevcuttu')
      );
    }
  }

  let text = `${reasons[0]} ${swing}.`;

  // Kaçırma: rakibin hatası bağlamı
  if (classification === 'miss' && prevOpponentLoss >= 10) {
    text += ' ' + t('Rakip az önce hata yapmıştı; bu fırsat değerlendirilemedi.');
  }

  // Daha iyi alternatif: neden daha iyiydi
  if (bestMove) {
    const why = describePurpose(fenBefore, bestMove, history);
    text += ' ' + t('Bunun yerine {bestSan} oynanabilirdi: {why}.', { bestSan, why });
  }

  return text;
}

function capitalize(s: string): string {
  return s ? s[0].toLocaleUpperCase(getLocale()) + s.slice(1) : s;
}
