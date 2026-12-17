import React, { useState } from 'react';
import { ArrowRight, Puzzle } from 'lucide-react';
import { PuzzleFilters } from '../puzzles/PuzzleFilters';
import { PuzzleStats } from '../puzzles/PuzzleStats';
import { loadProgress, PUZZLE_COUNT, saveProgress } from '../../lib/puzzles';

interface PuzzlesCardProps {
  onStart: () => void;
}

/** "Bulmacalar" sekmesi: seviye özeti, zorluk ve tema seçimi. Seçim kaydedilir, bulmaca ekranı oradan okur. */
export const PuzzlesCard: React.FC<PuzzlesCardProps> = ({ onStart }) => {
  const [progress, setProgress] = useState(loadProgress);

  return (
    <div className="bg-chess-card border border-chess-border rounded-2xl p-5 sm:p-7 shadow-xl shadow-black/40 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-chess-border/60">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-chess-accent/15 border border-chess-accent/30 flex items-center justify-center text-chess-accent">
          <Puzzle className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-gray-100">Bulmacalar</h2>
          <p className="text-xs text-gray-400">
            Gerçek maçlardan {PUZZLE_COUNT.toLocaleString('tr-TR')} taktik. Çözdükçe seviyene göre zorlaşır.
          </p>
        </div>
      </div>

      <PuzzleStats progress={progress} />
      <PuzzleFilters
        theme={progress.theme}
        difficulty={progress.difficulty}
        onChange={(change) => {
          const next = { ...loadProgress(), ...change };
          saveProgress(next);
          setProgress(next);
        }}
      />

      <button
        type="button"
        onClick={onStart}
        className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark text-sm font-bold cursor-pointer transition-colors"
      >
        <span>Bulmaca Çöz</span>
        <ArrowRight className="w-4 h-4" />
      </button>

      <p className="text-center text-[11px] text-gray-500">
        Bulmacalar:{' '}
        <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer" className="underline hover:text-gray-300">
          Lichess açık veritabanı
        </a>{' '}
        (CC0)
      </p>
    </div>
  );
};
