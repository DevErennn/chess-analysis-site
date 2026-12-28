import React, { useState } from 'react';
import { UserRound } from 'lucide-react';
import { LEARN_MODULES } from '../../data/curriculum';
import { loadLearnProgress, percentDone } from '../../lib/learn';
import { loadProgress } from '../../lib/puzzles';
import { loadNickname } from '../../lib/localProfile';
import { pct, t } from '../../i18n';

interface WelcomeBackProps {
  onOpenProfile: () => void;
}

/** Bu tarayıcıda adı ya da ilerlemesi olan ziyaretçiyi karşılar; yeni ziyaretçide görünmez. */
export const WelcomeBack: React.FC<WelcomeBackProps> = ({ onOpenProfile }) => {
  const [{ name, learned, puzzles }] = useState(() => ({
    name: loadNickname(),
    learned: loadLearnProgress(),
    puzzles: loadProgress(),
  }));
  if (!name && learned.size === 0 && puzzles.played === 0) return null;

  return (
    <button
      type="button"
      onClick={onOpenProfile}
      className="w-full max-w-3xl mx-auto mb-6 p-3.5 flex items-center gap-3 rounded-2xl bg-chess-card hover:bg-chess-cardHover border border-chess-accent/30 text-left cursor-pointer transition-colors"
    >
      <UserRound className="w-9 h-9 p-2 shrink-0 rounded-xl bg-chess-accent/15 text-chess-accent" />
      <span className="min-w-0 flex-1">
        <strong className="block text-sm text-white break-words">
          {name ? t('Tekrar hoş geldin, {name}!', { name }) : t('Tekrar hoş geldin!')}
        </strong>
        <span className="block text-xs text-gray-400">
          {t('Dersler: {percent} · Bulmaca puanı: {rating}', {
            percent: pct(percentDone(LEARN_MODULES, learned)),
            rating: puzzles.rating,
          })}
        </span>
      </span>
      <span className="shrink-0 text-xs font-semibold text-chess-accent">{t('Profilim')}</span>
    </button>
  );
};
