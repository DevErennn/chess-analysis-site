import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { StockfishService, isLegalUciMove } from '../stockfishService';

/** Gerçek motorun davranışını taklit eden sahte işçi: aynı anda birden fazla "go" gelirse bunu sayar. */
class FakeEngine {
  private listeners = new Set<(e: MessageEvent) => void>();
  private fen = '';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private searchFen = '';
  active = 0;
  maxConcurrent = 0;
  searches: string[] = [];

  addEventListener(_t: string, fn: (e: MessageEvent) => void) { this.listeners.add(fn); }
  removeEventListener(_t: string, fn: (e: MessageEvent) => void) { this.listeners.delete(fn); }
  terminate() {}
  private emit(line: string) { for (const l of [...this.listeners]) l({ data: line } as MessageEvent); }

  /** Her konum için o konuma özgü (ve yasal) bir "en iyi hamle" üretir. */
  static bestFor(fen: string): string {
    const m = new Chess(fen).moves({ verbose: true })[0];
    return m.from + m.to;
  }

  postMessage(cmd: string) {
    if (cmd === 'isready') { setTimeout(() => this.emit('readyok'), 0); return; }
    if (cmd.startsWith('position fen ')) { this.fen = cmd.slice('position fen '.length).split(' moves')[0]; return; }
    if (cmd.startsWith('go')) {
      this.active++;
      this.maxConcurrent = Math.max(this.maxConcurrent, this.active);
      this.searchFen = this.fen;
      this.searches.push(this.fen);
      this.timer = setTimeout(() => this.finish(), 15);
      return;
    }
    if (cmd === 'stop' && this.timer) {
      clearTimeout(this.timer);
      this.finish();
    }
  }

  private finish() {
    this.timer = null;
    this.active--;
    const uci = FakeEngine.bestFor(this.searchFen);
    this.emit(`info depth 12 multipv 1 score cp 25 nodes 10 pv ${uci}`);
    this.emit(`bestmove ${uci}`);
  }
}

function makeService() {
  const svc = new StockfishService();
  const engine = new FakeEngine();
  const client = {
    worker: engine as unknown as Worker,
    isReady: true,
    readyPromise: Promise.resolve(),
    activeRequestId: 0,
    isSearching: false,
    label: 'interactive',
  };
  (svc as unknown as { interactiveClientInstance: unknown }).interactiveClientInstance = client;
  return { svc, engine };
}

const START = new Chess().fen();
const AFTER_F3 = (() => { const c = new Chess(); c.move('f3'); return c.fen(); })();
const AFTER_E4 = (() => { const c = new Chess(); c.move('e4'); return c.fen(); })();

describe('etkileşimli motor istekleri', () => {
  it('ardışık istekler ÜST ÜSTE BİNMEZ ve her sonuç kendi konumuna aittir', async () => {
    const { svc, engine } = makeService();
    // Sandbox gibi: önce başlangıç, hemen ardından hamle sonrası konumlar (eski kodda sonuçlar karışıyordu)
    const a = svc.evaluatePosition(START, 12, true);
    const aRes = await a;
    const b = await svc.evaluatePosition(AFTER_F3, 12, true);
    const c = await svc.evaluatePosition(AFTER_E4, 12, true);

    expect(engine.maxConcurrent).toBe(1);
    expect(aRes.bestMoveUci).toBe(FakeEngine.bestFor(START));
    expect(b.bestMoveUci).toBe(FakeEngine.bestFor(AFTER_F3));
    expect(c.bestMoveUci).toBe(FakeEngine.bestFor(AFTER_E4));
    // Önerilen hamle ilgili konumda yasal olmalı
    expect(isLegalUciMove(AFTER_F3, b.bestMoveUci)).toBe(true);
  });

  it('REGRESYON: eşzamanlı çakışan isteklerde motorda tek arama çalışır', async () => {
    const { svc, engine } = makeService();
    const results = await Promise.all([
      svc.evaluatePositionMultiPv(START, 11, 3),
      svc.evaluatePosition(AFTER_F3, 12, true),
    ]);
    expect(engine.maxConcurrent).toBe(1);
    // eval, multipv tarafından İPTAL EDİLMEDİ: sonuç geldi ve kendi konumuna ait
    expect((results[1] as { bestMoveUci: string }).bestMoveUci).toBe(FakeEngine.bestFor(AFTER_F3));
  });

  it('REGRESYON: panel (multipv), sandbox değerlendirmesini (eval) ezip askıda bırakmaz', async () => {
    const { svc } = makeService();
    const evalPromise = svc.evaluatePosition(AFTER_F3, 12, true);
    // 250 ms sonra panel aynı motordan alternatif hat ister (gerçek akış)
    const panel = svc.evaluatePositionMultiPv(AFTER_F3, 11, 3);
    const winner = await Promise.race([
      evalPromise.then(() => 'eval'),
      new Promise((r) => setTimeout(() => r('ASKIDA'), 500)),
    ]);
    expect(winner).toBe('eval');
    await panel;
  });

  it('aynı türden yeni istek eskisini iptal eder (eski sonuç dönmez)', async () => {
    const { svc } = makeService();
    let oldResolved = false;
    svc.evaluatePosition(START, 12, true).then(() => { oldResolved = true; });
    const latest = await svc.evaluatePosition(AFTER_E4, 12, true);
    await new Promise((r) => setTimeout(r, 50));
    expect(oldResolved).toBe(false);
    expect(latest.bestMoveUci).toBe(FakeEngine.bestFor(AFTER_E4));
  });

  it('iptal edilen yarım sonuç önbelleğe YAZILMAZ', async () => {
    const { svc, engine } = makeService();
    svc.evaluatePosition(START, 12, true); // iptal edilecek
    await svc.evaluatePosition(AFTER_E4, 12, true);
    const before = engine.searches.length;
    await svc.evaluatePosition(START, 12, true); // önbellekte olsaydı yeni arama açılmazdı
    expect(engine.searches.length).toBe(before + 1);
  });

  it('aynı konum ikinci kez istenirse önbellekten gelir', async () => {
    const { svc, engine } = makeService();
    await svc.evaluatePosition(AFTER_E4, 12, true);
    const n = engine.searches.length;
    await svc.evaluatePosition(AFTER_E4, 12, true);
    expect(engine.searches.length).toBe(n);
  });
});

describe('isLegalUciMove', () => {
  it('yasal ve yasadışı hamleleri ayırır', () => {
    expect(isLegalUciMove(START, 'e2e4')).toBe(true);
    expect(isLegalUciMove(AFTER_F3, 'e7e5')).toBe(true); // f3 sonrası sıra Siyah'ta
    expect(isLegalUciMove(AFTER_F3, 'e2e4')).toBe(false); // Beyaz'ın hamlesi, sıra onda değil
    expect(isLegalUciMove(AFTER_F3, 'f2f3')).toBe(false); // piyon zaten f3'te
    expect(isLegalUciMove(START, '')).toBe(false);
    expect(isLegalUciMove(START, '(none)')).toBe(false);
    expect(isLegalUciMove('7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7a8q')).toBe(true);
  });
});
