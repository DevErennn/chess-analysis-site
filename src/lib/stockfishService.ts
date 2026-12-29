import { engineSupports, sanitizeCastling } from './boardSetup';
import { ENGINE_NAME, ENGINE_FALLBACK_NAME } from './engineInfo';
import { Chess } from 'chess.js';
import type { EngineEvaluation, MultiPvCandidate, EngineScore } from '../types/chess';
import { evaluationToWinProbability, detectSacrifice } from './moveClassifier';
import { t, pct } from '../i18n';

export interface AnalysisOptions {
  depth?: number;
  multiPv?: number;
  profileId?: import('../types/chess').EngineProfileId;
  /** Depth used to re-search only the critical positions after the fast first pass (0 = disabled). */
  refineDepth?: number;
  /** The game's moves (from/to per ply). Lets the critical-position scan skip re-deriving them. */
  moves?: Array<{ from: string; to: string }>;
  /** Win% swing above which a move counts as critical (lower = more moves are re-searched deeply). */
  criticalSwing?: number;
  /** MultiPV gap (cp) above which a move counts as critical. */
  criticalGap?: number;
  /** Stop deep searches early once a position is settled (default on). */
  adaptiveRefine?: boolean;
  /** Called as soon as the fast first pass is complete (all positions, shallow depth). */
  onFirstPass?: (evals: EngineEvaluation[]) => void;
  /** Progress of the deep second pass. */
  onRefineProgress?: (p: { done: number; total: number }) => void;
  /** Number of parallel engine workers (default: derived from CPU cores, max 4). */
  poolSize?: number;
  onProgress?: (progress: {
    current: number;
    total: number;
    percent: number;
    fen: string;
    eval: EngineEvaluation;
  }) => void;
  signal?: AbortSignal;
}

/**
 * Normalizes FEN to its core position state:
 * [pieces, turn, castling, en-passant]
 * Discards halfmove clock and fullmove number so transpositions match.
 */
export function normalizeFen(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 4).join(' ');
}

/**
 * Normalizes raw engine UCI cp and mate output to universal White perspective:
 * Positive = White advantage, Negative = Black advantage.
 * Distinguishes pure centipawns vs discrete mate distance.
 */
export function normalizeScoreToWhite(
  fen: string,
  rawCp?: number,
  rawMate?: number | null
): { cp: number; mate: number | null; score: EngineScore } {
  const turn = fen.split(' ')[1] || 'w';
  const isWhite = turn === 'w';

  const mateWhite = rawMate !== null && rawMate !== undefined
    ? (isWhite ? rawMate : -rawMate)
    : null;

  let cpWhite = rawCp !== undefined
    ? (isWhite ? rawCp : -rawCp)
    : 0;

  // Convert mate distance into continuous centipawn equivalent for sorting/charts:
  // e.g. Mate in 1 for White = +9990, Mate in 2 = +9980
  // Mate in 1 for Black = -9990, Mate in 2 = -9980
  if (mateWhite !== null) {
    const absDist = Math.min(Math.abs(mateWhite), 100);
    const mateCpValue = 10000 - absDist * 10;
    cpWhite = mateWhite > 0 ? mateCpValue : -mateCpValue;
  }

  const score: EngineScore = mateWhite !== null
    ? { type: 'mate', mateIn: mateWhite }
    : { type: 'cp', cp: cpWhite };

  return { cp: cpWhite, mate: mateWhite, score };
}

// ---------------------------------------------------------------------
// Engine files + status (shown in the footer so a broken deploy is visible)
// ---------------------------------------------------------------------
// The file name carries a revision (r2): browsers cached an old HTML response under the previous
// URL for a year, so a changed engine must ship under a NEW url.
export const ENGINE_URL_PRIMARY = '/stockfish/sf18-lite-r2.js';
export const ENGINE_URL_FALLBACK = '/stockfish/stockfish.js';

export type EngineStatusState = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';
export interface EngineStatus {
  state: EngineStatusState;
  engine: string;
  message?: string;
}
let engineStatus: EngineStatus = { state: 'idle', engine: ENGINE_NAME };
const engineStatusListeners = new Set<(s: EngineStatus) => void>();
export function getEngineStatus(): EngineStatus {
  return engineStatus;
}
export function subscribeEngineStatus(fn: (s: EngineStatus) => void): () => void {
  engineStatusListeners.add(fn);
  return () => engineStatusListeners.delete(fn);
}
function setEngineStatus(next: EngineStatus): void {
  engineStatus = next;
  engineStatusListeners.forEach((fn) => fn(next));
}

export const ENGINE_WASM_URL = '/stockfish/sf18-lite-r2.wasm';
const ENGINE_WASM_BYTES = 7295411; // decoded size, used only for the progress percentage
const DOWNLOAD_STALL_MS = 30000; // no byte received for this long = download is stuck
const ENGINE_INIT_MS = 30000; // time the engine gets to answer AFTER its files are downloaded

let preloadPromise: Promise<boolean> | null = null;

/** Test helper. */
export function resetEngineAssetsPreload(): void {
  preloadPromise = null;
}

/**
 * Downloads the engine files with a visible progress ("indiriliyor %NN") BEFORE the worker starts.
 * Slow connections used to look like a dead engine: the 20s "no answer" timer ran during the
 * download. The worker's own fetch is then served from the browser cache (versioned, immutable).
 * Resolves false when the files cannot be fetched or have the wrong type (e.g. HTML instead of wasm).
 */
