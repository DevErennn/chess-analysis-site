import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAll, getItem, getRemember, setItem, setRemember } from '../deviceStorage';
import { createBackup, loadNickname, MAX_NICKNAME, restoreBackup, saveNickname } from '../localProfile';
import { loadLearnProgress, saveLearnProgress } from '../learn';
import { emptyProgress, loadProgress, saveProgress } from '../puzzles';
import { addSearchHistory } from '../searchHistory';

class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key = (i: number) => [...this.map.keys()][i] ?? null;
  getItem = (k: string) => this.map.get(k) ?? null;
  setItem = (k: string, v: string) => void this.map.set(k, String(v));
  removeItem = (k: string) => void this.map.delete(k);
}

let local: MemoryStorage;
let session: MemoryStorage;
const installStorage = () => {
  local = new MemoryStorage();
  session = new MemoryStorage();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', session);
  vi.stubGlobal('window', { localStorage: local, sessionStorage: session });
};
beforeEach(() => {
  installStorage();
  clearAll();
  setRemember(true);
});
afterEach(() => vi.unstubAllGlobals());

describe('takma ad', () => {
  it('temizlenir, kısaltılır, boş ad kaydı siler', () => {
    saveNickname('  Ada \n\u200b Can  ');
    expect(loadNickname()).toBe('Ada Can');
    saveNickname('♞'.repeat(50));
    expect([...loadNickname()]).toHaveLength(MAX_NICKNAME);
    saveNickname('   ');
    expect(local.getItem('chess_review_nickname')).toBeNull();
  });

  it('tarayıcı kayda izin vermezse çökmez, false döner', () => {
    local.setItem = () => {
      throw new Error('QuotaExceeded');
    };
    expect(saveNickname('Ada')).toBe(false);
  });
});

describe('yedek', () => {
  it('başka cihazda adı, dersleri, bulmacaları ve ayarları geri getirir', () => {
    saveNickname('Ada');
    saveLearnProgress(new Set(['a', 'b']));
    saveProgress({ ...emptyProgress(), rating: 1234, played: 9, solved: 7, seen: ['x'] });
    local.setItem('chess_review_lang', 'de');
    local.setItem('chess_analysis_sound_muted', 'true');
    const backup = createBackup();

    installStorage();
    expect(restoreBackup(backup)).toBe(true);
    expect(loadNickname()).toBe('Ada');
    expect([...loadLearnProgress()]).toEqual(['a', 'b']);
    expect(loadProgress()).toMatchObject({ rating: 1234, played: 9, solved: 7, seen: ['x'] });
    expect(local.getItem('chess_review_lang')).toBe('de');
    expect(local.getItem('chess_analysis_sound_muted')).toBe('true');
  });

  it('aranan kullanıcı adlarını içermez', () => {
    addSearchHistory('lichess', 'BaskaBiri');
    expect(createBackup()).not.toContain('BaskaBiri');
  });

  it.each(['', 'null', '[]', '{}', '{"app":"baska","version":1}', '{"app":"chess-review","version":2}'])(
    'tanınmayan dosya mevcut kayda dokunmaz: %s',
    (text) => {
      saveNickname('Ada');
      expect(restoreBackup(text)).toBe(false);
      expect(loadNickname()).toBe('Ada');
    },
  );

  it('bozulmuş alanlar güvenli değerlere döner', () => {
    const bad = { app: 'chess-review', version: 1, nickname: { a: 1 }, learn: 'x', puzzles: { rating: 'çok', seen: 5 }, lang: '<b>' };
    expect(restoreBackup(JSON.stringify(bad))).toBe(true);
    expect(loadNickname()).toBe('');
    expect(loadLearnProgress().size).toBe(0);
    expect(loadProgress()).toEqual(emptyProgress());
    expect(local.getItem('chess_review_lang')).toBeNull();
  });
});

describe('verilerimi sil', () => {
  it('sitenin bütün kayıtlarını siler, başkasınınkine dokunmaz', () => {
    saveNickname('Ada');
    saveLearnProgress(new Set(['a']));
    saveProgress(emptyProgress());
    addSearchHistory('chesscom', 'hikaru');
    local.setItem('chess_analysis_sound_muted', 'true');
    session.setItem('chess_review_welcomed', 'true');
    local.setItem('baska_uygulama', '1');
    expect(clearAll()).toBe(true);
    expect([...local.map.keys()]).toEqual(['baska_uygulama']);
    expect(session.map.size).toBe(0);
  });
});

describe('hatırlama izni', () => {
  const fresh = () => {
    installStorage();
    clearAll();
  };

  it('yanıt verilmeden tarayıcıya hiçbir şey yazılmaz, site yine çalışır', () => {
    fresh();
    saveNickname('Ada');
    saveLearnProgress(new Set(['a']));
    addSearchHistory('lichess', 'hikaru');
    expect(getRemember()).toBeNull();
    expect(local.map.size + session.map.size).toBe(0);
    expect(loadNickname()).toBe('Ada');
    expect(loadLearnProgress().size).toBe(1);
  });

  it('Evet: o ana kadarki ilerleme kaydedilir', () => {
    fresh();
    saveNickname('Ada');
    expect(setRemember(true)).toBe(true);
    expect(local.getItem('chess_review_nickname')).toBe('Ada');
  });

  it('Hayır: eski kayıtlar silinir, yalnızca yanıt kalır, sayfada ilerleme sürer', () => {
    saveNickname('Ada');
    local.setItem('baska_uygulama', '1');
    setRemember(false);
    setItem('chess_review_last_tab', 'learn');
    expect([...local.map.entries()].sort()).toEqual([['baska_uygulama', '1'], ['chess_review_remember', 'no']]);
    expect(loadNickname()).toBe('Ada');
    expect(getItem('chess_review_last_tab')).toBe('learn');
  });

  it('depolama kapalıysa soru yinelenmez, site çökmez', () => {
    fresh();
    local.setItem = () => {
      throw new Error('SecurityError');
    };
    expect(setRemember(true)).toBe(false);
    expect(getRemember()).toBe('no');
    expect(saveNickname('Ada')).toBe(true);
    expect(loadNickname()).toBe('Ada');
  });

  it('yedek yüklemek hatırlamayı açar', () => {
    const backup = createBackup();
    setRemember(false);
    expect(restoreBackup(backup)).toBe(true);
    expect(getRemember()).toBe('yes');
  });
});
