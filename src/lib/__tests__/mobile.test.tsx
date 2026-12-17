import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { EvalBar } from '../../components/analysis/EvalBar';
import { AnalysisView } from '../../components/analysis/AnalysisView';
import { AnalysisControls } from '../../components/analysis/AnalysisControls';
import { MoveHistoryTable } from '../../components/analysis/MoveHistoryTable';
import { BoardWithArrows } from '../../components/analysis/BoardWithArrows';
import { parsePgnMetadata } from '../chessUtils';
import type { MoveAnalysis } from '../../types/chess';
import indexHtml from '../../../index.html?raw';

// Kaynak dosyaları Vite ile ham metin olarak oku (Node API'si gerektirmez, tsc/build ile uyumlu).
const sources = import.meta.glob('/src/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const appSources = Object.entries(sources).filter(([f]) => !f.includes('/__tests__/'));
const read = (rel: string): string => {
  if (rel === 'index.html') return indexHtml;
  const hit = sources['/' + rel];
  if (hit === undefined) throw new Error('Kaynak bulunamadı: ' + rel);
  return hit;
};
const offendersOf = (pattern: RegExp | string): string[] =>
  appSources
    .filter(([, text]) => (typeof pattern === 'string' ? text.includes(pattern) : pattern.test(text)))
    .map(([f]) => f);

const PGN = '[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0';
const view = () => renderToString(<AnalysisView pgn={PGN} metadata={parsePgnMetadata(PGN)} onBack={() => {}} />);

describe('mobil: genel ayarlar', () => {
  it('görüntü alanı çentikli ekranlar için viewport-fit=cover içerir', () => {
    expect(read('index.html')).toContain('viewport-fit=cover');
  });
  it('REGRESYON: pencereler adres çubuğunu hesaba katan dvh kullanır (vh değil)', () => {
    expect(offendersOf(/max-h-\[\d+vh\]/)).toEqual([]);
  });
  it('REGRESYON: sayfa yüksekliği min-h-screen (100vh) değil min-h-dvh kullanır', () => {
    expect(offendersOf('min-h-screen')).toEqual([]);
  });
  it('REGRESYON: arayüzde 11 pikselden küçük yazı (text-[10px]) kalmadı', () => {
    expect(offendersOf('text-[10px]')).toEqual([]);
  });
});

describe('mobil: değerlendirme çubuğu', () => {
  it('yatay çubuk tam genişlikte ve ince; puanı gösterir', () => {
    const html = renderToString(<EvalBar horizontal cp={150} />);
    expect(html).toContain('w-full h-6');
    expect(html).toContain('+1.5');
    expect(html).toContain('Beyaz önde');
  });
  it('yatay çubukta Siyah öndeyse etiket siyah bölgede ve işaret doğru', () => {
    const html = renderToString(<EvalBar horizontal cp={-400} />);
    expect(html).toContain('−4.0');
    expect(html).toContain('Siyah önde');
  });
  it('yatay çubuk analiz yokken "—" gösterir', () => {
    const html = renderToString(<EvalBar horizontal hasEval={false} />);
    expect(html).toContain('—');
    expect(html).not.toContain('0.0');
  });
  it('yatay çubukta tahta çevrilince Beyaz sağ tarafa geçer', () => {
    const white = renderToString(<EvalBar horizontal cp={300} orientation="white" />);
    const black = renderToString(<EvalBar horizontal cp={300} orientation="black" />);
    // Aynı puan: yönelime göre sol bölgenin rengi tersine döner
    const leftBg = (h: string) => /bg-\[#(f1f1f1|1b1a17)\] transition-all/.exec(h)![1];
    expect(leftBg(white)).toBe('f1f1f1');
    expect(leftBg(black)).toBe('1b1a17');
  });
});

describe('mobil: analiz ekranı yerleşimi', () => {
  it('telefonda yatay, masaüstünde dikey değerlendirme çubuğu çizilir', () => {
    const html = view();
    expect(html).toContain('class="lg:hidden"'); // yatay çubuk kapsayıcısı
    expect(html).toContain('hidden lg:block self-stretch'); // dikey çubuk
  });
  it('tahta, ekran yüksekliğine göre sınırlı (dvh) ve satırlardan ayrı boyutlanır', () => {
    const html = view();
    expect(html).toContain('max-w-[min(100%,37dvh)]');
    expect(html).toContain('max-w-[420px]'); // oyuncu satırları/hızlı kontroller daha geniş
  });
  it('REGRESYON: telefonda yinelenen oynatma satırı yok (masaüstünde var)', () => {
    const html = renderToString(
      <AnalysisControls
        currentStep={0} totalSteps={10} isPlaying={false} isAnalyzing={false} analysisProgress={0}
        onFirst={() => {}} onPrev={() => {}} onNext={() => {}} onLast={() => {}}
        onTogglePlay={() => {}} onFlipBoard={() => {}} onStartAnalysis={() => {}} onStopAnalysis={() => {}}
      />
    );
    expect(html).toContain('hidden lg:flex items-center justify-between');
  });
  it('hızlı kontrol çubuğu düğmeleri en az 44 piksel (min-h-11)', () => {
    const html = view();
    expect((html.match(/min-h-11/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });
});

describe('mobil: hamle listesi', () => {
  const m = (color: 'w' | 'b', san: string): MoveAnalysis =>
    ({ moveNumber: 1, moveIndex: 0, color, san, from: 'e2', to: 'e4', fenBefore: '', fenAfter: '', evalAfter: 20, evalBefore: 20 } as unknown as MoveAnalysis);
  it('her hamle hücresinin tamamı dokunma alanıdır (min-h-11) ve liste sayfayı sürüklemez', () => {
    const html = renderToString(
      <MoveHistoryTable moves={[m('w', 'e4'), m('b', 'e5')]} currentStep={0} onSelectStep={() => {}} />
    );
    expect((html.match(/w-full min-h-11/g) ?? []).length).toBe(2);
    expect(html).toContain('overscroll-contain-y');
  });
});

describe('mobil: dokunarak taşıma (sandbox)', () => {
  it('seçili kare ve yasal hamle noktaları tahtaya çizilir', () => {
    const html = renderToString(
      <BoardWithArrows
        fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
        orientation="white"
        isSandboxMode
        onSquareClick={() => {}}
        selectedSquare="e2"
        legalTargets={[{ square: 'e3', capture: false }, { square: 'e4', capture: false }]}
      />
    );
    expect(html).toContain('radial-gradient');
    expect(html).toContain('rgba(255, 221, 51');
  });
  it('seçim yokken nokta çizilmez', () => {
    const html = renderToString(
      <BoardWithArrows
        fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
        orientation="white"
        isSandboxMode
        onSquareClick={() => {}}
      />
    );
    expect(html).not.toContain('radial-gradient');
  });
});

describe('mobil: giriş sayfası', () => {
  it('PGN kartı başlığı telefonda alt alta dizilir (düğmeler taşmaz)', () => {
    const src = read('src/components/landing/PgnInputCard.tsx');
    expect(src).toContain('flex flex-col sm:flex-row');
    expect(src).not.toMatch(/flex items-center justify-between gap-4 mb-4 pb-4/);
  });
  it('özellik kartı açıklamaları kırpılmaz (truncate yok)', () => {
    expect(read('src/components/landing/LandingPage.tsx')).not.toMatch(/text-\[11px\] text-gray-400 truncate/);
  });
});
