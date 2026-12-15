import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Chess } from 'chess.js';
import {
  detectGameEnd, endBadgesFor, findKings, withEndTag, readClocks,
  endCodeFromChessCom, endCodeFromLichess,
} from '../gameEnd';
import { parsePgnMetadata } from '../chessUtils';
import { GameEndSticker, badgePlacement } from '../../components/analysis/GameEndSticker';
import { GameEndBanner } from '../../components/analysis/GameEndBanner';
import { MoveHistoryTable } from '../../components/analysis/MoveHistoryTable';
import { AnalysisView } from '../../components/analysis/AnalysisView';

/** SAN listesinden başlangıçtan sona tüm FEN'leri üretir. */
function fensOf(sans: string[], startFen?: string): string[] {
  const c = startFen ? new Chess(startFen) : new Chess();
  const out = [c.fen()];
  for (const s of sans) { c.move(s); out.push(c.fen()); }
  return out;
}

const FOOLS = ['f3', 'e5', 'g4', 'Qh4#'];

describe('detectGameEnd', () => {
  it('şah matı konumdan bulur (etiket olmasa da)', () => {
    const r = detectGameEnd({ result: '0-1', fens: fensOf(FOOLS) })!;
    expect(r.kind).toBe('checkmate');
    expect(r.winner).toBe('b');
    expect(r.certainty).toBe('known');
    expect(r.title).toBe('Şah Mat');
  });

  it('pat', () => {
    const r = detectGameEnd({ result: '1/2-1/2', fens: ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'] })!;
    expect(r.kind).toBe('stalemate');
    expect(r.winner).toBeNull();
  });

  it('yetersiz materyal', () => {
    const r = detectGameEnd({ result: '1/2-1/2', fens: ['8/8/8/4k3/8/4K3/8/8 w - - 0 1'] })!;
    expect(r.kind).toBe('insufficient');
  });

  it('3 kere hamle tekrarı', () => {
    const sans = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'];
    const r = detectGameEnd({ result: '1/2-1/2', fens: fensOf(sans) })!;
    expect(r.kind).toBe('repetition');
    expect(r.title).toBe('Hamle Tekrarı');
  });

  it('50 hamle kuralı', () => {
    const r = detectGameEnd({ result: '1/2-1/2', fens: ['4k3/8/8/8/8/8/R7/4K3 w - - 100 80'] })!;
    expect(r.kind).toBe('fifty-move');
  });

  it('Chess.com "resignation" metni', () => {
    const pgn = '[Termination "Black won by resignation"]\n\n1. e4 e5 0-1';
    const r = detectGameEnd({ result: '0-1', fens: fensOf(['e4', 'e5']), pgn })!;
    expect(r.kind).toBe('resignation');
    expect(r.winner).toBe('b');
    expect(r.subtitle).toContain('Beyaz oyunu terk etti');
  });

  it('Chess.com "won on time" metni', () => {
    const pgn = '[Termination "White won on time"]\n\n1. e4 e5 1-0';
    const r = detectGameEnd({ result: '1-0', fens: fensOf(['e4', 'e5']), pgn })!;
    expect(r.kind).toBe('timeout');
    expect(r.subtitle).toContain('Siyah süresini doldurdu');
  });

  it('Lichess "Time forfeit" ve "Abandoned"', () => {
    const fens = fensOf(['e4', 'e5']);
    expect(detectGameEnd({ result: '1-0', fens, pgn: '[Termination "Time forfeit"]' })!.kind).toBe('timeout');
    expect(detectGameEnd({ result: '1-0', fens, pgn: '[Termination "Abandoned"]' })!.kind).toBe('abandoned');
  });

  it('anlaşmalı beraberlik ve süre/yetersiz materyal', () => {
    const fens = fensOf(['e4', 'e5']);
    expect(detectGameEnd({ result: '1/2-1/2', fens, pgn: '[Termination "Game drawn by agreement"]' })!.kind).toBe('agreement');
    expect(detectGameEnd({ result: '1/2-1/2', fens, pgn: '[Termination "Game drawn by timeout vs insufficient material"]' })!.kind).toBe('timeout-vs-insufficient');
  });

  it('[ReviewEnd] kodu kullanılır', () => {
    const fens = fensOf(['e4', 'e5']);
    expect(detectGameEnd({ result: '0-1', fens, pgn: '[ReviewEnd "resign"]' })!.kind).toBe('resignation');
    expect(detectGameEnd({ result: '1/2-1/2', fens, pgn: '[ReviewEnd "draw"]' })!.kind).toBe('agreement');
  });

  it('sonuçla çelişen etiket yok sayılır (beraberlikte "resign")', () => {
    const fens = fensOf(['e4', 'e5']);
    const r = detectGameEnd({ result: '1/2-1/2', fens, pgn: '[ReviewEnd "resign"]' })!;
    expect(r.kind).toBe('draw');
    expect(r.winner).toBeNull();
  });

  it('etiket yoksa saatten süre bitimini çıkarır', () => {
    const sans = ['e4', 'e5', 'Nf3', 'Nc6'];
    const clk = ['0:00:59', '0:00:58', '0:00:50', '0:00:00'].map((c) => `{[%clk ${c}]}`);
    const move = sans.map((s, i) => `${i % 2 === 0 ? `${i / 2 + 1}. ` : ''}${s} ${clk[i]}`).join(' ');
    const r = detectGameEnd({ result: '1-0', fens: fensOf(sans), pgn: `[Result "1-0"]\n\n${move} 1-0` })!;
    expect(r.kind).toBe('timeout');
    expect(r.certainty).toBe('inferred');
  });

  it('hiçbir bilgi yoksa uydurmaz: nedeni bilinmiyor der', () => {
    const r = detectGameEnd({ result: '1-0', fens: fensOf(['e4', 'e5']), pgn: '1. e4 e5 1-0' })!;
    expect(r.kind).toBe('unknown-decisive');
    expect(r.certainty).toBe('unknown');
    expect(r.subtitle).toMatch(/terk mi süre mi/);
  });

  it('bitmemiş oyunda (*) null döner', () => {
    expect(detectGameEnd({ result: '*', fens: fensOf(['e4']) })).toBeNull();
  });

  it('oyuncu adlarını metne yazar', () => {
    const pgn = '[ReviewEnd "resign"]';
    const r = detectGameEnd({ result: '1-0', fens: fensOf(['e4', 'e5']), pgn, whiteName: 'Magnus', blackName: 'Hikaru' })!;
    expect(r.subtitle).toBe('Hikaru (Siyah) oyunu terk etti, Magnus (Beyaz) kazandı.');
  });
});

describe('içe aktarma kodları', () => {
  it('Chess.com sonuç kodları', () => {
    expect(endCodeFromChessCom('win', 'resigned')).toBe('resign');
    expect(endCodeFromChessCom('timeout', 'win')).toBe('timeout');
    expect(endCodeFromChessCom('agreed', 'agreed')).toBe('agreement');
    expect(endCodeFromChessCom('win', '50move')).toBe('fifty');
    expect(endCodeFromChessCom('win', 'unknown')).toBeUndefined();
  });
  it('Lichess durumları', () => {
    expect(endCodeFromLichess('mate')).toBe('checkmate');
    expect(endCodeFromLichess('outoftime')).toBe('timeout');
    expect(endCodeFromLichess('timeout')).toBe('abandoned');
    expect(endCodeFromLichess('draw')).toBe('draw');
    expect(endCodeFromLichess('started')).toBeUndefined();
  });
  it('eklenen başlık PGN okumayı bozmaz', () => {
    const withHeaders = '[Event "x"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
    const movesOnly = '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
    for (const raw of [withHeaders, movesOnly]) {
      const tagged = withEndTag(raw, 'checkmate');
      expect(tagged).toContain('[ReviewEnd "checkmate"]');
      const c = new Chess();
      c.loadPgn(tagged);
      expect(c.history().length).toBe(7);
      expect(parsePgnMetadata(tagged).result).toBe('1-0');
    }
    expect(withEndTag(withHeaders, undefined)).toBe(withHeaders);
    expect(withEndTag(withEndTag(withHeaders, 'resign'), 'timeout').match(/ReviewEnd/g)!.length).toBe(1);
  });
  it('saat okuma', () => {
    expect(readClocks('{[%clk 0:01:02.5]} {[%clk 1:00:00]}')).toEqual([62.5, 3600]);
  });
});

describe('tahtadaki rozetler', () => {
  it('şahların karelerini bulur', () => {
    expect(findKings('4k3/8/8/8/8/8/8/4K3 w - - 0 1')).toEqual({ w: 'e1', b: 'e8' });
  });
  it('beraberlikte iki şahta da ½ rozeti', () => {
    const info = detectGameEnd({ result: '1/2-1/2', fens: ['8/8/8/4k3/8/4K3/8/8 w - - 0 1'] });
    const badges = endBadgesFor(info, '8/8/8/4k3/8/4K3/8/8 w - - 0 1');
    expect(badges.map((b) => [b.side, b.sticker, b.square])).toEqual([['w', 'draw', 'e3'], ['b', 'draw', 'e5']]);
  });
  it('matta kazanan taç, mat olan # rozeti alır', () => {
    const fens = fensOf(FOOLS);
    const badges = endBadgesFor(detectGameEnd({ result: '0-1', fens }), fens[fens.length - 1]);
    expect(badges.find((b) => b.side === 'b')!.sticker).toBe('crown');
    expect(badges.find((b) => b.side === 'w')!.sticker).toBe('checkmate');
  });
  it('neden bilinmiyorsa kaybedene uydurma rozet verilmez', () => {
    const fens = fensOf(['e4', 'e5']);
    const badges = endBadgesFor(detectGameEnd({ result: '1-0', fens, pgn: '' }), fens[fens.length - 1]);
    expect(badges).toHaveLength(1);
    expect(badges[0].sticker).toBe('crown');
  });
  it('rozet konumu yönelime göre değişir ve tahtanın içinde kalır', () => {
    const w = badgePlacement('h8', 'white');
    expect(parseFloat(w.top)).toBe(0);
    expect(parseFloat(w.left) + parseFloat(w.width)).toBeCloseTo(100, 5);
    const b = badgePlacement('h8', 'black');
    expect(parseFloat(b.left)).toBeLessThan(parseFloat(w.left));
    for (const sq of ['a1', 'h1', 'a8', 'h8', 'e4']) {
      for (const o of ['white', 'black'] as const) {
        const p = badgePlacement(sq, o);
        expect(parseFloat(p.left)).toBeGreaterThanOrEqual(0);
        expect(parseFloat(p.left) + parseFloat(p.width)).toBeLessThanOrEqual(100.0001);
        expect(parseFloat(p.top)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('arayüz', () => {
  it('7 rozet türü de çizilir', () => {
    for (const t of ['draw', 'crown', 'checkmate', 'resign', 'timeout', 'abandoned', 'violation'] as const) {
      expect(renderToString(<GameEndSticker type={t} />)).toContain('<svg');
    }
  });
  it('banner başlığı, sonucu ve açıklamayı gösterir', () => {
    const info = detectGameEnd({ result: '1-0', fens: fensOf(['e4', 'e5']), pgn: '[ReviewEnd "resign"]' })!;
    const html = renderToString(<GameEndBanner info={info} result="1-0" />);
    expect(html).toContain('Terk');
    expect(html).toContain('1-0');
    expect(html).toContain('Siyah oyunu terk etti');
  });
  it('hamle listesinin sonunda sonuç satırı çıkar', () => {
    const info = detectGameEnd({ result: '1/2-1/2', fens: ['8/8/8/4k3/8/4K3/8/8 w - - 0 1'] })!;
    const html = renderToString(
      <MoveHistoryTable moves={[]} currentStep={0} onSelectStep={() => {}} gameEnd={info} result="1/2-1/2" />
    );
    expect(html).toContain('Yetersiz Materyal');
    expect(html).toContain('1/2-1/2');
  });
});

describe('AnalysisView içinde oyun sonu', () => {
  const view = (pgn: string) =>
    renderToString(<AnalysisView pgn={pgn} metadata={parsePgnMetadata(pgn)} onBack={() => {}} />);

  it('mat ile biten oyunda hamle listesi "Şah Mat" satırını gösterir', () => {
    const html = view('[White "A"]\n[Black "B"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1');
    expect(html).toContain('Şah Mat');
    expect(html).toContain('move-list-game-end');
  });

  it('terk ile biten Chess.com oyununda "Terk" satırını gösterir', () => {
    const html = view('[White "A"]\n[Black "B"]\n[Result "1-0"]\n[Termination "A won by resignation"]\n\n1. e4 e5 2. Nf3 Nc6 1-0');
    expect(html).toContain('Terk');
    expect(html).toContain('1-0');
  });

  it('bitmemiş oyunda (*) sonuç satırı çıkmaz', () => {
    const html = view('[Result "*"]\n\n1. e4 e5 *');
    expect(html).not.toContain('move-list-game-end');
  });
});
