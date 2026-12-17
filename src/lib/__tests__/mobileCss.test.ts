// @ts-nocheck  (Node 'fs' kullanır; uygulama derlemesine (tsc -b) dahil edilmemesi için tip denetimi kapalı)
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// vitest CSS dosyalarını '?raw' ile boş döndürdüğü için doğrudan diskten okunur.
const css = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf-8');

describe('mobil: genel CSS ayarları', () => {
  it('iOS yakınlaştırmasını önlemek için telefonda yazı kutuları 16px', () => {
    expect(css).toMatch(/max-width:\s*639px/);
    expect(css).toMatch(/textarea[\s\S]*font-size:\s*16px/);
  });
  it('çift dokunma gecikmesini kaldıran touch-action: manipulation var', () => {
    expect(css).toContain('touch-action: manipulation');
  });
  it('çentikli ekranlar için güvenli alan boşlukları tanımlı', () => {
    expect(css).toContain('safe-area-inset-left');
    expect(css).toContain('safe-area-inset-right');
  });
  it('gövde yüksekliği min-h-dvh (adres çubuğuna duyarlı)', () => {
    expect(css).toContain('min-h-dvh');
    expect(css).not.toContain('min-h-screen');
  });
});
