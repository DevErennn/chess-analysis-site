import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { resolveHistoryView } from '../appView';
import { filterOpenings } from '../openingFilter';
import { FEATURED_OPENINGS } from '../openingExplorer';
import { ENGINE_NAME } from '../engineInfo';
import { getStockfishService, ENGINE_URL_PRIMARY } from '../stockfishService';
import { LandingPage } from '../../components/landing/LandingPage';
import { AnalysisView } from '../../components/analysis/AnalysisView';
import { MoveInsightCard } from '../../components/analysis/MoveInsightCard';
import { parsePgnMetadata } from '../chessUtils';
import type { MoveAnalysis } from '../../types/chess';

const sources = Object.entries(
  import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
).filter(([f]) => !f.includes('/__tests__/'));

describe('geri tuşu: boş (siyah) ekran', () => {
  it('REGRESYON: yüklü maç yokken eski analiz kaydı ana sayfaya döner', () => {
    expect(resolveHistoryView('analysis', false)).toBe('landing');
    expect(resolveHistoryView('analysis', true)).toBe('analysis');
    expect(resolveHistoryView('play', false)).toBe('play');
    expect(resolveHistoryView(undefined, true)).toBe('landing');
  });
});

describe('motor sürümü', () => {
  it('arayüzde eski sürüm yazısı kalmadı, ad gerçek motorla uyuşuyor', () => {
    expect(sources.filter(([, t]) => /Stockfish[: ]*v?1[06]\b/.test(t)).map(([f]) => f)).toEqual([]);
    expect(ENGINE_URL_PRIMARY).toContain('sf18');
    expect(ENGINE_NAME).toContain('18');
    expect(getStockfishService().getEngineMetadata().name).toContain(ENGINE_NAME);
    expect(renderToString(<LandingPage onOpenProfile={() => {}} onOpenPrivacy={() => {}} onSelectGame={() => {}} />)).toContain(ENGINE_NAME);
  });
});

describe('arayüz sadeleştirme', () => {
  it('bileşenlerde süs emojisi yok', () => {
    const emoji = /[\u{1F300}-\u{1FAFF}\u26A1\u2B50\u2705\u274C\u2728\u26A0\u203C]/u;
    const offenders = sources
      .filter(([, t]) => emoji.test(t.replace(/\/\/.*$/gm, '')))
      .map(([f]) => f);
    expect(offenders).toEqual([]);
  });

  it('Bulmacalar sekmesi vardır', () => {
    expect(renderToString(<LandingPage onOpenProfile={() => {}} onOpenPrivacy={() => {}} onSelectGame={() => {}} onOpenPlayMode={() => {}} />)).toContain('Bulmacalar');
  });

  it('analiz ekranında Debug düğmesi yoktur', () => {
    const pgn = '[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 1-0';
    const html = renderToString(<AnalysisView pgn={pgn} metadata={parsePgnMetadata(pgn)} onBack={() => {}} />);
    expect(html).not.toMatch(/debug/i);
  });

  it('hamle açıklaması kırpılmadan, tamamı yazılır', () => {
    const comment = 'Uzun açıklama. '.repeat(30) + 'SON KELİME';
    const move = {
      moveNumber: 3, moveIndex: 5, color: 'b', san: 'Nf6', from: 'g8', to: 'f6',
      fenBefore: '', fenAfter: '', classification: 'good', comment,
    } as MoveAnalysis;
    const html = renderToString(<MoveInsightCard move={move} onShare={() => {}} />);
    expect(html).toContain('SON KELİME');
    expect(html).not.toMatch(/truncate|line-clamp|overflow-hidden/);
  });
});

describe('açılış arama', () => {
  it('Türkçe karakter ve aksan fark etmez, varyant ve ECO ile de bulur', () => {
    const ids = (q: string, side: 'all' | 'white' | 'black' = 'all') =>
      filterOpenings(FEATURED_OPENINGS, q, side).map((o) => o.id);
    expect(ids('grunfeld')).toEqual(['grunfeld-defense']);
    expect(ids('sah hint')).toContain('kings-indian');
    expect(ids('najdorf')).toEqual(['sicilian-defense']);
    expect(ids('E04')).toEqual(['catalan-opening']);
    expect(ids('', 'white').length + ids('', 'black').length).toBe(FEATURED_OPENINGS.length);
    expect(ids('zzz')).toEqual([]);
  });
});
