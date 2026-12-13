import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Chess } from 'chess.js';
import {
  StockfishService,
  resetEngineAssetsPreload,
  isSearchSettled,
  ADAPTIVE_STOP_DEFAULT,
} from '../stockfishService';

type Listener = (e: MessageEvent) => void;
interface GoRecord { cmd: string; maxDepth: number; stopped: boolean }

/** Fake engine that streams one depth at a time and honours "stop". */
function installStreamingEngine(opts: { unstable: boolean }, goLog: GoRecord[]) {
  class FakeWorker {
    private listeners: Listener[] = [];
    private fen = '';
    private stopFlag = false;
    onerror: unknown = null;
    private emit(data: string) { this.listeners.slice().forEach((l) => l({ data } as MessageEvent)); }
    addEventListener(_t: string, fn: Listener) { this.listeners.push(fn); }
    removeEventListener(_t: string, fn: Listener) { this.listeners = this.listeners.filter((l) => l !== fn); }
    terminate() {}
    postMessage(msg: string) {
      if (msg === 'uci') queueMicrotask(() => this.emit('uciok'));
      else if (msg === 'isready') queueMicrotask(() => this.emit('readyok'));
      else if (msg === 'stop') this.stopFlag = true;
      else if (msg.startsWith('position fen ')) this.fen = msg.slice('position fen '.length);
      else if (msg.startsWith('go ')) void this.search(msg);
    }
    private async search(cmd: string) {
      const target = Number(cmd.match(/depth (\d+)/)?.[1] ?? 10);
      const base = this.fen.split(' ')[1] === 'w' ? 0 : 400; // white-to-move 0, black-to-move +400
      this.stopFlag = false;
      const rec: GoRecord = { cmd, maxDepth: 0, stopped: false };
      goLog.push(rec);
      for (let d = 1; d <= target; d++) {
        await new Promise((r) => setTimeout(r, 0)); // let the service react to the previous depth
        if (this.stopFlag) { rec.stopped = true; break; }
        const cp = base + (opts.unstable ? d * 50 : 0);
        rec.maxDepth = d;
        this.emit(`info depth ${d} multipv 1 score cp ${cp} pv e2e4`);
        this.emit(`info depth ${d} multipv 2 score cp ${cp - 20} pv d2d4`);
      }
      this.emit('bestmove e2e4');
    }
  }
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true, status: 200,
    headers: { get: (h: string) => (h.toLowerCase() === 'content-type' ? (String(url).endsWith('.wasm') ? 'application/wasm' : 'text/javascript') : null) },
    arrayBuffer: async () => new ArrayBuffer(8),
    body: null,
  }));
}

function sampleGame() {
  const chess = new Chess();
  const fens = [chess.fen()];
  const moves: Array<{ from: string; to: string }> = [];
  for (const san of ['e4', 'e5', 'Nf3', 'Nc6']) {
    const m = chess.move(san);
    moves.push({ from: m.from, to: m.to });
    fens.push(chess.fen());
  }
  return { fens, moves };
}

describe('isSearchSettled', () => {
  const snap = (firstMove: string, score: number) => ({ firstMove, score });
  const rule = ADAPTIVE_STOP_DEFAULT;

  it('is not settled below the minimum depth', () => {
    const h = new Map([[14, snap('e2e4', 10)], [15, snap('e2e4', 10)], [16, snap('e2e4', 10)]]);
    expect(isSearchSettled(h, 16, rule)).toBe(false);
  });
  it('is settled when move and score stay put for 3 depths', () => {
    const h = new Map([[15, snap('e2e4', 10)], [16, snap('e2e4', 18)], [17, snap('e2e4', 12)]]);
    expect(isSearchSettled(h, 17, rule)).toBe(true);
  });
  it('is not settled when the best move changed', () => {
    const h = new Map([[15, snap('d2d4', 10)], [16, snap('e2e4', 10)], [17, snap('e2e4', 10)]]);
    expect(isSearchSettled(h, 17, rule)).toBe(false);
  });
  it('is not settled when the score still moves by more than the tolerance', () => {
    const h = new Map([[15, snap('e2e4', 10)], [16, snap('e2e4', 40)], [17, snap('e2e4', 90)]]);
    expect(isSearchSettled(h, 17, rule)).toBe(false);
  });
});

describe('adaptive deep pass', () => {
  const goLog: GoRecord[] = [];
  beforeEach(() => { goLog.length = 0; resetEngineAssetsPreload(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  const run = async (adaptiveRefine?: boolean) => {
    const { fens, moves } = sampleGame();
    const svc = new StockfishService();
    await svc.analyzePositions(fens, { depth: 14, refineDepth: 20, moves, poolSize: 1, adaptiveRefine });
    return goLog.filter((g) => g.cmd.includes('depth 20'));
  };

  it('stops a settled position early (well before depth 20)', async () => {
    installStreamingEngine({ unstable: false }, goLog);
    const deep = await run();
    expect(deep.length).toBeGreaterThan(0);
    expect(deep.every((g) => g.stopped && g.maxDepth >= 17 && g.maxDepth < 20)).toBe(true);
  });

  it('keeps searching to full depth while the evaluation is still moving', async () => {
    installStreamingEngine({ unstable: true }, goLog);
    const deep = await run();
    expect(deep.length).toBeGreaterThan(0);
    expect(deep.every((g) => !g.stopped && g.maxDepth === 20)).toBe(true);
  });

  it('can be switched off', async () => {
    installStreamingEngine({ unstable: false }, goLog);
    const deep = await run(false);
    expect(deep.every((g) => !g.stopped && g.maxDepth === 20)).toBe(true);
  });
});
