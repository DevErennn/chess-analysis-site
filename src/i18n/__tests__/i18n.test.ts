// @ts-nocheck  (Kaynak kodu diskten okumak için Node 'fs' kullanır; bkz. mobileCss.test.ts)
import { afterEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { detectLang, getLang, LANGUAGES, openingName, pct, rich, setLang, t } from '../index';
import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import lessonsEn from '../locales/lessons.en.json';
import { LEARN_LEVELS } from '../../data/curriculum';
import { FEATURED_OPENINGS } from '../../lib/openingExplorer';

type Dict = Record<string, string>;
const UI: Record<string, Dict> = { en, de, es, fr };
const placeholders = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
const TURKISH = /[ğışĞİŞ]/;

/** Kaynak koddaki bütün t() / rich() / msg() anahtarlarını toplar. */
function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const visitFile = (file: string) => {
    const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, kind);
    const collect = (node: ts.Node) => {
      const compared = ts.isBinaryExpression(node.parent) && /^[!=]==?$/.test(node.parent.operatorToken.getText());
      if (ts.isStringLiteralLike(node) && !compared) keys.set(node.text, file);
      ts.forEachChild(node, collect);
    };
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && /^(t|rich|msg)$/.test(node.expression.getText()) && node.arguments[0]) {
        collect(node.arguments[0]);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  };
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== '__tests__' && name !== 'i18n') walk(path);
      } else if (/\.tsx?$/.test(name) && name !== 'AnalysisPreview.tsx') visitFile(path);
    }
  };
  walk('src');
  // Ekranda yalnızca varyantların açıklaması gösterilir.
  for (const v of FEATURED_OPENINGS.flatMap((o) => o.variants)) keys.set(v.description, 'openingExplorer');
  return keys;
}

const lessonTexts = LEARN_LEVELS.flatMap((level) =>
  level.modules.flatMap((m) => [
    m.title,
    m.summary,
    ...(m.lessons ?? []).flatMap((l) => [
      l.title,
      l.benefit,
      ...l.steps.flatMap((s) => {
        const step = s as { text: string; hint?: string; success?: string; then?: Array<{ hint?: string }> };
        return [step.text, step.hint, step.success, ...(step.then ?? []).map((x) => x.hint)];
      }),
    ]),
  ]),
).filter((x): x is string => !!x);

afterEach(() => setLang('tr'));

describe('çeviri sözlükleri', () => {
  const keys = usedKeys();

  it('arayüz metinleri gerçekten toplanıyor', () => expect(keys.size).toBeGreaterThan(700));

  it.each(Object.keys(UI))('%s: her arayüz metninin çevirisi var, yer tutucular aynı', (lang) => {
    const missing = [...keys].filter(([k]) => !UI[lang][k]?.trim()).map(([k, file]) => `${file}: ${k}`);
    expect(missing).toEqual([]);
    const broken = Object.entries(UI[lang]).filter(([k, v]) => placeholders(k) !== placeholders(v));
    expect(broken).toEqual([]);
  });

  it('her ders metninin İngilizcesi var', () => {
    expect(lessonTexts.filter((x) => !(lessonsEn as Dict)[x]?.trim())).toEqual([]);
  });

  it('çevirilerde Türkçe harf kalmamış', () => {
    const all = [...Object.values(UI), lessonsEn as Dict].flatMap((d) => Object.values(d));
    expect(all.filter((v) => TURKISH.test(v))).toEqual([]);
  });

  it('derslerdeki kare adları çeviride de aynı', () => {
    const squares = (s: string) =>
      [...new Set(s.match(/[a-h][1-8](?!\d)/g) ?? [])].sort().join();
    const differs = lessonTexts.filter((x) => squares(x) !== squares((lessonsEn as Dict)[x]));
    expect(differs).toEqual([]);
  });
});

describe('dil seçimi', () => {
  it('kayıtlı seçim her şeyden önce gelir', () => {
    expect(detectLang('de', ['tr-TR'], 'Europe/Istanbul')).toBe('de');
    expect(detectLang('xx', ['fr-FR'], 'Europe/Paris')).toBe('fr');
  });

  it('Türkiye’deki ve Türkçe tarayıcılı ziyaretçi Türkçe görür, diğerleri kendi dilini ya da İngilizceyi', () => {
    expect(detectLang(null, ['en-US'], 'Europe/Istanbul')).toBe('tr');
    expect(detectLang(null, ['de-DE', 'tr'], 'Europe/Berlin')).toBe('tr');
    expect(detectLang(null, ['es-MX', 'en'], 'America/Mexico_City')).toBe('es');
    expect(detectLang(null, ['ja-JP'], 'Asia/Tokyo')).toBe('en');
  });

  it('her dil yüklenir; metin, yüzde ve açılış adı ona göre yazılır', async () => {
    const opening = { name: 'Italian Game', turkishName: 'İtalyan Açılışı' };
    expect([t('Geri Dön'), pct(85), openingName(opening)]).toEqual(['Geri Dön', '%85', 'İtalyan Açılışı']);
    for (const { id } of LANGUAGES.filter((l) => l.id !== 'tr')) {
      await setLang(id);
      expect(getLang()).toBe(id);
      expect(t('Geri Dön')).toBe(UI[id]['Geri Dön']);
      expect(pct(85)).toMatch(/^85\s?%$/);
      expect(openingName(opening)).toBe('Italian Game');
    }
  });

  it('bağlam eki ekranda görünmez, rich() öğeyi cümlenin içine koyar', async () => {
    expect(t('Hata|bildirim')).toBe('Hata');
    await setLang('en');
    const html = renderToStaticMarkup(
      createElement('p', null, rich('{user} için Son {n} Maç', { user: createElement('b', null, 'Ada'), n: 5 })),
    );
    expect(html).not.toMatch(/\{\w+\}/);
    expect(html).toContain('<b>Ada</b>');
  });
});
