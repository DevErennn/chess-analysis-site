import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StockfishService, getEngineStatus, ENGINE_URL_PRIMARY, ENGINE_URL_FALLBACK } from '../stockfishService';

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

describe('engine health check', () => {
  beforeEach(() => { vi.useFakeTimers(); });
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
    await vi.advanceTimersByTimeAsync(21000);
    await p;
    expect(created).toEqual([ENGINE_URL_PRIMARY, ENGINE_URL_FALLBACK]);
    expect(getEngineStatus().state).toBe('fallback');
  });

  it('fails loudly (not silently crawling) when no engine answers', async () => {
    installFakeWorker(() => false);
    const svc = new StockfishService();
    const p = svc.waitReady();
    const assertion = expect(p).rejects.toThrow('Chess engine failed to start');
    await vi.advanceTimersByTimeAsync(45000);
    await assertion;
    expect(getEngineStatus().state).toBe('error');
  });
});
