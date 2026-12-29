import React, { useState } from 'react';
import { defaultPieces } from 'react-chessboard';
import { Check, Eraser, Hand, PaintBucket, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import {
  ALL_SQUARES,
  START_FEN,
  engineSupports,
  possibleCastling,
  setupFromFen,
  setupProblem,
  setupToFen,
  type BoardSetup,
  type PieceCode,
} from '../../lib/boardSetup';
import { msg, t } from '../../i18n';

export type EditorTool = PieceCode | 'move' | 'erase';

const PIECES: Array<{ type: string; label: string }> = [
  { type: 'K', label: msg('Şah') },
  { type: 'Q', label: msg('Vezir') },
  { type: 'R', label: msg('Kale') },
  { type: 'B', label: msg('Fil') },
  { type: 'N', label: msg('At') },
  { type: 'P', label: msg('Piyon') },
];

const CASTLING: Array<{ right: string; label: string }> = [
  { right: 'K', label: msg('Beyaz O-O') },
  { right: 'Q', label: msg('Beyaz O-O-O') },
  { right: 'k', label: msg('Siyah O-O') },
  { right: 'q', label: msg('Siyah O-O-O') },
];

interface BoardEditorPanelProps {
  setup: BoardSetup;
  onChange: (next: BoardSetup) => void;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  onStart: () => void;
  onCancel: () => void;
}

const smallButton =
  'min-h-9 px-2.5 rounded-lg bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

export const BoardEditorPanel: React.FC<BoardEditorPanelProps> = ({
  setup, onChange, tool, onToolChange, onStart, onCancel,
}) => {
  const [fenDraft, setFenDraft] = useState<string | null>(null);
  const [fenError, setFenError] = useState(false);
  const fen = setupToFen(setup);
  const problem = setupProblem(setup);
  const allowedCastling = possibleCastling(setup.board);
  const piece = tool === 'move' || tool === 'erase' ? null : tool;

  const edit = (patch: Partial<BoardSetup>) => onChange({ ...setup, enPassant: '-', ...patch });

  const fillEmpty = () => {
    if (!piece) return;
    const board = { ...setup.board };
    for (const sq of ALL_SQUARES) {
      if (!board[sq] && !(piece[1] === 'P' && /[18]$/.test(sq))) board[sq] = piece;
    }
    edit({ board });
  };

  const changeFen = (value: string) => {
    setFenDraft(value);
    const next = setupFromFen(value);
    setFenError(!next);
    if (next) onChange(next);
  };

  const toolClass = (active: boolean) =>
    `aspect-square rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
      active ? 'bg-emerald-500/30 border-emerald-400 ring-1 ring-emerald-400' : 'bg-[#a9b98f] border-chess-border hover:bg-[#bccaa4]'
    }`;

  return (
    <div className="p-5 rounded-2xl bg-chess-card border border-emerald-500/40 space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Pencil className="w-4 h-4 text-emerald-400" />
          <span>{t('Tahta Düzenleyici')}</span>
        </h2>
        <p className="text-xs text-gray-400 leading-relaxed">
          {t('Bir taş seçip karelere dokunun; aynı taşa tekrar dokunmak onu kaldırır. Taşları sürükleyebilir, tahtanın dışına atarak silebilirsiniz.')}
        </p>
      </div>

      <div className="space-y-1.5" role="radiogroup" aria-label={t('Yerleştirilecek taş')}>
        {(['w', 'b'] as const).map((color) => (
          <div key={color} className="grid grid-cols-6 gap-1.5">
            {PIECES.map(({ type, label }) => {
              const code = `${color}${type}` as PieceCode;
              const name = `${color === 'w' ? t('Beyaz') : t('Siyah')} ${t(label)}`;
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={tool === code}
                  aria-label={name}
                  title={name}
                  onClick={() => onToolChange(code)}
                  className={toolClass(tool === code)}
                >
                  <span className="w-[85%] max-w-12 aspect-square block">{defaultPieces[code]()}</span>
                </button>
              );
            })}
          </div>
        ))}
        <div className="grid grid-cols-2 gap-1.5">
          {([['move', t('Taşı'), Hand], ['erase', t('Sil'), Eraser]] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={tool === id}
              onClick={() => onToolChange(id)}
              className={`${smallButton} justify-center ${tool === id ? '!bg-emerald-500/25 !border-emerald-400' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={smallButton} disabled={!piece} onClick={fillEmpty}>
          <PaintBucket className="w-3.5 h-3.5" />
          <span>{t('Boş kareleri seçili taşla doldur')}</span>
        </button>
        <button type="button" className={smallButton} onClick={() => edit({ board: {}, castling: '' })}>
          <Trash2 className="w-3.5 h-3.5" />
          <span>{t('Tahtayı Boşalt')}</span>
        </button>
        <button type="button" className={smallButton} onClick={() => onChange(setupFromFen(START_FEN)!)}>
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('Başlangıç Dizilişi')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-chess-border/60">
        <div>
          <div className="text-[11px] text-gray-400 mb-1.5 font-medium">{t('Hamle sırası')}</div>
          <div className="flex gap-1">
            {(['w', 'b'] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={setup.turn === c}
                onClick={() => edit({ turn: c })}
                className={`flex-1 min-h-9 rounded-lg text-xs font-semibold border cursor-pointer ${
                  setup.turn === c
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
                    : 'bg-chess-surface border-chess-border text-gray-300'
                }`}
              >
                {c === 'w' ? t('Beyaz') : t('Siyah')}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-gray-400 mb-1.5 font-medium">{t('Rok hakları')}</div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
            {CASTLING.map(({ right, label }) => {
              const possible = allowedCastling.includes(right);
              return (
                <label key={right} className={`flex items-center gap-1.5 text-[11px] ${possible ? 'text-gray-200 cursor-pointer' : 'text-gray-600'}`}>
                  <input
                    type="checkbox"
                    className="accent-emerald-500"
                    disabled={!possible}
                    checked={possible && setup.castling.includes(right)}
                    onChange={(e) =>
                      edit({ castling: e.target.checked ? setup.castling + right : setup.castling.replace(right, '') })
                    }
                  />
                  <span>{t(label)}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <label className="block">
        <span className="block text-[11px] text-gray-400 mb-1 font-medium">FEN</span>
        <input
          type="text"
          spellCheck={false}
          value={fenDraft ?? fen}
          onFocus={() => setFenDraft(fen)}
          onBlur={() => {
            setFenDraft(null);
            setFenError(false);
          }}
          onChange={(e) => changeFen(e.target.value)}
          className={`w-full bg-chess-surface border rounded-xl px-3 py-2 text-[11px] font-mono text-white outline-none ${
            fenError ? 'border-red-500/60' : 'border-chess-border focus:border-emerald-400'
          }`}
        />
      </label>

      {problem ? (
        <p role="alert" className="text-xs text-amber-300 leading-snug">{t(problem)}</p>
      ) : (
        !engineSupports(fen) && (
          <p className="text-xs text-amber-300 leading-snug">
            {t('Bu konum oynanabilir ama motor önerisi olmaz: Stockfish taraf başına en fazla 16 taş ve 8 piyon destekler.')}
          </p>
        )
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onStart}
          disabled={!!problem}
          className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{t('Bu Konumdan Başla')}</span>
        </button>
        <button type="button" onClick={onCancel} className={`${smallButton} px-4`}>
          {t('Vazgeç')}
        </button>
      </div>
    </div>
  );
};
