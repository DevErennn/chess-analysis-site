import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Chess } from 'chess.js';
import { StockfishService, resetEngineAssetsPreload } from '../stockfishService';

type Listener = (e: MessageEvent) => void;

/** Fake engine: white-to-move positions score 0, black-to-move positions score +400 (black POV)
 *  => every white move looks like a big swing, so deep-pass candidates exist. */
function installFakeEngine(commands: string[]) {
  class FakeWorker {
    private listeners: Listener[] = [];
    private fen = '';
    onerror: unknown = null;
    onmessage: Listener | null = null;
    private emit(data: string) {
      queueMicrotask(() => this.listeners.slice().forEach((l) => l({ data } as MessageEvent)));
    }
    addEventListener(_t: string, fn: Listener) { this.listeners.push(fn); }
    removeEventListener(_t: string, fn: Listener) { this.listeners = this.listeners.filter((l) => l !== fn); }
    terminate() {}
    postMessage(msg: string) {
      commands.push(msg);
      if (msg === 'uci') this.emit('uciok');
      else if (msg === 'isready') this.emit('readyok');
      else if (msg.startsWith('position fen ')) this.fen = msg.slice('position fen '.length);
      else if (msg.startsWith('go ')) {
        const depth = Number(msg.match(/depth (\d+)/)?.[1] ?? 10);
        const cp = this.fen.split(' ')[1] === 'w' ? 0 : 400;
        this.emit(`info depth ${depth} multipv 1 score cp ${cp} nodes 1 pv e2e4`);
        this.emit(`info depth ${depth} multipv 2 score cp ${cp - 20} nodes 1 pv d2d4`);
        this.emit('bestmove e2e4');
      }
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

describe('two-phase analysis', () => {
  const commands: string[] = [];
  beforeEach(() => { commands.length = 0; resetEngineAssetsPreload(); installFakeEngine(commands); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reports the first pass before any deep search starts, then refines with a time cap', async () => {
    const chess = new Chess();
    const fens = [chess.fen()];
    const moves: Array<{ from: string; to: string }> = [];
    for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']) {
      const m = chess.move(san);
      moves.push({ from: m.from, to: m.to });
      fens.push(chess.fen());
    }

    const svc = new StockfishService();
    let firstPassLen = 0;
    let deepCommandsBeforeFirstPass = -1;
    const refine: Array<{ done: number; total: number }> = [];

    const evals = await svc.analyzePositions(fens, {
      depth: 14,
      refineDepth: 20,
      moves,
      poolSize: 1,
      onFirstPass: (first) => {
        firstPassLen = first.length;
        deepCommandsBeforeFirstPass = commands.filter((c) => c.includes('movetime')).length;
      },
      onRefineProgress: (p) => refine.push(p),
    });

    expect(firstPassLen).toBe(fens.length); // every position already evaluated
    expect(deepCommandsBeforeFirstPass).toBe(0); // ... before the first deep search
    const deep = commands.filter((c) => c.startsWith('go ') && c.includes('depth 20'));
    expect(deep.length).toBeGreaterThan(0);
    expect(deep.every((c) => c.includes('movetime 10000'))).toBe(true); // hard cap per position
    expect(refine.at(-1)?.done).toBe(refine.at(-1)?.total);
    expect(evals.some((e) => e.shallow)).toBe(true); // refined positions keep the shallow result
    // the fast pass itself has no time cap
    expect(commands.filter((c) => c.startsWith('go depth 14')).length).toBe(fens.length);
  });
});
