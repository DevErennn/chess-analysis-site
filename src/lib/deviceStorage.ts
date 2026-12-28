import { useSyncExternalStore } from 'react';

/**
 * Sitenin tek depolama kapısı. Ziyaretçi "Evet, hatırla" demeden tarayıcıya hiçbir şey yazılmaz;
 * değerler yalnızca bellekte durur ve sayfa kapanınca gider. "Hayır" yanıtının kendisi saklanır ki
 * soru her girişte yinelenmesin. Başka dosyalar localStorage/sessionStorage'a doğrudan erişmemeli.
 */
const PREFIXES = ['chess_review_', 'chess_analysis_'];
const REMEMBER_KEY = 'chess_review_remember';

export type Remember = 'yes' | 'no' | null;

const memory = new Map<string, string>();
/** Tarayıcı depolamaya hiç izin vermiyorsa yanıt burada kalır. */
let sessionAnswer: Remember = null;
const listeners = new Set<() => void>();

const siteKeys = (storage: Storage): string[] =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(
    (k): k is string => k !== null && PREFIXES.some((p) => k.startsWith(p)),
  );

export function getRemember(): Remember {
  try {
    const saved = localStorage.getItem(REMEMBER_KEY);
    if (saved === 'yes' || saved === 'no') return saved;
  } catch {
    /* depolama kapalı */
  }
  return sessionAnswer;
}

/** Evet: bellektekiler tarayıcıya yazılır. Hayır: tarayıcıdakiler silinir, bu sayfa için bellekte kalır. */
export function setRemember(yes: boolean): boolean {
  let ok = true;
  try {
    if (yes) {
      localStorage.setItem(REMEMBER_KEY, 'yes');
      for (const [k, v] of memory) localStorage.setItem(k, v);
      memory.clear();
    } else {
      for (const k of siteKeys(localStorage)) {
        const value = localStorage.getItem(k);
        if (k !== REMEMBER_KEY && value !== null && !memory.has(k)) memory.set(k, value);
        localStorage.removeItem(k);
      }
      localStorage.setItem(REMEMBER_KEY, 'no');
    }
  } catch {
    ok = false;
    sessionAnswer = 'no';
  }
  listeners.forEach((l) => l());
  return ok;
}

export function getItem(key: string): string | null {
  const inMemory = memory.get(key);
  if (inMemory !== undefined) return inMemory;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Tarayıcı kayda izin vermezse değer bellekte kalır ve false döner. */
export function setItem(key: string, value: string): boolean {
  if (getRemember() === 'yes') {
    try {
      localStorage.setItem(key, value);
      memory.delete(key);
      return true;
    } catch {
      memory.set(key, value);
      return false;
    }
  }
  memory.set(key, value);
  return true;
}

export function removeItem(key: string): void {
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    /* depolama kapalı */
  }
}

/** Sitenin bu tarayıcıda tuttuğu her şeyi (yanıt dahil) siler; başka uygulamalara dokunmaz. */
export function clearAll(): boolean {
  memory.clear();
  sessionAnswer = null;
  try {
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of siteKeys(storage)) storage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useRemember = (): Remember => useSyncExternalStore(subscribe, getRemember, () => null);
