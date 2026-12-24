import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { AnalysisView } from '../../components/analysis/AnalysisView';
import { BoardWithArrows } from '../../components/analysis/BoardWithArrows';
import { parsePgnMetadata } from '../chessUtils';
import { explainMove } from '../moveExplainer';
import type { MoveAnalysis } from '../../types/chess';

const PGN = '[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0';
const view = () => renderToString(<AnalysisView pgn={PGN} metadata={parsePgnMetadata(PGN)} onBack={() => {}} />);

describe('Parlak hamle: ekran parlaması/titremesi yok', () => {
  const brilliant = {
    moveNumber: 1, moveIndex: 0, color: 'w', san: 'Qxf7+', from: 'b3', to: 'f7',
    fenBefore: '', fenAfter: '', classification: 'brilliant', comment: 'x',
  } as unknown as MoveAnalysis;

  it('tahta çerçevesi titremez, "GÖZ ALICI FEDA" etiketi çıkmaz', () => {
    const html = renderToString(
      <BoardWithArrows
        fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
        activeMove={brilliant}
        orientation="white"
      />
    );
    expect(html).not.toContain('animate-pulse');
    expect(html).not.toContain('GÖZ ALICI');
    expect(html).not.toContain('shadow-[0_0_40px');
    expect(html).not.toContain('ring-cyan');
  });

  it('Parlak hamle açıklama metninde belirtilir', () => {
    const text = explainMove({
      from: 'h5', to: 'f7', color: 'w',
      fenBefore: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
      evalBefore: { cp: 300, bestMoveUci: 'h5f7', depth: 20 },
      evalAfter: { cp: 400, bestMoveUci: 'e8e7', depth: 20 },
      classification: 'brilliant',
      winBefore: 70, winAfter: 75, winLoss: 0,
      sacrifice: { pieceName: 'Vezir', square: 'f7' },
    });
    expect(text.startsWith('Göz alıcı hamle!')).toBe(true);
    expect(text).toMatch(/feda/);
  });
});

describe('Telefonda sayfa kaydırılabilir', () => {
  it('ekrana kilitleme (h-screen/overflow-hidden) yalnızca masaüstünde (lg:) uygulanır', () => {
    const html = view();
    // Kök kapsayıcı: kilit sadece lg: önekiyle
    expect(html).toContain('lg:h-screen');
    expect(html).toContain('lg:overflow-hidden');
    expect(html).not.toMatch(/class="[^"]*(?<![:\w-])h-screen /);
    expect(html).not.toMatch(/class="[^"]*(?<![:\w-])overflow-hidden min-h-0/);
  });
  it('alt panel telefonda kendi içinde kaydırılmaz, masaüstünde kaydırılır', () => {
    const html = view();
    expect(html).toContain('lg:overflow-y-auto');
    expect(html).not.toMatch(/class="[^"]*(?<![:\w-])flex-1 min-h-0 lg:h-full overflow-y-auto/);
  });
  it('tahta paneli telefonda üste yapışık (sticky) kalır', () => {
    expect(view()).toContain('sticky top-0 z-20');
  });
});

describe('Ne olurdu? (Varyant Dene) paneli', () => {
  it('hem masaüstünde hem telefonda başlatma düğmesi vardır', () => {
    const count = (view().match(/Varyant Dene/g) ?? []).length;
    expect(count).toBeGreaterThanOrEqual(2);
  });
});

/** React SSR, yan yana metin parçalarının arasına <!-- --> koyar; karşılaştırmadan önce temizle. */
const text = (html: string) => html.replace(/<!-- -->/g, '');

describe('Ne olurdu? (Varyant Dene): hamle yapınca sonuç rozeti hemen görünür', () => {
  const FEN = 'rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP/RNBQKBNR b KQkq - 0 1';
  const move = (classification: string) =>
    ({
      moveNumber: 1, moveIndex: 0, color: 'w', san: 'f3', from: 'f2', to: 'f3',
      fenBefore: '', fenAfter: FEN, classification,
    } as unknown as MoveAnalysis);

  it('sonuç belli olunca tahtanın üstünde etiketli karar şeridi çıkar', () => {
    const html = text(renderToString(
      <BoardWithArrows fen={FEN} orientation="white" isSandboxMode activeMove={move('mistake')} />
    ));
    expect(html).toContain('sandbox-verdict');
    expect(html).toContain('f3: Hata');
    expect(html).not.toContain('değerlendiriliyor');
  });

  it('motor hesaplarken tahmin göstermez, "değerlendiriliyor" der', () => {
    const html = text(renderToString(
      <BoardWithArrows fen={FEN} orientation="white" isSandboxMode isEvaluating activeMove={move('good')} />
    ));
    expect(html).toContain('f3: değerlendiriliyor');
    // Tahmini ("İyi") sonuç sızmamalı
    expect(html).not.toContain('f3: İyi');
  });

  it('analiz modunda (sandbox dışı) karar şeridi çıkmaz', () => {
    const html = renderToString(<BoardWithArrows fen={FEN} orientation="white" activeMove={move('mistake')} />);
    expect(html).not.toContain('sandbox-verdict');
  });

  it('karar şeridi yanıp sönmez', () => {
    const html = text(renderToString(
      <BoardWithArrows fen={FEN} orientation="white" isSandboxMode activeMove={move('blunder')} />
    ));
    expect(html).toContain('f3: Büyük Hata');
    expect(html).not.toContain('animate-pulse');
  });
});
