import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  StockfishService,
  getEngineStatus,
  resetEngineAssetsPreload,
  ENGINE_URL_PRIMARY,
  ENGINE_URL_FALLBACK,
} from '../stockfishService';

type Listener = (e: MessageEvent) => void;

/** Fake worker. `answers(url)` decides whether this url ever replies to "uci". */
function installFakeWorker(answers: (url: string) => boolean) {
  const created: string[] = [];
  class FakeWorker {
    private listeners: Listener[] = [];
    onerror: unknown = null;
    url: string;
    constructor(url: string) {
      this.url = url;
      created.push(url);
    }
    addEventListener(_t: string, fn: Listener) { this.listeners.push(fn); }
    removeEventListener(_t: string, fn: Listener) { this.listeners = this.listeners.filter((l) => l !== fn); }
    postMessage(msg: string) {
      if (msg === 'uci' && answers(this.url)) {
        queueMicrotask(() => this.listeners.slice().forEach((l) => l({ data: 'uciok' } as MessageEvent)));
      }
    }
    terminate() {}
  }
  vi.stubGlobal('Worker', FakeWorker);
  return created;
}

/** Fake fetch: `wasmOk` false = server returns HTML for the wasm (the poisoned-cache situation). */
function installFakeFetch(wasmOk: boolean, chunks = 3) {
  vi.stubGlobal('fetch', async (url: string) => {
    const isWasm = String(url).endsWith('.wasm');
    let sent = 0;
    return {
      ok: true,
      status: 200,
      headers: { get: (h: string) => (h.toLowerCase() === 'content-type' ? (isWasm && !wasmOk ? 'text/html' : isWasm ? 'application/wasm' : 'text/javascript') : null) },
      arrayBuffer: async () => new ArrayBuffer(8),
      body: {
        getReader: () => ({
          read: async () => (sent++ < chunks ? { done: false, value: new Uint8Array(1000) } : { done: true, value: undefined }),
        }),
      },
    };
  });
}

describe('engine health check', () => {
  beforeEach(() => { vi.useFakeTimers(); resetEngineAssetsPreload(); installFakeFetch(true); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('becomes ready when the primary engine answers', async () => {
    const created = installFakeWorker(() => true);
    const svc = new StockfishService();
    await svc.waitReady();
    expect(created).toEqual([ENGINE_URL_PRIMARY]);
    expect(getEngineStatus().state).toBe('ready');
  });

  it('switches to the fallback engine when the primary stays silent (e.g. wasm blocked)', async () => {
    const created = installFakeWorker((url) => url === ENGINE_URL_FALLBACK);
    const svc = new StockfishService();
    const p = svc.waitReady();
    await vi.advanceTimersByTimeAsync(31000);
    await p;
    expect(created).toEqual([ENGINE_URL_PRIMARY, ENGINE_URL_FALLBACK]);
    expect(getEngineStatus().state).toBe('fallback');
  });

  it('fails loudly (not silently crawling) when no engine answers', async () => {
    installFakeWorker(() => false);
    const svc = new StockfishService();
    const p = svc.waitReady();
    const assertion = expect(p).rejects.toThrow('Chess engine failed to start');
    await vi.advanceTimersByTimeAsync(65000);
    await assertion;
    expect(getEngineStatus().state).toBe('error');
  });

  it('a slow download does NOT count as a silent engine (worker starts only after the files arrived)', async () => {
    const created = installFakeWorker(() => true);
    // download takes 40s (> the old 20s limit) in 4 slow chunks
    vi.stubGlobal('fetch', async (url: string) => {
      const isWasm = String(url).endsWith('.wasm');
      let sent = 0;
      return {
        ok: true, status: 200,
        headers: { get: (h: string) => (h.toLowerCase() === 'content-type' ? (isWasm ? 'application/wasm' : 'text/javascript') : null) },
        arrayBuffer: async () => new ArrayBuffer(8),
        body: { getReader: () => ({ read: async () => {
          if (!isWasm || sent >= 4) return { done: true, value: undefined };
          sent++;
          await new Promise((r) => setTimeout(r, 10000));
          return { done: false, value: new Uint8Array(1000) };
        } }) },
      };
    });
    const svc = new StockfishService();
    const p = svc.waitReady();
    await vi.advanceTimersByTimeAsync(41000);
    await p;
    expect(created).toEqual([ENGINE_URL_PRIMARY]); // no fallback switch
    expect(getEngineStatus().state).toBe('ready');
  });

  it('goes straight to the fallback when the wasm URL returns HTML instead of wasm', async () => {
    installFakeFetch(false);
    const created = installFakeWorker((url) => url === ENGINE_URL_FALLBACK);
    const svc = new StockfishService();
    await svc.waitReady();
    expect(created).toEqual([ENGINE_URL_FALLBACK]);
    expect(getEngineStatus().state).toBe('fallback');
  });
});
