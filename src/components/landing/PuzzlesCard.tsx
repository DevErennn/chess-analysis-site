import React from 'react';
import { Puzzle } from 'lucide-react';

/** "Bulmacalar" sekmesi: bölüm henüz geliştirilmedi, yalnızca yerini tutar. */
export const PuzzlesCard: React.FC = () => (
  <div className="bg-chess-card border border-chess-border rounded-2xl p-6 sm:p-10 shadow-xl shadow-black/40 text-center">
    <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
      <Puzzle className="w-6 h-6" />
    </div>
    <h2 className="text-lg font-semibold text-gray-100">Bulmacalar yakında</h2>
    <p className="mt-2 text-sm text-gray-400 max-w-md mx-auto leading-relaxed">
      Bu bölüm hazırlanıyor. O zamana kadar bir maçını analiz edip “Hatalarımdan Öğren” ile kendi
      hatalarından çalışabilirsin.
    </p>
  </div>
);
