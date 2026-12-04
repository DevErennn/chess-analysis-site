import { useState, useEffect, useRef, useCallback } from 'react';
import {
  type ImporterPlatform,
  getLastSearchedUser,
  getSearchHistory,
  addSearchHistory,
  removeSearchHistory,
  clearSearchHistory,
  getMatchingSuggestions,
} from './searchHistory';

export function useUsernameMemory(platform: ImporterPlatform) {
  const [initialLastUser] = useState<string | null>(() => getLastSearchedUser(platform));
  const [history, setHistory] = useState<string[]>(() => getSearchHistory(platform));
  const [isAutoRestored, setIsAutoRestored] = useState<boolean>(() => Boolean(initialLastUser));

  const recordSuccess = useCallback(
    (username: string) => {
      const updated = addSearchHistory(platform, username);
      setHistory(updated);
    },
    [platform]
  );

  const removeHistoryItem = useCallback(
    (username: string) => {
      const updated = removeSearchHistory(platform, username);
      setHistory(updated);
    },
    [platform]
  );

  const clearAllHistory = useCallback(() => {
    clearSearchHistory(platform);
    setHistory([]);
    setIsAutoRestored(false);
  }, [platform]);

  const dismissAutoRestored = useCallback(() => {
    setIsAutoRestored(false);
  }, []);

  const getSuggestions = useCallback(
    (query: string) => getMatchingSuggestions(platform, query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [platform, history]
  );

  return {
    initialLastUser,
    history,
    isAutoRestored,
    dismissAutoRestored,
    recordSuccess,
    removeHistoryItem,
    clearAllHistory,
    getSuggestions,
  };
}

export function useMountRestore(
  initialLastUser: string | null,
  onRestore: (username: string) => void
) {
  const hasRestoredRef = useRef(false);
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;

  useEffect(() => {
    if (hasRestoredRef.current || !initialLastUser) return;
    hasRestoredRef.current = true;
    onRestoreRef.current(initialLastUser);
  }, [initialLastUser]);
}
