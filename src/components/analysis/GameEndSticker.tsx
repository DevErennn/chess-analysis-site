import React from 'react';
import type { StickerType } from '../../lib/gameEnd';
import { t } from '../../i18n';

interface GameEndStickerProps {
  type: StickerType;
  /** Piksel ya da CSS boyutu. Verilmezse kapsayıcıyı doldurur. */
  size?: number | string;
  className?: string;
  title?: string;
}

const WHITE = '#ffffff';

/**
 * Chess.com tarzı oyun sonu rozetleri. Tamamı SVG'dir (görsel dosyası ve yazı tipi gerektirmez),
 * her boyutta keskin görünür.
 */
export const GameEndSticker: React.FC<GameEndStickerProps> = ({ type, size = '100%', className = '', title }) => {
  const label =
    title ??
    ({
      draw: t('Beraberlik'),
      crown: t('Kazanan'),
      checkmate: t('Şah mat'),
      resign: t('Terk etti'),
      timeout: t('Süresi bitti'),
      abandoned: t('Oyundan ayrıldı'),
      violation: t('Kural ihlali'),
    } as const)[type];

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={className}
      style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.55))' }}
    >
      <title>{label}</title>
      {type === 'draw' && <DrawFace />}
      {type === 'crown' && <CrownFace />}
      {type === 'checkmate' && <CheckmateFace />}
      {type === 'resign' && <ResignFace />}
      {type === 'timeout' && <TimeoutFace />}
      {type === 'abandoned' && <AbandonedFace />}
      {type === 'violation' && <ViolationFace />}
    </svg>
  );
};

/** Yuvarlak zemin + beyaz kenar */
const Disc: React.FC<{ fill: string }> = ({ fill }) => (
  <>
    <circle cx="32" cy="32" r="30" fill={fill} />
    <circle cx="32" cy="32" r="29" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" />
  </>
);

/** ½ rozeti: koyu gri daire, beyaz eğik "1/2", hafif gölge (paylaşılan görselin temiz hâli) */
const DrawFace: React.FC = () => {
  const glyphs = (
    <>
      {/* "1" */}
      <path d="M13 24 L21 18 L25 18 L25 40 L19.5 40 L19.5 24.5 L15.5 27.5 Z" />
      {/* "/" */}
      <path d="M33.5 14 L39 14 L28.5 50 L23 50 Z" />
      {/* "2" */}
      <path d="M38 36 C38 31.5 41.5 28.5 46 28.5 C50.5 28.5 53.5 31.2 53.5 35 C53.5 38 52 40 48.5 43 L44.5 46.5 L53.8 46.5 L53.8 51 L37.5 51 L37.5 47 L45 40.5 C47.5 38.4 48.2 37.3 48.2 36 C48.2 34.6 47.3 33.7 45.8 33.7 C44.2 33.7 43.3 34.8 43.3 36.5 L43.3 36.8 L38 36.8 Z" />
    </>
  );
  return (
    <>
      <Disc fill="#4a4a4a" />
      <g fill="#000" opacity="0.55" transform="translate(1.6 1.8)">{glyphs}</g>
      <g fill={WHITE}>{glyphs}</g>
    </>
  );
};

/** Kazanan: altın daire + taç */
const CrownFace: React.FC = () => (
  <>
    <Disc fill="#e6a817" />
    <path
      d="M15 43 L12.5 23 L24 31.5 L32 17 L40 31.5 L51.5 23 L49 43 Z"
      fill={WHITE}
    />
    <rect x="15" y="45.5" width="34" height="5.5" rx="2" fill={WHITE} />
    <circle cx="12.5" cy="22" r="3" fill={WHITE} />
    <circle cx="32" cy="15.5" r="3.2" fill={WHITE} />
    <circle cx="51.5" cy="22" r="3" fill={WHITE} />
  </>
);

/** Şah mat: kırmızı daire + "#" */
const CheckmateFace: React.FC = () => (
  <>
    <Disc fill="#c8372d" />
    <g stroke={WHITE} strokeWidth="5" strokeLinecap="round">
      <line x1="25" y1="15" x2="21" y2="49" />
      <line x1="41" y1="15" x2="37" y2="49" />
      <line x1="14" y1="26.5" x2="50" y2="26.5" />
      <line x1="13" y1="38" x2="49" y2="38" />
    </g>
  </>
);

/** Terk: gri daire + beyaz bayrak */
const ResignFace: React.FC = () => (
  <>
    <Disc fill="#6f7782" />
    <line x1="22" y1="13" x2="22" y2="51" stroke={WHITE} strokeWidth="4.5" strokeLinecap="round" />
    <path d="M24.5 15 L48 15 L41 24.5 L48 34 L24.5 34 Z" fill={WHITE} />
  </>
);

/** Süre bitti: turuncu daire + saat */
const TimeoutFace: React.FC = () => (
  <>
    <Disc fill="#e0842b" />
    <circle cx="32" cy="33" r="16" fill="none" stroke={WHITE} strokeWidth="4.5" />
    <rect x="28" y="10.5" width="8" height="4" rx="1.5" fill={WHITE} />
    <g stroke={WHITE} strokeWidth="4.5" strokeLinecap="round">
      <line x1="32" y1="33" x2="32" y2="22.5" />
      <line x1="32" y1="33" x2="39" y2="37" />
    </g>
  </>
);

/** Oyundan ayrıldı: gri daire + çarpı */
const AbandonedFace: React.FC = () => (
  <>
    <Disc fill="#6f7782" />
    <g stroke={WHITE} strokeWidth="6" strokeLinecap="round">
      <line x1="20" y1="20" x2="44" y2="44" />
      <line x1="44" y1="20" x2="20" y2="44" />
    </g>
  </>
);

/** Kural ihlali: mor daire + ünlem */
const ViolationFace: React.FC = () => (
  <>
    <Disc fill="#8e44ad" />
    <line x1="32" y1="14" x2="32" y2="37" stroke={WHITE} strokeWidth="7" strokeLinecap="round" />
    <circle cx="32" cy="48.5" r="4.2" fill={WHITE} />
  </>
);

// ---------------------------------------------------------------------------
// Tahta üzerinde konumlandırma
// ---------------------------------------------------------------------------

/**
 * Rozeti, karenin sağ üst köşesine (taşın üzerine taşacak şekilde) yerleştiren yüzde tabanlı stil.
 * Yüzde kullanıldığı için tahta boyutu ölçülmeden de doğru çalışır.
 */
export function badgePlacement(
  square: string,
  orientation: 'white' | 'black'
): { left: string; top: string; width: string } {
  const file = square.charCodeAt(0) - 97; // a=0..h=7
  const rank = parseInt(square[1], 10) - 1; // 1=0..8=7
  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;

  const SQUARE = 12.5; // % (tahtanın 1/8'i)
  const SIZE = 0.62; // karenin %62'si
  const left = (col + 1 - SIZE) * SQUARE; // karenin sağ kenarına yasla
  const top = Math.max(0, row - 0.12) * SQUARE; // hafif yukarı taşır, tahtadan çıkmaz
  return { left: `${left}%`, top: `${top}%`, width: `${SIZE * SQUARE}%` };
}
