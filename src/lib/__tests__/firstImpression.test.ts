// @ts-nocheck  (Dosyaları diskten okumak için Node 'fs' kullanır; bkz. mobileCss.test.ts)
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

describe('ilk izlenim', () => {
  const html = readFileSync('index.html', 'utf8');

  it('arama ve paylaşım bilgileri tam, görseli gerçekten var', () => {
    expect(html).toMatch(/<title>[^<]*Satranç Analizi[^<]*<\/title>/);
    const image = html.match(/og:image" content="https:\/\/[^/]+\/([^"]+)"/)?.[1];
    expect(existsSync(join('public', image))).toBe(true);
    const description = html.match(/name="description" content="([^"]+)"/)[1];
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it('arayüz görselleri küçük tutulur', () => {
    const big = readdirSync('public').filter((f) => /\.(png|jpe?g|svg)$/.test(f) && statSync(join('public', f)).size > 200_000);
    expect(big).toEqual([]);
  });

  it('tanıtım penceresi kendiliğinden açılmaz', () => {
    const app = readFileSync('src/App.tsx', 'utf8');
    expect(app.match(/setIsWelcomeOpen\(true\)/g)).toHaveLength(1);
  });
});
