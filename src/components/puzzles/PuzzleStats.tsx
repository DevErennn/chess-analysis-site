import React from 'react';
import type { PuzzleProgress } from '../../lib/puzzles';
import { t } from '../../i18n';

export const PuzzleStats: React.FC<{ progress: PuzzleProgress }> = ({ progress }) => {
  const { rating, played, solved, streak, bestStreak } = progress;
  const items = [
    { label: t('Puan'), value: String(rating) },
    { label: t('Seri'), value: String(streak), hint: t('En iyi {n}', { n: bestStreak }) },
    { label: t('Çözülen'), value: `${solved}/${played}`, hint: played > 0 ? `%${Math.round((solved / played) * 100)}` : undefined },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2">
      {items.map(({ label, value, hint }) => (
        <div key={label} className="px-3 py-2.5 rounded-xl bg-chess-surface border border-chess-border">
          <dt className="text-[11px] text-gray-400">{label}</dt>
          <dd className="text-lg font-bold text-white tabular-nums leading-tight">{value}</dd>
          {hint && <dd className="text-[11px] text-gray-500">{hint}</dd>}
        </div>
      ))}
    </dl>
  );
};
