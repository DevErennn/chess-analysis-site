import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { classifyMove, detectSacrifice } from '../moveClassifier';
import { selectCriticalPositions } from '../stockfishService';
import { announceAnalysisComplete, isNotifyEnabled, setNotifyEnabled } from '../analysisAlert';
import { clearAll } from '../deviceStorage';
import { ClassificationBadge } from '../../components/analysis/ClassificationBadge';
import { AnalysisControls } from '../../components/analysis/AnalysisControls';
import type { EngineEvaluation } from '../../types/chess';

// 24.cxb6!! at e4'ü d5 piyonuna bırakır; 24...dxe4 25.Vxc7#
const BEFORE = '2k1r2r/p1p1n1pp/1p3p2/2Pp4/1P2N3/6Q1/P5PP/3R2K1 w - - 2 24';
const AFTER = '2k1r2r/p1p1n1pp/1P3p2/3p4/1P2N3/6Q1/P5PP/3R2K1 b - - 0 24';
const ev = (cp: number, best: string): EngineEvaluation => ({
  cp, mate: null, score: { type: 'cp', cp }, bestMoveUci: best, depth: 20, lines: [],
});

describe('kabul edilince mat olan feda', () => {
  it('mat eden alış "geri kazanılan malzeme" sayılmaz', () => {
    expect(detectSacrifice(BEFORE, 'c5', 'b6')).toMatchObject({
      isSacrifice: true, square: 'e4', pieceName: 'At', mateIfAccepted: 1,
    });
  });

  it('Stockfish D20 değerleriyle (+6.61 → +6.38) Göz Alıcı olur ve matı açıklar', () => {
    const r = classifyMove('cxb6', 'c5', 'b6', 'w', BEFORE, AFTER, ev(661, 'c5b6'), ev(638, 'a7b6'), 46, []);
    expect(r.classification).toBe('brilliant');
    expect(r.comment).toContain('rakip taşı alırsa 1 hamlede mat');
  });

  it('oyun zaten tamamen kazanılmışsa mat tuzağı tek başına Göz Alıcı yapmaz', () => {
    const r = classifyMove('cxb6', 'c5', 'b6', 'w', BEFORE, AFTER, ev(990, 'c5b6'), ev(985, 'a7b6'), 46, []);
    expect(r.classification).not.toBe('brilliant');
  });

  it('hamle derin taramaya seçilir', () => {
    const crit = selectCriticalPositions([BEFORE, AFTER], [ev(465, 'c5b6'), ev(525, 'a7b6')], [{ from: 'c5', to: 'b6' }]);
    expect([...crit]).toEqual([0, 1]);
  });

  it('taş güvenle alınabiliyorsa tuzak sayılmaz', () => {
    // b8 fili c7'yi koruyor: Vxc7 artık mat değil
    const guarded = BEFORE.replace('2k1r2r', '1bk1r2r');
    expect(detectSacrifice(guarded, 'c5', 'b6').mateIfAccepted).toBeUndefined();
  });
});

describe('aynı kural başka oyunlarda ve iki renkte de geçerli', () => {
  it.each([
    ['siyahın fedası (aynalı konum)', '3r2k1/p5pp/6q1/1p2n3/2pP4/1P3P2/P1P1N1PP/2K1R2R b - - 2 24', 'c4', 'b3', 'e5', 'At', 1],
    ['Légal matı: vezir bırakılır', 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', 'f3', 'e5', 'd1', 'Vezir', 2],
    ['boğmaca matı: Vg8+', 'r6k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1', 'c4', 'g8', 'g8', 'Vezir', 1],
    ['son yatay zayıflığı: vezir teklifi', '6k1/5ppp/1q6/8/Q7/8/5PPP/3R2K1 w - - 0 1', 'a4', 'b5', 'b5', 'Vezir', 2],
    ['bulmaca konumu: Aa4', 'r4r2/p4p1Q/2p2k2/3p4/5qb1/2NB4/PPP2PPb/R3R2K w - - 6 21', 'c3', 'a4', 'a4', 'At', 1],
  ])('%s', (_name, fen, from, to, square, pieceName, mateIfAccepted) => {
    expect(detectSacrifice(fen, from, to)).toMatchObject({ isSacrifice: true, square, pieceName, mateIfAccepted });
    const white = fen.split(' ')[1] === 'w';
    const cp = white ? 650 : -650; // hamle yapan taraf ~%92: eski sınırın üstünde
    const r = classifyMove('x', from, to, white ? 'w' : 'b', fen, fen, ev(cp, `${from}${to}`), ev(cp, ''), 46, []);
    expect(r.classification).toBe('brilliant');
  });

  it('sıradan takas ve gerçekten bedava verilen taş mat tuzağı sayılmaz', () => {
    // Şahın kaçış karesi var (h6): aynı vezir teklifi artık mat etmiyor
    expect(detectSacrifice('6k1/5pp1/1q5p/8/Q7/8/5PPP/3R2K1 w - - 0 1', 'a4', 'b5').mateIfAccepted).toBeUndefined();
    expect(detectSacrifice('6k1/8/8/8/8/8/r7/R3K3 w - - 0 1', 'a1', 'a2').isSacrifice).toBe(false);
  });
});

describe('zorunlu hamle rozeti', () => {
  it('kendi görseli ve adıyla gösterilir', () => {
    const html = renderToString(<ClassificationBadge classification="forced" />);
    expect(html).toContain('/forced.png');
    expect(html).toContain('Zorunlu');
  });
});

describe('analiz bitiş uyarısı', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearAll();
  });

  const setup = (answer: 'granted' | 'denied', hidden: boolean) => {
    const shown: string[] = [];
    class FakeNotification {
      static permission = 'default';
      static requestPermission = async () => (FakeNotification.permission = answer);
      constructor(title: string, opts: { body: string }) {
        shown.push(`${title} | ${opts.body}`);
      }
    }
    vi.stubGlobal('Notification', FakeNotification);
    vi.stubGlobal('window', { Notification: FakeNotification, focus: () => {} });
    vi.stubGlobal('document', { hidden, hasFocus: () => !hidden });
    vi.stubGlobal('navigator', { userAgent: 'Chrome' });
    return shown;
  };

  it('izin verilince yalnızca sekme arka plandayken bildirim gönderir', async () => {
    const shown = setup('granted', true);
    announceAnalysisComplete('A', 'B');
    expect(shown).toEqual([]); // kullanıcı henüz açmadı
    expect(await setNotifyEnabled(true)).toBe(true);
    announceAnalysisComplete('A', 'B');
    expect(shown).toEqual(['Analiz tamamlandı | A – B: sonuçlar hazır.']);
    vi.stubGlobal('document', { hidden: false, hasFocus: () => true });
    announceAnalysisComplete('A', 'B');
    expect(shown).toHaveLength(1);
  });

  it('izin reddedilirse kapalı kalır', async () => {
    setup('denied', true);
    expect(await setNotifyEnabled(true)).toBe(false);
    expect(isNotifyEnabled()).toBe(false);
  });

  it('seçenekler analiz sürerken de görünür', () => {
    const html = renderToString(
      <AnalysisControls totalSteps={40} isAnalyzing analysisProgress={30} onStartAnalysis={() => {}} onStopAnalysis={() => {}} />,
    );
    expect(html).toContain('Analiz tamamlandığında bildirim gönder');
    expect(html).toContain('Analiz bitince ses çal');
  });
});
