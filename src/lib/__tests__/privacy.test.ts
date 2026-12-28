// @ts-nocheck  (Kaynak kodu diskten okumak için Node 'fs' kullanır; bkz. mobileCss.test.ts)
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? (n === '__tests__' || n === 'locales' ? [] : files(p)) : /\.(tsx?|css)$/.test(n) ? [p] : [];
  });
const source = files('src').map((f) => readFileSync(f, 'utf8')).join('\n');

/** Gizlilik metnindeki sözler: biri bozulursa önce PrivacyView güncellenmelidir. */
describe('gizlilik metni kodla uyumlu', () => {
  it('tarayıcı yalnızca metinde sayılan sitelere veri isteği yapabilir', () => {
    const csp = JSON.stringify(JSON.parse(readFileSync('vercel.json', 'utf8')));
    const hosts = [...new Set(csp.match(/https:\/\/[\w.-]+/g))].sort();
    expect(hosts).toEqual(['https://api.chess.com', 'https://lichess.org']);
    expect(source).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it('depolamaya yalnızca izin kapısından erişilir', () => {
    const direct = files('src').filter((f) => /(local|session)Storage\b/.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
    expect(direct.map((f) => f.replace(/\\/g, '/'))).toEqual(['src/lib/deviceStorage.ts']);
  });

  it('Lichess’e yalnızca arama yapınca bağlanılır', () => {
    expect(source).not.toContain('cloud-eval');
    expect(readFileSync('src/components/landing/LichessImporter.tsx', 'utf8')).not.toContain('useMountRestore');
  });

  it('çerez, ölçüm aracı ve veri toplayan sunucu işlevi yok', () => {
    expect(source).not.toMatch(/document\.cookie|gtag\(|@vercel\/analytics/);
    expect(existsSync('api')).toBe(false);
  });

  it('bütün depolama anahtarları "Verilerimi sil" kapsamında', () => {
    const keys = [...source.matchAll(/(?:_KEY = |LAST_TAB: |(?:get|set|remove)Item\()['"`]([\w-]+)/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(5);
    expect(keys.filter((k) => !/^chess_(review|analysis)_/.test(k))).toEqual([]);
  });
});
