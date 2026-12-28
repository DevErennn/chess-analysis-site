import { getItem, removeItem, setItem } from './deviceStorage';

export type ImporterPlatform = 'chesscom' | 'lichess';
export type LandingTab = 'pgn' | 'chesscom' | 'lichess' | 'openings' | 'puzzles' | 'play' | 'learn';

const MAX_HISTORY_ITEMS = 8;

const STORAGE_KEYS = {
  LAST_TAB: 'chess_review_last_tab',
  lastUser: (platform: ImporterPlatform) => `chess_review_last_user_${platform}`,
  history: (platform: ImporterPlatform) => `chess_review_search_history_${platform}`,
};

export function getLastActiveTab(): LandingTab {
  const saved = getItem(STORAGE_KEYS.LAST_TAB);
  if (
    saved === 'pgn' ||
    saved === 'chesscom' ||
    saved === 'lichess' ||
    saved === 'openings' ||
    saved === 'puzzles' ||
    saved === 'play' ||
    saved === 'learn'
  ) {
    return saved;
  }
  return 'pgn';
}

export function setLastActiveTab(tab: LandingTab): void {
  setItem(STORAGE_KEYS.LAST_TAB, tab);
}

export function getLastSearchedUser(platform: ImporterPlatform): string | null {
  const saved = getItem(STORAGE_KEYS.lastUser(platform));
  const trimmed = saved?.trim();
  return trimmed ? trimmed : null;
}

export function setLastSearchedUser(platform: ImporterPlatform, username: string): void {
  const trimmed = username.trim();
  if (!trimmed) return;
  setItem(STORAGE_KEYS.lastUser(platform), trimmed);
}

export function clearLastSearchedUser(platform: ImporterPlatform): void {
  removeItem(STORAGE_KEYS.lastUser(platform));
}

export function getSearchHistory(platform: ImporterPlatform): string[] {
  const raw = getItem(STORAGE_KEYS.history(platform));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function addSearchHistory(platform: ImporterPlatform, username: string): string[] {
  const trimmed = username.trim();
  if (!trimmed) return getSearchHistory(platform);

  const normalized = trimmed.toLowerCase();
  const existing = getSearchHistory(platform).filter(
    (item) => item.toLowerCase() !== normalized
  );
  const updated = [trimmed, ...existing].slice(0, MAX_HISTORY_ITEMS);

  setItem(STORAGE_KEYS.history(platform), JSON.stringify(updated));
  setLastSearchedUser(platform, trimmed);
  return updated;
}

export function removeSearchHistory(platform: ImporterPlatform, username: string): string[] {
  const normalized = username.trim().toLowerCase();
  const updated = getSearchHistory(platform).filter(
    (item) => item.toLowerCase() !== normalized
  );
  setItem(STORAGE_KEYS.history(platform), JSON.stringify(updated));

  const lastUser = getLastSearchedUser(platform);
  if (lastUser && lastUser.toLowerCase() === normalized) {
    clearLastSearchedUser(platform);
  }
  return updated;
}

export function clearSearchHistory(platform: ImporterPlatform): void {
  removeItem(STORAGE_KEYS.history(platform));
  clearLastSearchedUser(platform);
}

export function getMatchingSuggestions(
  platform: ImporterPlatform,
  query: string
): string[] {
  const history = getSearchHistory(platform);
  const normalized = query.trim().toLowerCase();
  if (!normalized) return history;

  const prefixMatches: string[] = [];
  const substringMatches: string[] = [];

  for (const item of history) {
    const lower = item.toLowerCase();
    if (lower.startsWith(normalized)) {
      prefixMatches.push(item);
    } else if (lower.includes(normalized)) {
      substringMatches.push(item);
    }
  }

  return [...prefixMatches, ...substringMatches];
}
