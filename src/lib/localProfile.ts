import { LANG_KEY, isLang } from '../i18n';
import { loadLearnProgress, parseLearnProgress, saveLearnProgress } from './learn';
import { loadProgress, parseProgress, saveProgress } from './puzzles';
import { isSoundMuted, setSoundMuted } from './soundEffects';

/**
 * Üyeliksiz profil: her şey yalnızca bu tarayıcıda durur, hiçbir yere gönderilmez.
 * Sitenin yeni bir kaydı eklenirse anahtarı PREFIXES'ten biriyle başlamalı ve PrivacyView'da anlatılmalıdır.
 */
const PREFIXES = ['chess_review_', 'chess_analysis_'];
const NICKNAME_KEY = 'chess_review_nickname';
export const MAX_NICKNAME = 24;
export const MAX_BACKUP_BYTES = 1_000_000;

const cleanNickname = (value: unknown): string =>
  typeof value === 'string'
    ? [...value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, MAX_NICKNAME).join('').trim()
    : '';

export function loadNickname(): string {
  try {
    return cleanNickname(localStorage.getItem(NICKNAME_KEY));
  } catch {
    return '';
  }
}

/** Boş ad kaydı siler. Tarayıcı kayda izin vermezse false döner. */
export function saveNickname(value: string): boolean {
  const name = cleanNickname(value);
  try {
    if (name) localStorage.setItem(NICKNAME_KEY, name);
    else localStorage.removeItem(NICKNAME_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Aranan kullanıcı adları başkalarına ait olabileceği için yedeğe konmaz. */
export function createBackup(now = new Date()): string {
  let lang: string | null = null;
  try {
    lang = localStorage.getItem(LANG_KEY);
  } catch {
    /* depolama kapalı */
  }
  return JSON.stringify(
    {
      app: 'chess-review',
      version: 1,
      createdAt: now.toISOString(),
      nickname: loadNickname(),
      learn: { done: [...loadLearnProgress()] },
      puzzles: loadProgress(),
      lang,
      muted: isSoundMuted(),
    },
    null,
    1,
  );
}

/** Yedeği bu cihazdaki ilerlemenin yerine koyar. Dosya bizim değilse hiçbir şeyi değiştirmeden false döner. */
export function restoreBackup(text: string): boolean {
  let data: Record<string, unknown> | null;
  try {
    data = JSON.parse(text) as Record<string, unknown> | null;
  } catch {
    return false;
  }
  if (!data || data.app !== 'chess-review' || data.version !== 1) return false;
  // Her alan, sitenin kendi okuyucusundan geçer: elle bozulmuş dosya ekranı çökertemez.
  if (!saveNickname(cleanNickname(data.nickname))) return false;
  saveLearnProgress(parseLearnProgress(JSON.stringify(data.learn ?? null)));
  saveProgress(parseProgress(JSON.stringify(data.puzzles ?? null)));
  setSoundMuted(data.muted === true);
  if (isLang(data.lang)) localStorage.setItem(LANG_KEY, data.lang);
  return true;
}

/** Sitenin bu tarayıcıda tuttuğu her şeyi siler; başka uygulamaların kayıtlarına dokunmaz. */
export function deleteLocalData(): boolean {
  try {
    for (const storage of [localStorage, sessionStorage]) {
      const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
      for (const key of keys) if (key && PREFIXES.some((p) => key.startsWith(p))) storage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}
