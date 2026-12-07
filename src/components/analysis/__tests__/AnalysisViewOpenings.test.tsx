import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { AnalysisView } from '../AnalysisView';
import { FEATURED_OPENINGS } from '../../../lib/openingExplorer';
import type { GameMetadata } from '../../../types/chess';

describe('AnalysisView from OpeningsExplorerCard', () => {
  it('renders AnalysisView without crashing for every opening and variant', () => {
    for (const opening of FEATURED_OPENINGS) {
      for (const variant of opening.variants) {
        const pairs: string[] = [];
        for (let i = 0; i < variant.moves.length; i += 2) {
          const moveNumber = Math.floor(i / 2) + 1;
          const w = variant.moves[i];
          const b = variant.moves[i + 1];
          pairs.push(b ? `${moveNumber}. ${w} ${b}` : `${moveNumber}. ${w}`);
        }

        const pgn = [
          `[Event "Açılış Çalışması: ${variant.name.replace(/"/g, "'")}"]`,
          `[Site "ChessReview"]`,
          `[White "Beyaz (${opening.turkishName.replace(/"/g, "'")})"]`,
          `[Black "Siyah (${variant.turkishName.replace(/"/g, "'")})"]`,
          `[ECO "${variant.eco}"]`,
          `[Opening "${variant.name.replace(/"/g, "'")}"]`,
          `[Result "*"]`,
          '',
          `${pairs.join(' ')} *`,
        ].join('\n');

        const metadata: GameMetadata = {
          white: { name: 'Beyaz (Açılış)' },
          black: { name: 'Siyah (Açılış)' },
          event: `Açılış Çalışması: ${opening.turkishName} — ${variant.turkishName}`,
          eco: variant.eco,
          opening: variant.name,
          result: '*',
          pgn,
        };

        const html = renderToString(
          <AnalysisView pgn={pgn} metadata={metadata} onBack={() => {}} />
        );

        expect(html).toContain('Geri Dön');
        expect(html).toContain(variant.moves[0]);
      }
    }
  });
});
