import React from 'react';
import { History, X, Trash2, Sparkles } from 'lucide-react';
import { t, rich } from '../../i18n';

type AccentTheme = 'amber' | 'cyan';

interface UsernameSuggestionDropdownProps {
  suggestions: string[];
  query: string;
  isOpen: boolean;
  accent?: AccentTheme;
  onSelect: (username: string) => void;
  onRemove: (username: string) => void;
}

export const UsernameSuggestionDropdown: React.FC<UsernameSuggestionDropdownProps> = ({
  suggestions,
  query,
  isOpen,
  accent = 'amber',
  onSelect,
  onRemove,
}) => {
  if (!isOpen || suggestions.length === 0) return null;

  const hasQuery = query.trim().length > 0;
  const accentText = accent === 'cyan' ? 'text-cyan-400' : 'text-chess-accent';
  const hoverBg =
    accent === 'cyan'
      ? 'hover:bg-cyan-500/10 hover:text-cyan-300'
      : 'hover:bg-chess-accent/10 hover:text-chess-accent';

  return (
    <div
      className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl bg-chess-card border border-chess-border shadow-2xl shadow-black/60 overflow-hidden"
      role="listbox"
      aria-label={t('Geçmiş kullanıcı adı önerileri')}
    >
      <div className="px-3 py-1.5 border-b border-chess-border/60 bg-chess-surface/60 flex items-center gap-1.5 text-[11px] font-medium text-gray-400">
        <History className={`w-3 h-3 ${accentText}`} />
        <span>{hasQuery ? t('Bunu mu arayacaksın?') : t('Geçmiş Aramalar')}</span>
      </div>
      <ul className="max-h-48 overflow-y-auto divide-y divide-chess-border/30">
        {suggestions.map((item) => (
          <li
            key={item}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(item);
            }}
            className={`flex items-center justify-between px-3.5 py-2 text-xs text-gray-200 cursor-pointer transition-colors ${hoverBg}`}
            role="option"
            aria-selected={false}
          >
            <span className="flex items-center gap-2 font-medium truncate">
              <History className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="truncate">{item}</span>
            </span>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRemove(item);
              }}
              title={t('Geçmişten kaldır')}
              className="p-1 rounded-md text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

interface RecentSearchesRowProps {
  history: string[];
  activeUser: string;
  accent?: AccentTheme;
  onSelect: (username: string) => void;
  onRemove: (username: string) => void;
  onClearAll: () => void;
}

export const RecentSearchesRow: React.FC<RecentSearchesRowProps> = ({
  history,
  activeUser,
  accent = 'amber',
  onSelect,
  onRemove,
  onClearAll,
}) => {
  if (history.length === 0) return null;

  const iconColor = accent === 'cyan' ? 'text-cyan-400' : 'text-chess-accent';
  const activeChip =
    accent === 'cyan'
      ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
      : 'bg-chess-accent/15 border-chess-accent/50 text-chess-accent';

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
      <span className="text-gray-400 flex items-center gap-1 mr-0.5 text-[11px]">
        <History className={`w-3 h-3 ${iconColor}`} />
        <span>{t('Son Aramalar:')}</span>
      </span>
      {history.map((item) => {
        const isActive = activeUser.toLowerCase() === item.toLowerCase();
        return (
          <div
            key={item}
            className={`inline-flex items-center rounded-lg border text-xs transition-colors ${
              isActive
                ? activeChip
                : 'bg-chess-surface hover:bg-chess-cardHover border-chess-border/80 text-gray-300 hover:text-white'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="pl-2.5 pr-1.5 py-1 cursor-pointer font-medium"
            >
              {item}
            </button>
            <button
              type="button"
              onClick={() => onRemove(item)}
              title={t('{item} kullanıcısını geçmişten sil', { item })}
              className="pr-1.5 pl-0.5 py-1 text-gray-500 hover:text-red-400 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
      {history.length > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          title={t('Tüm arama geçmişini temizle')}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span>{t('Temizle')}</span>
        </button>
      )}
    </div>
  );
};

interface AutoRestoredBannerProps {
  username: string;
  accent?: AccentTheme;
  onDismiss: () => void;
}

export const AutoRestoredBanner: React.FC<AutoRestoredBannerProps> = ({
  username,
  accent = 'amber',
  onDismiss,
}) => {
  const styles =
    accent === 'cyan'
      ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
      : 'bg-chess-accent/10 border-chess-accent/30 text-amber-100';
  const iconColor = accent === 'cyan' ? 'text-cyan-400' : 'text-chess-accent';

  return (
    <div
      className={`mt-4 px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${styles}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
        <span className="truncate">
          {rich('Tekrar hoş geldin! Son aradığın {user} otomatik yüklendi.', { user: <strong className="text-white">@{username}</strong> })}
        </span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        title={t('Kapat')}
        className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
