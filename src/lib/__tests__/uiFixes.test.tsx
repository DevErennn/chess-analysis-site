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
    expect(text.startsWith('Parlak hamle!')).toBe(true);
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
