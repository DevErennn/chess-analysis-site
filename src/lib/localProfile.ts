import { LANG_KEY, isLang } from '../i18n';
import { getItem, removeItem, setItem, setRemember } from './deviceStorage';
import { loadLearnProgress, parseLearnProgress, saveLearnProgress } from './learn';
import { loadProgress, parseProgress, saveProgress } from './puzzles';
import { isSoundMuted, setSoundMuted } from './soundEffects';

/**
 * Üyeliksiz profil: her şey yalnızca bu tarayıcıda durur, hiçbir yere gönderilmez.
 * Sitenin yeni bir kaydı eklenirse anahtarı deviceStorage'daki öneklerden biriyle başlamalı ve PrivacyView'da anlatılmalıdır.
 */
const NICKNAME_KEY = 'chess_review_nickname';
export const MAX_NICKNAME = 24;
export const MAX_BACKUP_BYTES = 1_000_000;

const cleanNickname = (value: unknown): string =>
  typeof value === 'string'
    ? [...value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, MAX_NICKNAME).join('').trim()
    : '';

export function loadNickname(): string {
  return cleanNickname(getItem(NICKNAME_KEY));
}

/** Boş ad kaydı siler. Tarayıcı kayda izin vermezse false döner. */
export function saveNickname(value: string): boolean {
  const name = cleanNickname(value);
  if (name) return setItem(NICKNAME_KEY, name);
  removeItem(NICKNAME_KEY);
  return true;
}

/** Aranan kullanıcı adları başkalarına ait olabileceği için yedeğe konmaz. */
export function createBackup(now = new Date()): string {
  return JSON.stringify(
    {
      app: 'chess-review',
      version: 1,
      createdAt: now.toISOString(),
      nickname: loadNickname(),
      learn: { done: [...loadLearnProgress()] },
      puzzles: loadProgress(),
      lang: getItem(LANG_KEY),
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
  // Yedek yüklemek "bu cihazda hatırla" demektir; pencere bunu onaydan önce söyler.
  if (!setRemember(true) || !saveNickname(cleanNickname(data.nickname))) return false;
  saveLearnProgress(parseLearnProgress(JSON.stringify(data.learn ?? null)));
  saveProgress(parseProgress(JSON.stringify(data.puzzles ?? null)));
  setSoundMuted(data.muted === true);
  if (isLang(data.lang)) setItem(LANG_KEY, data.lang);
  return true;
}
