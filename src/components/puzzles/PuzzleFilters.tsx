import React from 'react';
import {
  DIFFICULTIES,
  PUZZLE_THEMES,
  themeLabel,
  type PuzzleDifficulty,
  type PuzzleThemeFilter,
} from '../../lib/puzzles';
import { t } from '../../i18n';

interface PuzzleFiltersProps {
  theme: PuzzleThemeFilter;
  difficulty: PuzzleDifficulty;
  onChange: (next: { theme?: PuzzleThemeFilter; difficulty?: PuzzleDifficulty }) => void;
}

export const PuzzleFilters: React.FC<PuzzleFiltersProps> = ({ theme, difficulty, onChange }) => (
  <div className="space-y-4">
    <div>
      <h3 className="mb-2 text-xs font-semibold text-gray-400">{t('Zorluk')}</h3>
      <div className="flex gap-1 p-1 rounded-xl bg-chess-surface border border-chess-border" role="group" aria-label={t('Zorluk')}>
        {DIFFICULTIES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={difficulty === id}
            onClick={() => onChange({ difficulty: id })}
            className={`flex-1 min-h-11 lg:min-h-10 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              difficulty === id ? 'bg-chess-accent text-chess-dark' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {t(label)}
          </button>
        ))}
      </div>
    </div>

    <div>
      <h3 className="mb-2 text-xs font-semibold text-gray-400">{t('Tema')}</h3>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Tema')}>
        {(['mix', ...PUZZLE_THEMES] as PuzzleThemeFilter[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={theme === id}
            onClick={() => onChange({ theme: id })}
            className={`min-h-11 lg:min-h-9 px-3 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
              theme === id
                ? 'bg-chess-accent/20 border-chess-accent text-white'
                : 'bg-chess-surface border-chess-border text-gray-300 hover:border-gray-500'
            }`}
          >
            {themeLabel(id)}
          </button>
        ))}
      </div>
    </div>
  </div>
);
