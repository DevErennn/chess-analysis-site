import React, { useRef, useState } from 'react';
import { Check, Copy, Download, FileText, FolderOpen, Pencil, Play } from 'lucide-react';
import { loadGameText, type LoadedGame } from '../../lib/boardSetup';
import { t } from '../../i18n';

interface StudyGamePanelProps {
  fen: string;
  getPgn: () => string;
  onLoad: (game: LoadedGame) => void;
  onEdit: () => void;
}

const button =
  'min-h-9 px-3 rounded-lg bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

/** Çalışma modunda tahtayı kurma, maç yükleme ve dışa aktarma. */
export const StudyGamePanel: React.FC<StudyGamePanelProps> = ({ fen, getPgn, onLoad, onEdit }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'pgn' | 'fen' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = (raw: string) => {
    const game = loadGameText(raw);
    if ('error' in game) {
      setError(game.error);
      return;
    }
    setError(null);
    setText('');
    onLoad(game);
  };

  const copy = async (kind: 'pgn' | 'fen') => {
    try {
      await navigator.clipboard.writeText(kind === 'pgn' ? getPgn() : fen);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      // Pano izni yoksa metin kutuda gösterilir; elle kopyalanabilir.
      setText(kind === 'pgn' ? getPgn() : fen);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([getPgn()], { type: 'application/x-chess-pgn;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chess-review.pgn';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 rounded-2xl bg-chess-card border border-chess-border space-y-3">
      <button
        type="button"
        onClick={onEdit}
        className="w-full py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
      >
        <Pencil className="w-3.5 h-3.5" />
        <span>{t('Tahtayı Düzenle')}</span>
      </button>

      <div className="space-y-2">
        <label className="block">
          <span className="text-xs font-bold text-gray-300 flex items-center gap-1.5 mb-1.5">
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            {t('Maç yükle ve devam et (PGN / FEN)')}
          </span>
          <textarea
            rows={3}
            spellCheck={false}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            placeholder="1. e4 e5 2. Nf3 Nc6 ..."
            className="w-full bg-chess-surface border border-chess-border focus:border-emerald-400 rounded-xl px-3 py-2 text-xs font-mono text-gray-200 outline-none resize-y"
          />
        </label>
        {error && <p role="alert" className="text-xs text-red-300 leading-snug">{t(error)}</p>}
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" className={button} disabled={!text.trim()} onClick={() => load(text)}>
            <Play className="w-3.5 h-3.5" />
            <span>{t('Yükle')}</span>
          </button>
          <button type="button" className={button} onClick={() => fileRef.current?.click()}>
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{t('Dosyadan Aç')}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pgn,.txt,.fen"
            className="hidden"
            onChange={async (e) => {
              const input = e.target;
              const file = input.files?.[0];
              if (file) load(await file.text());
              input.value = '';
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-chess-border/60">
        <button type="button" className={button} onClick={download}>
          <Download className="w-3.5 h-3.5" />
          <span>{t('PGN İndir')}</span>
        </button>
        {(['pgn', 'fen'] as const).map((kind) => (
          <button key={kind} type="button" className={button} onClick={() => void copy(kind)}>
            {copied === kind ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied === kind ? t('Kopyalandı') : kind === 'pgn' ? t('PGN Kopyala') : t('FEN Kopyala')}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
