import { msg, t } from '../i18n';
export type EngineProfileId = 'stockfish-16' | 'tactical-depth' | 'master-deep' | 'fast-scan';

export interface EngineProfile {
  id: EngineProfileId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  badgeColor: string;
  isFast?: boolean;

  // ---- Modun motoru gerçekte nasıl çalıştırdığı (arayüzde de gösterilir) ----
  /** 1. geçiş: oyundaki TÜM konumların taranacağı derinlik. */
  firstPassDepth: number;
  /** 2. geçiş: kritik hamlelerin yeniden taranacağı derinlik (0 = 2. geçiş yok). */
  refineDepth: number;
  /** Aynı anda hesaplanan aday hamle (MultiPV) sayısı. */
  multiPv: number;
  /** Win% kaybı bu değeri aşan hamleler "kritik" sayılır (düşük = daha çok hamle derin taranır). */
  criticalSwing: number;
  /** 1. ve 2. aday hamle arasındaki fark (cp) bu değeri aşarsa hamle "kritik" sayılır. */
  criticalGap: number;
  /** Kritik hamlelerin kabaca oyundaki oranı (yalnızca süre tahmini için). */
  criticalRatio: number;
  /** Göz Alıcı hamle ancak derin doğrulamadan sonra verilebilir. */
  canAwardBrilliant: boolean;
  /** Kartta gösterilen kısa özellik maddeleri. */
  highlights: string[];
}

export const ENGINE_PROFILES: Record<EngineProfileId, EngineProfile> = {
  'fast-scan': {
    id: 'fast-scan',
    name: msg('Hızlı İnceleme (FAST)'),
    shortName: 'FAST',
    tagline: msg('Saniyeler içinde genel bakış'),
    description:
      msg('Tüm hamleler tek geçişte, düşük derinlikte taranır. Derin doğrulama yapılmaz; ince taktikler ve Göz Alıcı hamleler kaçabilir.'),
    badgeColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    isFast: true,
    firstPassDepth: 12,
    refineDepth: 0,
    multiPv: 2,
    criticalSwing: 1.5,
    criticalGap: 100,
    criticalRatio: 0,
    canAwardBrilliant: false,
    highlights: [msg('Tek geçiş · Derinlik 12'), msg('Doğrulama yok'), msg('En hızlı sonuç')],
  },
  'stockfish-16': {
    id: 'stockfish-16',
    name: 'Dengeli Analiz (NORMAL)',
    shortName: 'NORMAL',
    tagline: msg('Hız ve doğruluk dengesi'),
    description:
      msg('Tüm hamleler Derinlik 14 ile taranır, kritik hamleler Derinlik 20 ile yeniden doğrulanır. Çoğu oyun için önerilen mod.'),
    badgeColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
    firstPassDepth: 14,
    refineDepth: 20,
    multiPv: 2,
    criticalSwing: 1.5,
    criticalGap: 100,
    criticalRatio: 0.25,
    canAwardBrilliant: true,
    highlights: [msg('Tarama D14 → Doğrulama D20'), msg('2 aday hamle'), msg('Önerilen')],
  },
  'tactical-depth': {
    id: 'tactical-depth',
    name: msg('Taktiksel Analiz (TAKTİKSEL)'),
    shortName: msg('TAKTİKSEL'),
    tagline: msg('Fedalar ve gizli taktikler'),
    description:
      msg('4 aday hamle aynı anda hesaplanır ve çok daha fazla hamle yeniden taranır. Fedaları, tek çözüm hamlelerini ve şah hücumlarını yakalamak için uygundur.'),
    badgeColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    firstPassDepth: 14,
    refineDepth: 18,
    multiPv: 4,
    criticalSwing: 0.7,
    criticalGap: 50,
    criticalRatio: 0.5,
    canAwardBrilliant: true,
    highlights: [msg('Tarama D14 → Doğrulama D18'), msg('4 aday hamle'), msg('Daha çok hamle doğrulanır')],
  },
  'master-deep': {
    id: 'master-deep',
    name: 'Usta Seviyesi Analiz (DEEP)',
    shortName: 'DEEP',
    tagline: msg('En derin ve en yavaş'),
    description:
      msg('Tarama Derinlik 16, kritik hamlelerde Derinlik 22 arama. En güvenilir sonuçları verir ancak uzun sürer; güçlü bilgisayarda kullanın.'),
    badgeColor: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    firstPassDepth: 16,
    refineDepth: 22,
    multiPv: 3,
    criticalSwing: 1.0,
    criticalGap: 70,
    criticalRatio: 0.35,
    canAwardBrilliant: true,
    highlights: [msg('Tarama D16 → Doğrulama D22'), msg('3 aday hamle'), msg('En güvenilir, en yavaş')],
  },
};

export const DEFAULT_PROFILE_ID: EngineProfileId = 'stockfish-16';

/**
 * Kasparov–Topalov 1999 oyunu üzerinde, Stockfish 18 Lite WASM ile ölçülen konum başına süre (sn, MultiPV 2).
 * Tarayıcıda cihaza göre 1.5-2 kat daha yavaş olabilir.
 */
const SECONDS_PER_POSITION: Array<[number, number]> = [
  [12, 0.2],
  [14, 0.42],
  [16, 0.92],
  [18, 1.5],
  [20, 3.8],
  [22, 6],
  [24, 10],
];

function secondsAtDepth(depth: number, multiPv: number): number {
  let base = SECONDS_PER_POSITION[SECONDS_PER_POSITION.length - 1][1];
  for (const [d, s] of SECONDS_PER_POSITION) {
    if (depth <= d) {
      base = s;
      break;
    }
  }
  // MultiPV 2 -> 1.0x, 3 -> ~1.5x, 4 -> ~1.95x
  const mpvFactor = 1 + Math.max(0, multiPv - 2) * 0.48;
  return base * mpvFactor;
}

/** Tek işçi (worker) için yaklaşık toplam süre (saniye). */
export function estimateAnalysisSeconds(profile: EngineProfile, positions: number): number {
  const first = positions * secondsAtDepth(profile.firstPassDepth, profile.multiPv);
  const refine = profile.refineDepth
    ? positions * profile.criticalRatio * secondsAtDepth(profile.refineDepth, profile.multiPv)
    : 0;
  return first + refine;
}

/** "≈ 20 sn", "≈ 2 dk" gibi okunabilir süre. */
export function formatEstimate(seconds: number): string {
  if (seconds < 90) return t('≈ {n} sn', { n: Math.max(5, Math.round(seconds / 5) * 5) });
  return t('≈ {n} dk', { n: Math.round(seconds / 60) });
}
