import React from 'react';
import type { GameEndInfo, StickerType } from '../../lib/gameEnd';
import { GameEndSticker } from './GameEndSticker';
import { t } from '../../i18n';

interface GameEndBannerProps {
  info: GameEndInfo;
  result: string;
  className?: string;
}

/** Kaybedenin rozeti (nedene göre). Neden bilinmiyorsa null. */
function loserSticker(kind: GameEndInfo['kind']): StickerType | null {
  switch (kind) {
    case 'checkmate': return 'checkmate';
    case 'resignation': return 'resign';
    case 'timeout': return 'timeout';
    case 'abandoned': return 'abandoned';
    case 'violation': return 'violation';
    default: return null;
  }
}

/** Oyunun son hamlesinde gösterilen "oyun nasıl bitti" kartı. */
export const GameEndBanner: React.FC<GameEndBannerProps> = ({ info, result, className = '' }) => {
  const isDraw = info.winner === null;
  const loser = loserSticker(info.kind);

  const tone = isDraw
    ? 'border-slate-500/40 bg-slate-500/10'
    : info.certainty === 'unknown'
    ? 'border-amber-500/30 bg-amber-500/10'
    : 'border-amber-400/40 bg-amber-400/10';

  return (
    <div
      role="status"
      aria-label={t('Oyun sonucu: {title}', { title: info.title })}
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${tone} ${className}`}
    >
      <div className="flex items-center -space-x-2 shrink-0">
        {isDraw ? (
          <>
            <div className="w-9 h-9"><GameEndSticker type="draw" /></div>
            <div className="w-9 h-9"><GameEndSticker type="draw" /></div>
          </>
        ) : (
          <>
            <div className="w-9 h-9 z-10"><GameEndSticker type="crown" /></div>
            {loser && <div className="w-9 h-9"><GameEndSticker type={loser} /></div>}
          </>
        )}
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-extrabold text-white leading-tight">{info.title}</span>
          <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/30 text-gray-200">
            {result}
          </span>
        </div>
        <p className="text-[11px] text-gray-300 leading-snug mt-0.5">{info.subtitle}</p>
      </div>
    </div>
  );
};
