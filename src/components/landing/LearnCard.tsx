import React, { useState } from 'react';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { LEARN_LEVELS, LEARN_MODULES } from '../../data/curriculum';
import { loadLearnProgress, nextLesson, percentDone } from '../../lib/learn';
import { ProgressBar } from '../learn/ProgressBar';
import { t } from '../../i18n';

interface LearnCardProps {
  onStart: () => void;
}

/** "Öğren" sekmesi: genel ilerleme ve sıradaki ders. */
export const LearnCard: React.FC<LearnCardProps> = ({ onStart }) => {
  const [progress] = useState(loadLearnProgress);
  const upcoming = nextLesson(LEARN_MODULES, progress);

  return (
    <div className="bg-chess-card border border-chess-border rounded-2xl p-5 sm:p-7 shadow-xl shadow-black/40 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-chess-border/60">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-chess-accent/15 border border-chess-accent/30 flex items-center justify-center text-chess-accent">
          <GraduationCap className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-gray-100">{t('Satranç Öğren')}</h2>
          <p className="text-xs text-gray-400">
            {t('Sıfırdan turnuva seviyesine {n} basamak. Kısa anlatım, hemen tahtada dene.', { n: LEARN_LEVELS.length })}
          </p>
        </div>
      </div>

      <ProgressBar label={t('İlerlemen')} percent={percentDone(LEARN_MODULES, progress)} />
      {upcoming && (
        <p className="text-sm text-gray-300">
          {t('Sıradaki ders:')} <strong className="text-white">{t(upcoming.title)}</strong>
        </p>
      )}

      <button
        type="button"
        onClick={onStart}
        className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark text-sm font-bold cursor-pointer transition-colors"
      >
        <span>{t('Derslere Git')}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
