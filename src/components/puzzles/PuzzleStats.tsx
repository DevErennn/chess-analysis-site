import React from 'react';
import type { PuzzleProgress } from '../../lib/puzzles';

export const PuzzleStats: React.FC<{ progress: PuzzleProgress }> = ({ progress }) => {
  const { rating, played, solved, streak, bestStreak } = progress;
  const items = [
    { label: 'Puan', value: String(rating) },
    { label: 'Seri', value: String(streak), hint: `En iyi ${bestStreak}` },
    { label: 'Çözülen', value: `${solved}/${played}`, hint: played > 0 ? `%${Math.round((solved / played) * 100)}` : undefined },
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