export function preloadEngineAssets(): Promise<boolean> {
  if (preloadPromise) return preloadPromise;
  preloadPromise = (async () => {
    const name = ENGINE_NAME;
    try {
      setEngineStatus({ state: 'loading', engine: name, message: t('indiriliyor {pct}', { pct: pct(0) }) });
      const js = await fetch(ENGINE_URL_PRIMARY, { cache: 'force-cache' });
      if (!js.ok) throw new Error(t('motor betiği {status}', { status: js.status }));
      await js.arrayBuffer();

      const res = await fetch(ENGINE_WASM_URL, { cache: 'force-cache' });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || !type.includes('wasm')) {
        throw new Error(t('wasm yanlış yanıt ({status}, {type})', { status: res.status, type: type || t('tür yok') }));
      }
      const reader = res.body?.getReader();
      if (!reader) {
        await res.arrayBuffer();
      } else {
        let received = 0;
        for (;;) {
          let stall: ReturnType<typeof setTimeout> | undefined;
          const chunk = await Promise.race([
            reader.read(),
            new Promise<never>((_, rej) => {
              stall = setTimeout(() => rej(new Error(t('indirme takıldı'))), DOWNLOAD_STALL_MS);
            }),
          ]).finally(() => stall && clearTimeout(stall));
          if (chunk.done) break;
          received += chunk.value?.length ?? 0;
          const done = Math.min(99, Math.round((received / ENGINE_WASM_BYTES) * 100));
          setEngineStatus({ state: 'loading', engine: name, message: t('indiriliyor {pct}', { pct: pct(done) }) });
        }
      }
      return true;
    } catch (err) {
      console.warn('Engine download failed:', err);
      setEngineStatus({
        state: 'error',
        engine: name,
        message: t('indirilemedi: {error}', { error: err instanceof Error ? err.message : String(err) }),
      });
      preloadPromise = null; // allow a retry later
      return false;
    }
  })();
  return preloadPromise;
}

interface WorkerClient {
  url?: string;
  label?: string;
  startPromise?: Promise<void> | null;
  worker: Worker | null;
  isReady: boolean;
  readyPromise: Promise<void> | null;
  activeRequestId: number;
  isSearching: boolean;
  currentFen?: string;
  currentDepth?: number;
  startedAt?: number;
}

/**
 * Decides which positions deserve the deep second pass. Both positions of a move are always
 * returned together (before + after) so the move is graded from evals of the same depth.
 * Critical = big win% swing, an "only move" (huge MultiPV gap), or a material sacrifice that
 * could be a Brilliant (these must be verified deeply: a depth-14 eval can make a bad sac look fine).
 */
/**
 * Adaptive stop for the deep pass: once the engine has repeated the same best move with an
 * (almost) unchanged score for `window` consecutive depths (starting at `minDepth`) the position is
 * settled and searching to the full depth only burns time. Measured on 4 games: ~50% less deep-pass
 * time with the same error/brilliant/miss labels as a fixed depth-20 search.
 */
export interface AdaptiveStop {
  minDepth: number;
  window: number;
  tolCp: number;
}
export const ADAPTIVE_STOP_DEFAULT: AdaptiveStop = { minDepth: 17, window: 3, tolCp: 15 };

interface DepthSnapshot {
  firstMove: string;
  score: number;
}

function scoreForStability(cp: number | undefined, mate: number | null | undefined): number {
  if (mate !== undefined && mate !== null) return mate > 0 ? 10000 - mate : -10000 - mate;
  return cp ?? 0;
}

/** Pure helper (unit tested): is the search settled at depth `d`? */
export function isSearchSettled(
  history: Map<number, DepthSnapshot>,
  d: number,
  rule: AdaptiveStop
): boolean {
  if (d < rule.minDepth) return false;
  const cur = history.get(d);
  if (!cur) return false;
  for (let j = 1; j < rule.window; j++) {
    const o = history.get(d - j);
    if (!o) return false;
    if (o.firstMove !== cur.firstMove) return false;
    if (Math.abs(o.score - cur.score) > rule.tolCp) return false;
  }
  return true;
}

/** Win% swing / MultiPV gap (cp) above which a move is re-searched deeply. */
export const CRITICAL_SWING_WIN_PCT = 1.5;
export const CRITICAL_ENGINE_GAP_CP = 100;

export function selectCriticalPositions(
  fens: string[],
  results: EngineEvaluation[],
  playedMoves?: Array<{ from: string; to: string }>,
  opts: { swing?: number; gap?: number } = {}
): Set<number> {
  const swingLimit = opts.swing ?? CRITICAL_SWING_WIN_PCT;
  const gapLimit = opts.gap ?? CRITICAL_ENGINE_GAP_CP;
  const critical = new Set<number>();
  for (let i = 0; i < fens.length - 1; i++) {
    const before = results[i];
    const after = results[i + 1];
    if (!before || !after || !before.bestMoveUci) continue;
    const mover = (fens[i].split(' ')[1] || 'w') as 'w' | 'b';
    const swing = evaluationToWinProbability(before, mover) - evaluationToWinProbability(after, mover);
    const l = before.lines;
    const gap = l && l.length > 1 ? Math.abs((l[0].cp ?? 0) - (l[1].cp ?? 0)) : 0;

    let sacrificeCandidate = false;
    if (swing < 15) {
      const played = playedMoves?.[i] ?? findPlayedMove(fens[i], fens[i + 1]);
      sacrificeCandidate = !!played && detectSacrifice(fens[i], played.from, played.to).isSacrifice;
    }

    if (swing >= swingLimit || gap >= gapLimit || sacrificeCandidate) {
      critical.add(i);
      critical.add(i + 1);
    }
  }
  return critical;
}

