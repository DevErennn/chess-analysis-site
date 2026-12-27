import React from 'react';

const PROMOTIONS = [
  { piece: 'q', label: 'Vezir', w: '♕', b: '♛' },
  { piece: 'r', label: 'Kale', w: '♖', b: '♜' },
  { piece: 'b', label: 'Fil', w: '♗', b: '♝' },
  { piece: 'n', label: 'At', w: '♘', b: '♞' },
];

interface PromotionPickerProps {
  color: 'w' | 'b';
  onPick: (piece: string) => void;
  onCancel: () => void;
}

/** Tahtanın üstünü kaplayan terfi seçimi; konumlandırılmış (relative) bir kapsayıcı ister. */
export const PromotionPicker: React.FC<PromotionPickerProps> = ({ color, onPick, onCancel }) => (
  <div
    role="dialog"
    aria-label="Terfi taşını seç"
    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/70"
  >
    <div className="flex w-full justify-center gap-2 px-2">
      {PROMOTIONS.map((p) => (
        <button
          key={p.piece}
          type="button"
          aria-label={p.label}
          title={p.label}
          onClick={() => onPick(p.piece)}
          className="flex-1 max-w-16 aspect-square rounded-xl bg-chess-boardLight text-black text-5xl leading-none cursor-pointer hover:bg-white"
        >
          {p[color]}
        </button>
      ))}
    </div>
    <button
      type="button"
      onClick={onCancel}
      className="min-h-11 px-3 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer transition-colors"
    >
      Vazgeç
    </button>
  </div>
);
