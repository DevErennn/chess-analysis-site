import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getLastActiveTab,
  setLastActiveTab,
  getLastSearchedUser,
  setLastSearchedUser,
  getSearchHistory,
  addSearchHistory,
  removeSearchHistory,
  clearSearchHistory,
  getMatchingSuggestions,
} from '../searchHistory';
import { clearAll } from '../deviceStorage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('searchHistory', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const localStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage },
      configurable: true,
      writable: true,
    });
    clearAll();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restoring undefined window in node test environment
      delete globalThis.window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('defaults last active tab to pgn and persists changes', () => {
    expect(getLastActiveTab()).toBe('pgn');
    setLastActiveTab('chesscom');
    expect(getLastActiveTab()).toBe('chesscom');
    setLastActiveTab('lichess');
    expect(getLastActiveTab()).toBe('lichess');
  });

  it('records search history, deduplicates case-insensitively, and sets last user', () => {
    addSearchHistory('chesscom', 'Hikaru');
    addSearchHistory('chesscom', 'MagnusCarlsen');
    addSearchHistory('chesscom', 'hikaru');

    expect(getSearchHistory('chesscom')).toEqual(['hikaru', 'MagnusCarlsen']);
    expect(getLastSearchedUser('chesscom')).toBe('hikaru');
    expect(getSearchHistory('lichess')).toEqual([]);
  });

  it('caps search history at 8 items', () => {
    for (let i = 1; i <= 10; i++) {
      addSearchHistory('lichess', `Player${i}`);
    }
    const history = getSearchHistory('lichess');
    expect(history).toHaveLength(8);
    expect(history[0]).toBe('Player10');
    expect(history[7]).toBe('Player3');
  });

  it('removes a single item and clears last user if it matches', () => {
    addSearchHistory('chesscom', 'GothamChess');
    addSearchHistory('chesscom', 'Hikaru');
    expect(getLastSearchedUser('chesscom')).toBe('Hikaru');

    removeSearchHistory('chesscom', 'hikaru');
    expect(getSearchHistory('chesscom')).toEqual(['GothamChess']);
    expect(getLastSearchedUser('chesscom')).toBeNull();
  });

  it('clears all history for a platform without affecting the other', () => {
    addSearchHistory('chesscom', 'Hikaru');
    addSearchHistory('lichess', 'DrNykterstein');

    clearSearchHistory('chesscom');
    expect(getSearchHistory('chesscom')).toEqual([]);
    expect(getLastSearchedUser('chesscom')).toBeNull();
    expect(getSearchHistory('lichess')).toEqual(['DrNykterstein']);
  });

  it('prioritizes prefix matches over substring matches for suggestions', () => {
    addSearchHistory('chesscom', 'MyHikaruFan');
    addSearchHistory('chesscom', 'MagnusCarlsen');
    addSearchHistory('chesscom', 'Hikaru');

    expect(getMatchingSuggestions('chesscom', 'hik')).toEqual(['Hikaru', 'MyHikaruFan']);
    expect(getMatchingSuggestions('chesscom', '')).toEqual([
      'Hikaru',
      'MagnusCarlsen',
      'MyHikaruFan',
    ]);
  });

  it('ignores empty or whitespace-only usernames', () => {
    setLastSearchedUser('chesscom', '   ');
    expect(getLastSearchedUser('chesscom')).toBeNull();

    addSearchHistory('chesscom', '   ');
    expect(getSearchHistory('chesscom')).toEqual([]);
  });
});