/** Finds the legal move that turns fenBefore into fenAfter (compares the first 4 FEN fields). */
function findPlayedMove(fenBefore: string, fenAfter: string): { from: string; to: string } | null {
  try {
    const target = fenAfter.split(' ').slice(0, 4).join(' ');
    const chess = new Chess(fenBefore);
    for (const m of chess.moves({ verbose: true })) {
      chess.move(m);
      const same = chess.fen().split(' ').slice(0, 4).join(' ') === target;
      chess.undo();
      if (same) return { from: m.from, to: m.to };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * A move is graded from two evaluations (position before / after). They MUST come from the
 * same search depth – a depth-14 eval next to a depth-20 eval can differ by 100cp and would
 * create fake mistakes. When depths differ, fall back to the shallow pass for both.
 */
export function consistentEvalPair(
  before: EngineEvaluation,
  after: EngineEvaluation
): [EngineEvaluation, EngineEvaluation] {
  if ((before.depth ?? 0) === (after.depth ?? 0)) return [before, after];
  return [before.shallow ?? before, after.shallow ?? after];
}

export class StockfishService {
  // Two dedicated workers: one for full game review, one for interactive on-board actions (Sandbox/MultiPV)
  private analysisClient: WorkerClient;
  // Created on first use: a full-game analysis alone needs just the analysis worker(s).
  private interactiveClientInstance: WorkerClient | null = null;
  private get interactiveClient(): WorkerClient {
    if (!this.interactiveClientInstance) {
      this.interactiveClientInstance = this.createWorkerClient('interactive');
    }
    return this.interactiveClientInstance;
  }

  // In-memory cache for evaluated FENs in the current session
  private positionCache = new Map<string, EngineEvaluation>();

  constructor() {
    this.analysisClient = this.createWorkerClient('analysis');
  }

  public getEngineMetadata() {
    return {
      name: `${ENGINE_NAME} NNUE WASM`,
      version: '18.0.8',
      runtime: 'WebAssembly (Web Worker)',
      defaultDepth: 16,
      defaultMultiPv: 2,
    };
  }

  private createWorkerClient(label: string): WorkerClient {
    const client: WorkerClient = {
      worker: null,
      isReady: false,
      readyPromise: null,
      activeRequestId: 0,
      isSearching: false,
      label,
    };
    const wasmSupported =
      typeof WebAssembly === 'object' && typeof WebAssembly.validate === 'function';
    // The worker itself is started in waitClientReady, once the engine files are downloaded.
    client.url = wasmSupported ? ENGINE_URL_PRIMARY : ENGINE_URL_FALLBACK;
    return client;
  }

  /** (Re)starts the engine worker of a client from the given script url. */
  private startWorker(client: WorkerClient, url: string): void {
    const label = client.label ?? 'worker';
    client.url = url;
    client.isReady = false;
    client.worker = null;
    client.readyPromise = null;
    setEngineStatus({
      state: 'loading',
      engine: url === ENGINE_URL_PRIMARY ? ENGINE_NAME : ENGINE_FALLBACK_NAME,
    });

    try {
      client.worker = new Worker(url);
    } catch (err) {
      console.error(`Failed to initialize Stockfish worker (${label}):`, err);
      return;
    }

    let resolveReady: (() => void) | null = null;
    client.readyPromise = new Promise((res) => {
      resolveReady = res;
    });

    client.worker.onerror = (err) => {
      console.error(`Stockfish worker error (${label}):`, err);
    };

    const worker = client.worker;
    const initHandler = (e: MessageEvent) => {
      const raw = typeof e.data === 'string' ? e.data : '';
      if (raw.includes('uciok') || raw.includes('readyok')) {
        client.isReady = true;
        resolveReady?.();
        resolveReady = null;
        worker.removeEventListener('message', initHandler);
        setEngineStatus({
          state: url === ENGINE_URL_PRIMARY ? 'ready' : 'fallback',
          engine: url === ENGINE_URL_PRIMARY ? ENGINE_NAME : ENGINE_FALLBACK_NAME,
        });
      }
    };

    worker.addEventListener('message', initHandler);
    worker.postMessage('uci');
    worker.postMessage('setoption name Hash value 16');
    worker.postMessage('isready');
  }

  /** Resolves true when the engine answered, false when it stayed silent for `ms`. */
  private async engineAnswered(client: WorkerClient, ms: number): Promise<boolean> {
    if (client.isReady) return true;
    if (!client.readyPromise) return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<false>((r) => {
      timer = setTimeout(() => r(false), ms);
    });
    const result = await Promise.race([client.readyPromise.then(() => true as const), timeout]);
    if (timer) clearTimeout(timer);
    return result;
  }

  /**
   * Makes sure the engine of this client is downloaded, started and answering.
   *  1. primary engine: download the files first (visible progress, stall detection)
   *  2. start the worker; it gets ENGINE_INIT_MS to answer
   *  3. silent primary -> switch once to the asm.js fallback; still silent -> throw
   */
  private waitClientReady(client: WorkerClient): Promise<void> {
    if (client.isReady) return Promise.resolve();
    if (!client.startPromise) {
      client.startPromise = this.bootClient(client).catch((err) => {
        client.startPromise = null; // a later call may retry
        throw err;
      });
    }
    return client.startPromise;
  }

  private async bootClient(client: WorkerClient): Promise<void> {
    if (!client.worker) {
      if (client.url === ENGINE_URL_PRIMARY && !(await preloadEngineAssets())) {
        client.url = ENGINE_URL_FALLBACK; // files unreachable: go straight to the fallback
      }
      this.startWorker(client, client.url ?? ENGINE_URL_FALLBACK);
    }
    if (await this.engineAnswered(client, ENGINE_INIT_MS)) return;

    if (client.url === ENGINE_URL_PRIMARY) {
      console.warn('Stockfish 18 did not answer in time, switching to the fallback engine.');
      client.worker?.terminate();
      this.startWorker(client, ENGINE_URL_FALLBACK);
      if (await this.engineAnswered(client, ENGINE_INIT_MS)) return;
    }

    client.worker?.terminate();
    client.worker = null;
    setEngineStatus({
      state: 'error',
      engine: 'Stockfish',
      message: t('Satranç motoru başlatılamadı (wasm yüklenemedi).'),
    });
    throw new Error('Chess engine failed to start');
  }

  // --- Etkileşimli motor: istekler SIRAYA girer -----------------------------------------
  // Tek motor üzerinde iki arama üst üste binerse, durdurulan aramanın "bestmove" mesajı yeni isteğe
  // karışır (yanlış öneri, askıda kalan sonuç). Bu yüzden istekler tek tek çalıştırılır.
  //
  // İki tür istek vardır ve birbirini İPTAL ETMEZ, sırayla çalışır:
  //   'eval'    : tek konum değerlendirmesi (Varyant Dene hamle puanı, rozet)
  //   'multipv' : alternatif hatlar paneli, bot hamlesi
  // Aynı türden yeni bir istek gelince eskisi iptal edilir (çalışıyorsa durdurulur). İptal edilen
  // isteğin promise'i sonuç DÖNDÜRMEZ — çağıranlar zaten kendi istek kimlikleriyle bunu yok sayıyordu.
  // (Eskiden panel, sandbox değerlendirmesini ezip askıda bırakıyordu; rozet hiç gelmiyordu.)
  private interactiveTickets: Record<'eval' | 'multipv', number> = { eval: 0, multipv: 0 };
  private interactiveRunning: 'eval' | 'multipv' | null = null;
  private interactiveLock: Promise<void> = Promise.resolve();

  private runInteractive<T>(
    kind: 'eval' | 'multipv',
    task: (isCurrent: () => boolean) => Promise<T>
  ): Promise<T> {
    const ticket = ++this.interactiveTickets[kind];
    const isCurrent = () => ticket === this.interactiveTickets[kind];

    // Aynı türden eski arama çalışıyorsa durdur ki sıradaki hemen başlayabilsin.
    if (this.interactiveRunning === kind && this.interactiveClientInstance?.isSearching) {
      this.interactiveClientInstance.worker?.postMessage('stop');
    }

    return new Promise<T>((resolve, reject) => {
      const previous = this.interactiveLock;
      let release: () => void = () => {};
      this.interactiveLock = new Promise<void>((r) => {
        release = r;
      });
      previous.then(async () => {
        if (!isCurrent()) {
          release(); // başlamadan geçersiz kaldı
          return;
        }
        this.interactiveRunning = kind;
        try {
          const result = await task(isCurrent);
          release();
          if (isCurrent()) resolve(result);
        } catch (err) {
          release();
          if (isCurrent()) reject(err);
        } finally {
          if (this.interactiveRunning === kind) this.interactiveRunning = null;
        }
      });
    });
  }

  public waitForReady(client: WorkerClient): Promise<void> {
    return new Promise((resolve) => {
      if (!client.worker) {
        resolve();
        return;
      }
      const readyHandler = (e: MessageEvent) => {
        const raw = typeof e.data === 'string' ? e.data : '';
        if (raw.includes('readyok')) {
          client.worker?.removeEventListener('message', readyHandler);
          resolve();
        }
      };
      client.worker.addEventListener('message', readyHandler);
      client.worker.postMessage('isready');
      setTimeout(() => {
        client.worker?.removeEventListener('message', readyHandler);
        resolve();
      }, 500);
    });
  }

  public async waitReady(): Promise<void> {
    await Promise.all([
      this.waitClientReady(this.analysisClient),
      this.interactiveClientInstance
        ? this.waitClientReady(this.interactiveClientInstance)
        : Promise.resolve(),
    ]);
  }

  public clearCache(): void {
    this.positionCache.clear();
  }

  /**
   * Pre-checks terminal game states (checkmate, draw).
   */
  private checkTerminalState(fen: string): EngineEvaluation | null {
    // Motorun desteklemediği kalabalık konumlar (bkz. engineSupports) motora hiç gönderilmez.
    if (!engineSupports(fen)) {
      return { cp: 0, mate: null, score: { type: 'cp', cp: 0 }, depth: 99, bestMoveUci: '', bestMoveSan: '', lines: [] };
    }
    try {
      const testChess = new Chess(fen);
      if (testChess.isCheckmate()) {
        const turn = fen.split(' ')[1] || 'w';
        const mateScore = turn === 'w' ? -1 : 1; // if White to move, White is checkmated
        const cp = mateScore > 0 ? 9990 : -9990;
        return {
          cp,
          mate: mateScore,
          score: { type: 'mate', mateIn: mateScore },
          depth: 99,
          bestMoveUci: '',
          bestMoveSan: '',
          lines: [],
        };
      }
      if (testChess.isDraw()) {
        return {
          cp: 0,
          mate: null,
          score: { type: 'cp', cp: 0 },
          depth: 99,
          bestMoveUci: '',
          bestMoveSan: '',
          lines: [],
        };
      }
    } catch {
      // ignore
    }
    return null;
  }

  /**
   * Executes a search on a specific worker client with MultiPV and dynamic timeout.
   */
  private runSearch(
    client: WorkerClient,
    fen: string,
    depth: number,
    multiPv = 3,
    maxMs?: number,
    adaptive?: AdaptiveStop
  ): Promise<EngineEvaluation> {
    return new Promise((resolve) => {
      if (!client.worker) {
        resolve({
          cp: 0,
          mate: null,
          score: { type: 'cp', cp: 0 },
          depth,
          bestMoveUci: '',
          bestMoveSan: '',
          lines: [],
        });
        return;
      }

      const requestId = ++client.activeRequestId;
      client.isSearching = true;
      client.currentFen = fen;
      client.currentDepth = depth;
      client.startedAt = Date.now();

      const candidateLines = new Map<number, {
        multipv: number;
        rawCp?: number;
        rawMate?: number | null;
        depth: number;
        pv: string;
      }>();

      let lastRawCp: number | undefined = undefined;
      let lastRawMate: number | null | undefined = undefined;
      let lastPv: string | undefined = undefined;
      let bestMoveUci = '';
      let isDone = false;
      const settledHistory = new Map<number, DepthSnapshot>();
      let stoppedEarly = false;

      const cleanupAndResolve = (result: EngineEvaluation) => {
        if (isDone) return;
        isDone = true;
        client.isSearching = false;
        if (timeoutId) clearTimeout(timeoutId);
        client.worker?.removeEventListener('message', onMessage);
        resolve(result);
      };

      // Safety-net timeout only. A too-short timeout truncates the search and makes the
      // evaluation depth inconsistent between positions (=> wrong classifications).
      const timeoutMs = Math.max(10000, depth * 1500);
      const timeoutId = setTimeout(() => {
        if (requestId === client.activeRequestId) {
          client.worker?.postMessage('stop');
          const normalized = normalizeScoreToWhite(fen, lastRawCp, lastRawMate);
          const lines = this.buildMultiPvLines(fen, candidateLines, depth);
          cleanupAndResolve({
            cp: normalized.cp,
            mate: normalized.mate,
            score: normalized.score,
            bestMoveUci: bestMoveUci || (lines[0]?.bestMoveUci ?? ''),
            bestMoveSan: lines[0]?.bestMoveSan ?? '',
            depth,
            pv: lastPv,
            lines,
          });
        }
      }, timeoutMs);

      const onMessage = (e: MessageEvent) => {
        if (client.activeRequestId !== requestId) return;

        const raw = typeof e.data === 'string' ? e.data : '';
        const lines = raw.split(/\r?\n/);

        for (const singleLine of lines) {
          const line = singleLine.trim();
          if (!line) continue;

          // Parse info line
          if (line.startsWith('info') && line.includes('score')) {
            const isBound = line.includes('lowerbound') || line.includes('upperbound');
            const cpMatch = line.match(/score cp (-?\d+)/);
            const mateMatch = line.match(/score mate (-?\d+)/);
            const mpvMatch = line.match(/multipv (\d+)/);
            const depthMatch = line.match(/depth (\d+)/);
            const pvMatch = line.match(/ pv (.*)$/);

            const mpvIndex = mpvMatch ? parseInt(mpvMatch[1], 10) : 1;
            const parsedDepth = depthMatch ? parseInt(depthMatch[1], 10) : depth;

            let curCp: number | undefined = undefined;
            let curMate: number | null | undefined = undefined;

            if (cpMatch) {
              curCp = parseInt(cpMatch[1], 10);
              curMate = null;
            } else if (mateMatch) {
              curMate = parseInt(mateMatch[1], 10);
              curCp = undefined;
            }

            const pv = pvMatch ? pvMatch[1] : '';

            // Store candidate line
            if (!isBound || !candidateLines.has(mpvIndex)) {
              candidateLines.set(mpvIndex, {
                multipv: mpvIndex,
                rawCp: curCp,
                rawMate: curMate,
                depth: parsedDepth,
                pv,
              });
            }

            // Adaptive stop: remember the top line per completed depth, and stop once it is settled.
            // The check runs when the LAST MultiPV line of a depth arrives, so all lines are complete.
            if (adaptive && !isBound) {
              if (mpvIndex === 1) {
                settledHistory.set(parsedDepth, {
                  firstMove: pv.split(' ')[0] ?? '',
                  score: scoreForStability(curCp, curMate),
                });
              }
              if (
                !stoppedEarly &&
                mpvIndex === multiPv &&
                parsedDepth < depth &&
                isSearchSettled(settledHistory, parsedDepth, adaptive)
              ) {
                stoppedEarly = true;
                client.worker?.postMessage('stop');
              }
            }

            // Top line updates primary score
            if (mpvIndex === 1 && (!isBound || (lastRawCp === undefined && lastRawMate === undefined))) {
              if (curCp !== undefined) {
                lastRawCp = curCp;
                lastRawMate = null;
              } else if (curMate !== undefined) {
                lastRawMate = curMate;
                lastRawCp = undefined;
              }
              if (pv) {
                lastPv = pv;
              }
            }
          }

          // Parse bestmove
          if (line.startsWith('bestmove')) {
            const parts = line.split(/\s+/);
            const parsedMove = parts[1] || '';
            const pvFirstMove = lastPv ? lastPv.trim().split(/\s+/)[0] : '';
            bestMoveUci = (parsedMove && parsedMove !== '(none)') ? parsedMove : pvFirstMove;

            const normalized = normalizeScoreToWhite(fen, lastRawCp, lastRawMate);
            const linesList = this.buildMultiPvLines(fen, candidateLines, depth);

            // SAN for top move
            let bestMoveSan = bestMoveUci;
            if (linesList[0]?.bestMoveSan) {
              bestMoveSan = linesList[0].bestMoveSan;
            } else {
              try {
                if (bestMoveUci && bestMoveUci !== '(none)') {
                  const chess = new Chess(fen);
                  const from = bestMoveUci.slice(0, 2);
                  const to = bestMoveUci.slice(2, 4);
                  const promotion = bestMoveUci.length > 4 ? bestMoveUci.slice(4, 5) : undefined;
                  const moveRes = chess.move({ from, to, promotion });
                  if (moveRes) bestMoveSan = moveRes.san;
                }
              } catch {
                // ignore
              }
            }

            cleanupAndResolve({
              cp: normalized.cp,
              mate: normalized.mate,
              score: normalized.score,
              bestMoveUci,
              bestMoveSan,
              depth,
              pv: lastPv,
              lines: linesList,
            });
            return;
          }
        }
      };

      client.worker.addEventListener('message', onMessage);
      client.worker.postMessage(`setoption name MultiPV value ${multiPv}`);
      client.worker.postMessage(`position fen ${sanitizeCastling(fen)}`);
      // maxMs = hard time cap per position (whichever comes first, depth or time) so a slow device
      // can never spend minutes on a single deep position
      client.worker.postMessage(maxMs ? `go depth ${depth} movetime ${maxMs}` : `go depth ${depth}`);
    });
  }

  private buildMultiPvLines(
    fen: string,
    candidateMap: Map<number, { multipv: number; rawCp?: number; rawMate?: number | null; depth: number; pv: string }>,
    targetDepth: number
  ): MultiPvCandidate[] {
    const rawList = Array.from(candidateMap.values()).sort((a, b) => a.multipv - b.multipv);

    return rawList.map((item) => {
      const uciMoves = item.pv ? item.pv.trim().split(/\s+/) : [];
      const bestMoveUci = uciMoves[0] || '';
      let bestMoveSan = bestMoveUci;
      const pvSanList: string[] = [];

      try {
        const chess = new Chess(fen);
        for (let i = 0; i < Math.min(uciMoves.length, 5); i++) {
          const u = uciMoves[i];
          const from = u.slice(0, 2);
          const to = u.slice(2, 4);
          const promotion = u.length > 4 ? u.slice(4, 5) : undefined;
          const res = chess.move({ from, to, promotion });
          if (res) {
            if (i === 0) bestMoveSan = res.san;
            pvSanList.push(res.san);
          } else {
            break;
          }
        }
      } catch {
        // fallback
      }

      const normalized = normalizeScoreToWhite(fen, item.rawCp, item.rawMate);

      return {
        multipv: item.multipv,
        cp: normalized.cp,
        mate: normalized.mate,
        score: normalized.score,
        bestMoveUci,
        bestMoveSan,
        depth: item.depth || targetDepth,
        pv: item.pv,
        pvSanList,
      };
    });
  }

  /**
   * Evaluates a single FEN position using the interactive worker (on-board / sandbox).
   * Fully isolated from full game review.
   */
  public evaluatePosition(
    fen: string,
    depth = 14,
    _interactive?: boolean
  ): Promise<EngineEvaluation> {
    const terminal = this.checkTerminalState(fen);
    if (terminal) return Promise.resolve(terminal);

    const cacheKey = `${normalizeFen(fen)}_${depth}_1`;
    const cached = this.positionCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    return this.runInteractive('eval', async (isCurrent) => {
      try {
        await this.waitClientReady(this.interactiveClient);
      } catch {
        // Engine unavailable (status shows it in the footer): neutral, empty evaluation
        return { cp: 0, mate: null, score: { type: 'cp', cp: 0 }, depth: 0, bestMoveUci: '', bestMoveSan: '', lines: [] } as EngineEvaluation;
      }

      const evaluation = await this.runSearch(this.interactiveClient, fen, depth, 1);

      // Savunma: önerilen hamle bu konumda yasal değilse sonuç tutarsızdır; yanlış öneri gösterme ve önbelleğe yazma.
      if (evaluation.bestMoveUci && !isLegalUciMove(fen, evaluation.bestMoveUci)) {
        return { ...evaluation, bestMoveUci: '', bestMoveSan: '', lines: [] };
      }
      // Yeni bir istek bu aramayı yarıda kestiyse sonuç eksiktir: önbelleğe yazma.
      if (evaluation.bestMoveUci && isCurrent()) {
        this.positionCache.set(cacheKey, evaluation);
      }
      return evaluation;
    });
  }

  /**
   * Evaluates top candidate engine lines (MultiPV) on interactiveClient.
   */
  public evaluatePositionMultiPv(
    fen: string,
    depth = 14,
    count = 3
  ): Promise<MultiPvCandidate[]> {
    const terminal = this.checkTerminalState(fen);
    if (terminal) return Promise.resolve([]);

    return this.runInteractive('multipv', async () => {
      try {
        await this.waitClientReady(this.interactiveClient);
      } catch {
        return [] as MultiPvCandidate[];
      }
      const evaluation = await this.runSearch(this.interactiveClient, fen, depth, count);
      return evaluation.lines || [];
    });
  }

  /**
   * Analyzes all positions of a game.
   *  - Pass 1: every position at `depth` (fast), spread over a small pool of workers.
   *  - Pass 2 (optional): only the critical positions (big win% swings / only-moves) are
   *    re-searched at `refineDepth`, both sides of a move together so evals stay comparable.
   * Each position is searched exactly once per pass (N+1 searches for N moves).
   */
  public async analyzePositions(
    fens: string[],
    options: AnalysisOptions = {}
  ): Promise<EngineEvaluation[]> {
    await this.waitClientReady(this.analysisClient);

    const total = fens.length;
    const targetDepth = options.depth || 14;
    const targetMultiPv = options.multiPv || 2;
    const refineDepth = options.refineDepth && options.refineDepth > targetDepth ? options.refineDepth : 0;

    // Each engine worker costs ~110-150 MB. Keep the pool small, and 1 on low-memory devices.
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
    const cores = nav?.hardwareConcurrency || 2;
    const memGb = nav?.deviceMemory ?? 8;
    const defaultPool = memGb >= 8 && cores >= 8 ? 3 : memGb >= 8 && cores >= 4 ? 2 : 1;
    const poolSize = Math.max(1, Math.min(options.poolSize ?? defaultPool, 3, total));

    // Pool: the shared analysis worker + extra workers that live only for this run
    const extraClients: WorkerClient[] = [];
    for (let i = 1; i < poolSize; i++) extraClients.push(this.createWorkerClient(`analysis-${i}`));
    const pool = [this.analysisClient, ...extraClients];
    await Promise.all(extraClients.map((c) => this.waitClientReady(c)));

    for (const c of pool) {
      c.worker?.postMessage('ucinewgame');
      c.worker?.postMessage('isready');
    }
    await new Promise((r) => setTimeout(r, 40));

    const results: EngineEvaluation[] = new Array(total);
    let finished = 0;

    const searchOne = async (
      client: WorkerClient,
      fen: string,
      depth: number,
      maxMs?: number,
      adaptive?: AdaptiveStop
    ): Promise<EngineEvaluation> => {
      const terminal = this.checkTerminalState(fen);
      if (terminal) return terminal;
      const key = `${normalizeFen(fen)}_${depth}_${targetMultiPv}`;
      const cached = this.positionCache.get(key);
      if (cached) return cached;
      const evaluation = await this.runSearch(client, fen, depth, targetMultiPv, maxMs, adaptive);
      if (evaluation.bestMoveUci) this.positionCache.set(key, evaluation);
      await this.waitForReady(client); // flush a late 'bestmove' after a timeout/stop
      return evaluation;
    };

    const runPass = async (indices: number[], depth: number, countProgress: boolean) => {
      let next = 0;
      await Promise.all(
        pool.map(async (client) => {
          while (next < indices.length) {
            if (options.signal?.aborted) return;
            const idx = indices[next++];
            const evaluation = await searchOne(client, fens[idx], depth);
            results[idx] = evaluation;
            if (countProgress) {
              finished++;
              options.onProgress?.({
                current: finished,
                total,
                percent: Math.round((finished / total) * 100),
                fen: fens[idx],
                eval: evaluation,
              });
            }
          }
        })
      );
    };

    try {
      // ---- Pass 1 -------------------------------------------------------
      await runPass(fens.map((_, i) => i), targetDepth, true);
      if (options.signal?.aborted) {
        this.stop();
        return results.filter(Boolean);
      }
      options.onFirstPass?.(results.slice());

      // ---- Pass 2: refine only critical positions -----------------------
      if (refineDepth) {
        const critical = selectCriticalPositions(fens, results, options.moves, {
          swing: options.criticalSwing,
          gap: options.criticalGap,
        });
        const idxs = [...critical].sort((a, b) => a - b);
        // Cached shallow results must not be reused for the deeper pass (different key = fine)
        let done = 0;
        let next = 0;
        const maxMs = refineDepth * 500; // d20 -> 10s cap per position
        const adaptive: AdaptiveStop | undefined =
          options.adaptiveRefine === false
            ? undefined
            : { ...ADAPTIVE_STOP_DEFAULT, minDepth: Math.max(ADAPTIVE_STOP_DEFAULT.minDepth, refineDepth - 3) };
        options.onRefineProgress?.({ done: 0, total: idxs.length });
        await Promise.all(
          pool.map(async (client) => {
            while (next < idxs.length) {
              if (options.signal?.aborted) return;
              const idx = idxs[next++];
              const deep = await searchOne(client, fens[idx], refineDepth, maxMs, adaptive);
              results[idx] = deep === results[idx] ? deep : { ...deep, shallow: results[idx] };
              done++;
              options.onRefineProgress?.({ done, total: idxs.length });
            }
          })
        );
      }
    } finally {
      for (const c of extraClients) c.worker?.terminate();
    }

    return results;
  }

  public stop(): void {
    if (this.analysisClient.worker && this.analysisClient.isSearching) {
      this.analysisClient.worker.postMessage('stop');
      this.analysisClient.isSearching = false;
    }
  }

  public terminate(): void {
    this.analysisClient.worker?.terminate();
    this.interactiveClientInstance?.worker?.terminate();
    this.interactiveClientInstance = null;
  }

  /**
   * Generates a bot move calibrated to the requested ELO (100 - 3200).
   * Runs on interactiveClient so it never blocks full-game analysis.
   */
  public async getBotMove(
    fen: string,
    elo: number
  ): Promise<{ uci: string; from: string; to: string; promotion?: string } | null> {
    const chess = new Chess(fen);
    if (chess.isGameOver()) return null;

    const config = getBotSearchConfig(elo);
    const lines = await this.evaluatePositionMultiPv(fen, config.depth, config.multiPv);
    return selectBotMoveFromCandidates(fen, lines, elo);
  }
}

export interface BotSearchConfig {
  depth: number;
  multiPv: number;
  blunderRate: number;
  maxCandidates: number;
  topMoveWeight: number;
}

export function getBotSearchConfig(elo: number): BotSearchConfig {
  const clamped = Math.max(100, Math.min(3200, elo));
  if (clamped <= 300) {
    return { depth: 2, multiPv: 5, blunderRate: 0.55, maxCandidates: 5, topMoveWeight: 0.25 };
  }
  if (clamped <= 700) {
    return { depth: 3, multiPv: 5, blunderRate: 0.30, maxCandidates: 5, topMoveWeight: 0.40 };
  }
  if (clamped <= 1100) {
    return { depth: 5, multiPv: 5, blunderRate: 0.14, maxCandidates: 4, topMoveWeight: 0.55 };
  }
  if (clamped <= 1500) {
    return { depth: 7, multiPv: 4, blunderRate: 0.05, maxCandidates: 3, topMoveWeight: 0.70 };
  }
  if (clamped <= 1900) {
    return { depth: 9, multiPv: 3, blunderRate: 0.01, maxCandidates: 2, topMoveWeight: 0.82 };
  }
  if (clamped <= 2400) {
    return { depth: 11, multiPv: 2, blunderRate: 0, maxCandidates: 2, topMoveWeight: 0.90 };
  }
  if (clamped <= 2800) {
    return { depth: 13, multiPv: 1, blunderRate: 0, maxCandidates: 1, topMoveWeight: 1 };
  }
  return { depth: 15, multiPv: 1, blunderRate: 0, maxCandidates: 1, topMoveWeight: 1 };
}

function parseUciMove(uci: string): { uci: string; from: string; to: string; promotion?: string } | null {
  if (!uci || uci.length < 4) return null;
  return {
    uci,
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  };
}

export function selectBotMoveFromCandidates(
  fen: string,
  candidates: MultiPvCandidate[],
  elo: number,
  randomFn: () => number = Math.random
): { uci: string; from: string; to: string; promotion?: string } | null {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  const config = getBotSearchConfig(elo);

  // Beginner / casual blunder simulation
  if (config.blunderRate > 0 && randomFn() < config.blunderRate && legalMoves.length > 1) {
    const idx = Math.floor(randomFn() * legalMoves.length);
    const chosen = legalMoves[idx];
    return {
      uci: `${chosen.from}${chosen.to}${chosen.promotion || ''}`,
      from: chosen.from,
      to: chosen.to,
      promotion: chosen.promotion,
    };
  }

  const validCandidates = candidates
    .slice(0, config.maxCandidates)
    .map((c) => parseUciMove(c.bestMoveUci))
    .filter((m): m is NonNullable<typeof m> => m !== null);

  if (validCandidates.length > 0) {
    if (validCandidates.length === 1 || randomFn() < config.topMoveWeight) {
      return validCandidates[0];
    }
    const altIdx = 1 + Math.floor(randomFn() * (validCandidates.length - 1));
    return validCandidates[altIdx];
  }

  // Fallback to random legal move if engine returned no candidates
  const fallback = legalMoves[Math.floor(randomFn() * legalMoves.length)];
  return {
    uci: `${fallback.from}${fallback.to}${fallback.promotion || ''}`,
    from: fallback.from,
    to: fallback.to,
    promotion: fallback.promotion,
  };
}

// Singleton instance
let stockfishInstance: StockfishService | null = null;

export function getStockfishService(): StockfishService {
  if (!stockfishInstance) {
    stockfishInstance = new StockfishService();
  }
  return stockfishInstance;
}

/** UCI hamlesi (ör. "e2e4", "e7e8q") bu FEN'de yasal mı? */
export function isLegalUciMove(fen: string, uci: string): boolean {
  if (!uci || uci.length < 4 || uci === '(none)') return false;
  try {
    const chess = new Chess(fen);
    return chess
      .moves({ verbose: true })
      .some((m) => m.from === uci.slice(0, 2) && m.to === uci.slice(2, 4) && (!uci[4] || m.promotion === uci[4]));
  } catch {
    return false;
  }
}
