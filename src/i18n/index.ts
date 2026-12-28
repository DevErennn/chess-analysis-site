import { createElement, Fragment, useSyncExternalStore, type ReactNode } from 'react';

/**
 * Çeviri katmanı. Anahtar, Türkçe metnin kendisidir: `t('Geri Dön')`.
 * Çevirisi bulunmayan metin Türkçe kalır; eksikler `i18n.test.ts` tarafından yakalanır.
 * Aynı Türkçe sözcük iki anlama geliyorsa anahtara bağlam eklenir: `t('Hata|bildirim')`.
 */
export type Lang = 'tr' | 'en' | 'de' | 'es' | 'fr';
type Dict = Record<string, string>;
type Vars = Record<string, string | number>;

export const LANGUAGES: Array<{ id: Lang; name: string; locale: string }> = [
  { id: 'tr', name: 'Türkçe', locale: 'tr-TR' },
  { id: 'en', name: 'English', locale: 'en-GB' },
  { id: 'de', name: 'Deutsch', locale: 'de-DE' },
  { id: 'es', name: 'Español', locale: 'es-ES' },
  { id: 'fr', name: 'Français', locale: 'fr-FR' },
];

export const LANG_KEY = 'chess_review_lang';
export const isLang = (v: unknown): v is Lang => LANGUAGES.some((l) => l.id === v);

const LOADERS: Record<Exclude<Lang, 'tr'>, () => Promise<Dict[]>> = {
  // Dersler şimdilik yalnızca İngilizceye çevrili; diğer dillerde İngilizcesi gösterilir.
  en: () => Promise.all([import('./locales/lessons.en.json'), import('./locales/en.json')]).then(unwrap),
  de: () => Promise.all([import('./locales/lessons.en.json'), import('./locales/de.json')]).then(unwrap),
  es: () => Promise.all([import('./locales/lessons.en.json'), import('./locales/es.json')]).then(unwrap),
  fr: () => Promise.all([import('./locales/lessons.en.json'), import('./locales/fr.json')]).then(unwrap),
};
function unwrap(mods: Array<{ default: unknown }>): Dict[] {
  return mods.map((m) => m.default as Dict);
}

let lang: Lang = 'tr';
let dict: Dict = {};
let request = 0;
const listeners = new Set<() => void>();

export const getLang = (): Lang => lang;
export const getLocale = (): string => LANGUAGES.find((l) => l.id === lang)!.locale;

/** Metni etkin dile çevirir ve `{ad}` yer tutucularını doldurur. */
export function t(text: string, vars?: Vars): string {
  const out = dict[text] ?? text.replace(/\|[a-z]+$/, '');
  return vars ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : out;
}

/** Cümlenin içine öğe yerleştirir; sözcük sırası dile göre değişebilsin diye cümle bölünmez. */
export function rich(text: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return t(text)
    .split(/(\{\w+\})/)
    .map((part, i) => {
      const key = /^\{(\w+)\}$/.exec(part)?.[1];
      return createElement(Fragment, { key: i }, key && key in nodes ? nodes[key] : part);
    });
}

/** Modül düzeyindeki sabit metinleri işaretler; çeviri, gösterildiği yerde `t()` ile yapılır. */
export const msg = <T extends string>(text: T): T => text;

/** Yüzde işareti Türkçede sayıdan önce, diğer dillerde sonra yazılır. */
export function pct(value: string | number | undefined): string {
  if (lang === 'tr') return `%${value}`;
  return lang === 'en' ? `${value}%` : `${value}\u00a0%`;
}

/** Açılışların Türkçe adı yalnızca Türkçede, uluslararası adı diğer dillerde gösterilir. */
export const openingName = (o: { name: string; turkishName?: string }): string =>
  (lang === 'tr' && o.turkishName) || o.name;

/** Kayıtlı seçim yoksa tarayıcı diline bakar; Türkiye'deki ziyaretçi için Türkçe kalır. */
export function detectLang(saved: string | null, preferred: readonly string[], timeZone?: string): Lang {
  if (isLang(saved)) return saved;
  const codes = preferred.map((p) => p.slice(0, 2).toLowerCase());
  if (codes.includes('tr') || timeZone === 'Europe/Istanbul') return 'tr';
  return codes.find(isLang) ?? 'en';
}

async function apply(next: Lang): Promise<void> {
  const id = ++request;
  const loaded = next === 'tr' ? {} : (Object.assign({}, ...(await LOADERS[next]())) as Dict);
  if (id !== request) return; // Bu arada başka bir dil seçildi
  lang = next;
  dict = loaded;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', t('Chess Review - Ücretsiz ve sınırsız satranç oyun analizi platformu.'));
  }
  listeners.forEach((l) => l());
}

/** Uygulama çizilmeden önce çağrılır; sözlük indirilemezse site Türkçe açılır. */
export async function initLang(): Promise<void> {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(LANG_KEY);
  } catch {
    /* depolama kapalı */
  }
  try {
    await apply(detectLang(saved, navigator.languages ?? [], Intl.DateTimeFormat().resolvedOptions().timeZone));
  } catch {
    /* Türkçe devam */
  }
}

/** Dili değiştirir ve seçimi saklar. Sözlük indirilemezse hata fırlatır, dil değişmez. */
export async function setLang(next: Lang): Promise<void> {
  await apply(next);
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* depolama kapalı */
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Dil değişince bileşeni yeniden çizer. */
export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang, getLang);
