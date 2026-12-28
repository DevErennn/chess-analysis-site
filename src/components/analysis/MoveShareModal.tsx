import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Download,
  Copy,
  Check,
  Share2,
  ImageIcon,
  Smartphone,
  Square,
  MessageCircle,
  Sparkles,
  Layers
} from 'lucide-react';
import { useEscapeToClose } from '../../lib/useEscapeToClose';
import { ENGINE_NAME } from '../../lib/engineInfo';
import type { GameMetadata, MoveAnalysis } from '../../types/chess';
import { CLASSIFICATION_CONFIG } from './constants';
import { getPieceImage, preloadAllPieces } from '../../lib/chessPieceSvgs';
import { SITE_HOST, SITE_NAME, SITE_URL } from '../../lib/siteInfo';
import { t, rich } from '../../i18n';

interface MoveShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  fen: string;
  activeMove: MoveAnalysis | null;
  metadata?: GameMetadata | null;
  orientation?: 'white' | 'black';
}

// Kartta kullanılan /public görselleri (site logosu, hamle logoları) için önbellek
const staticImages = new Map<string, HTMLImageElement>();
function getStaticImage(src: string): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = staticImages.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    staticImages.set(src, img);
  }
  return img;
}
function loadStaticImage(src: string): Promise<void> {
  const img = getStaticImage(src);
  if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
  });
}

// Fallback Unicode glyphs if vector piece is still loading
const PIECE_SYMBOLS: Record<string, string> = {
  P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔',
  p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚',
};

export const MoveShareModal: React.FC<MoveShareModalProps> = ({
  isOpen,
  onClose,
  fen,
  activeMove,
  metadata,
  orientation = 'white',
}) => {
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '9:16'>('1:1');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Taşlar, logolar ve yazı tipi hazır olunca kart yeniden çizilir
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    Promise.all([
      preloadAllPieces(),
      loadStaticImage('/mini-logo.png'),
      ...Object.values(CLASSIFICATION_CONFIG).map((c) => loadStaticImage(c.image)),
      document.fonts?.ready ?? Promise.resolve(),
    ]).then(() => {
      if (!cancelled) setAssetsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Safe names and details
  const whiteName = t(metadata?.white?.name || 'Beyaz Oyuncu');
  const blackName = t(metadata?.black?.name || 'Siyah Oyuncu');
  const whiteRating = metadata?.white?.rating ? `(${metadata.white.rating})` : '';
  const blackRating = metadata?.black?.rating ? `(${metadata.black.rating})` : '';
  const matchResult = metadata?.result || '*';

  // Move details
  const moveSan = activeMove?.san || t('Hamle');
  const moveNumber = activeMove?.moveNumber ? `${activeMove.moveNumber}.${activeMove.color === 'b' ? '..' : ''} ` : '';
  const moveFullText = activeMove ? `${moveNumber}${moveSan}` : t('Mevcut Pozisyon');
  const classification = activeMove?.classification || 'best';
  const classConfig = CLASSIFICATION_CONFIG[classification] || CLASSIFICATION_CONFIG.best;

  // Format evaluation score
  const evalScoreText = useMemo(() => {
    if (!activeMove) return '0.0';
    if (activeMove.mateAfter !== undefined && activeMove.mateAfter !== null) {
      return activeMove.mateAfter > 0 ? `+M${activeMove.mateAfter}` : `-M${Math.abs(activeMove.mateAfter)}`;
    }
    const cp = activeMove.evalAfter ?? 0;
    const scoreVal = (cp / 100).toFixed(1);
    return `${cp >= 0 ? '+' : ''}${scoreVal}`;
  }, [activeMove]);

  const moveLabel = t(classConfig.label);

  // Social share text
  const shareText = useMemo(() => {
    const moveLine = activeMove ? `${t('Hamle')}: ${moveFullText} (${moveLabel})` : t('Pozisyon');
    return [
      t('Hey, satrançta yaptığım şu hamleye bak!'),
      '',
      moveLine,
      `${t('Değerlendirme:')} ${evalScoreText}`,
      `${whiteName} - ${blackName}`,
      '',
      t('Sen de maçlarını {NAME} ile ücretsiz analiz et: {URL}', { NAME: SITE_NAME, URL: SITE_URL }),
    ].join('\n');
  }, [activeMove, moveFullText, moveLabel, evalScoreText, whiteName, blackName]);

  // Draw card on canvas
  const drawCard = useCallback((ratio: '1:1' | '9:16'): HTMLCanvasElement => {
    const square = ratio === '1:1';
    const width = square ? 1200 : 1080;
    const height = square ? 1200 : 1920;
    const pad = square ? 72 : 64;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const FONT = '"Inter Variable", system-ui, sans-serif';
    const ACCENT = '#81b64c';
    const MUTED = '#8b8987';
    const TEXT = '#f2f1ef';
    const ready = (img: HTMLImageElement | null | undefined): img is HTMLImageElement =>
      !!img && img.complete && img.naturalWidth > 0;
    /** Yazıyı verilen genişliğe sığana kadar küçültür, gerekirse sonunu "…" ile keser. */
    const fitText = (text: string, maxWidth: number, size: number, weight: number, minSize = 18) => {
      let s = size;
      ctx.font = `${weight} ${s}px ${FONT}`;
      while (s > minSize && ctx.measureText(text).width > maxWidth) {
        s -= 1;
        ctx.font = `${weight} ${s}px ${FONT}`;
      }
      let t = text;
      while (t.length > 1 && ctx.measureText(t).width > maxWidth) t = t.slice(0, -2) + '…';
      return t;
    };

    // 1. Sade arka plan
    ctx.fillStyle = '#161512';
    ctx.fillRect(0, 0, width, height);

    // 2. Üst bant: site logosu + adı, sağda başlık
    const headerY = square ? 64 : 120;
    const logoSize = 52;
    const logo = getStaticImage('/mini-logo.png');
    if (ready(logo)) ctx.drawImage(logo, pad, headerY, logoSize, logoSize);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = TEXT;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(SITE_NAME, pad + logoSize + 16, headerY + logoSize / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(t('Hey, yaptığım hamleye bak!'), width - pad, headerY + logoSize / 2);

    // 3. Oyuncular (renk noktaları emoji yerine çizilir)
    const playersY = headerY + logoSize + (square ? 58 : 110);
    const sideW = (width - pad * 2 - 80) / 2;
    const dot = (x: number, y: number, white: boolean) => {
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fillStyle = white ? '#f2f1ef' : '#0b0a09';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = white ? '#bdbbb8' : '#5a5856';
      ctx.stroke();
    };
    const whiteLabel = fitText(`${whiteName} ${whiteRating}`.trim(), sideW - 34, 30, 700);
    ctx.textAlign = 'right';
    ctx.fillStyle = TEXT;
    ctx.fillText(whiteLabel, width / 2 - 40, playersY);
    dot(width / 2 - 40 - ctx.measureText(whiteLabel).width - 24, playersY, true);
    const blackLabel = fitText(`${blackName} ${blackRating}`.trim(), sideW - 34, 30, 700);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEXT;
    ctx.fillText(blackLabel, width / 2 + 40, playersY);
    dot(width / 2 + 40 + ctx.measureText(blackLabel).width + 24, playersY, false);
    ctx.textAlign = 'center';
    ctx.fillStyle = MUTED;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(matchResult === '*' ? 'vs' : matchResult, width / 2, playersY);

    // 4. Tahta
    const boardSize = square ? 640 : 900;
    const boardX = (width - boardSize) / 2;
    const boardY = playersY + (square ? 44 : 80);
    const squareSize = boardSize / 8;

    const cleanFen = (fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').trim();
    const fenRows = cleanFen.split(' ')[0].split('/');
    const isFlipped = orientation === 'black';
    const fromSquare = activeMove?.from;
    const toSquare = activeMove?.to;
    let toRect: { x: number; y: number } | null = null;

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const isLight = (row + col) % 2 === 0;
        const sqX = boardX + col * squareSize;
        const sqY = boardY + row * squareSize;
        const fileChar = String.fromCharCode('a'.charCodeAt(0) + (isFlipped ? 7 - col : col));
        const rankNum = isFlipped ? row + 1 : 8 - row;
        const squareName = `${fileChar}${rankNum}`;

        ctx.fillStyle = isLight ? '#eeeed2' : '#769656';
        ctx.fillRect(sqX, sqY, squareSize, squareSize);

        if (squareName === toSquare || squareName === fromSquare) {
          ctx.fillStyle = 'rgba(246, 214, 60, 0.55)';
          ctx.fillRect(sqX, sqY, squareSize, squareSize);
          if (squareName === toSquare) toRect = { x: sqX, y: sqY };
        }

        ctx.font = `700 ${Math.floor(squareSize * 0.16)}px ${FONT}`;
        ctx.fillStyle = isLight ? '#769656' : '#eeeed2';
        if (col === 0) {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(String(rankNum), sqX + 5, sqY + 5);
        }
        if (row === 7) {
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(fileChar, sqX + squareSize - 5, sqY + squareSize - 4);
        }
      }
    }

    for (let r = 0; r < 8; r++) {
      const fenRow = fenRows[isFlipped ? 7 - r : r] || '8';
      let col = 0;
      for (let i = 0; i < fenRow.length; i++) {
        const char = fenRow[i];
        if (char >= '1' && char <= '8') {
          col += parseInt(char, 10);
          continue;
        }
        const renderCol = isFlipped ? 7 - col : col;
        const sqX = boardX + renderCol * squareSize;
        const sqY = boardY + r * squareSize;
        const isWhitePiece = char === char.toUpperCase();
        const img = getPieceImage(`${isWhitePiece ? 'w' : 'b'}${char.toUpperCase()}`);
        const inset = squareSize * 0.07;
        if (ready(img)) {
          ctx.drawImage(img, sqX + inset, sqY + inset, squareSize * 0.86, squareSize * 0.86);
        } else {
          const symbol = PIECE_SYMBOLS[char] || '';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `bold ${Math.floor(squareSize * 0.76)}px "Segoe UI Symbol", "DejaVu Sans", sans-serif`;
          ctx.fillStyle = isWhitePiece ? '#ffffff' : '#171717';
          ctx.fillText(symbol, sqX + squareSize / 2, sqY + squareSize / 2 + 2);
        }
        col++;
      }
    }

    // Hamle logosu, hedef karenin sağ üst köşesinde (analiz ekranındaki gibi)
    const badgeImg = activeMove ? getStaticImage(classConfig.image) : null;
    if (toRect && ready(badgeImg)) {
      const b = squareSize * 0.46;
      const bx = Math.min(toRect.x + squareSize - b * 0.6, boardX + boardSize - b);
      const by = Math.max(toRect.y - b * 0.4, boardY);
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 8;
      ctx.drawImage(badgeImg, bx, by, b, b);
      ctx.restore();
    }

    // 5. Hamle paneli: logo + hamle + sınıf, sağda değerlendirme
    const panelY = boardY + boardSize + (square ? 36 : 70);
    const panelH = square ? 128 : 170;
    const panelW = boardSize;
    const panelX = boardX;
    ctx.fillStyle = '#211f1c';
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 18);
    ctx.fill();

    const iconSize = square ? 72 : 96;
    const iconX = panelX + 28;
    const iconY = panelY + (panelH - iconSize) / 2;
    if (ready(badgeImg)) ctx.drawImage(badgeImg, iconX, iconY, iconSize, iconSize);
    const textX = ready(badgeImg) ? iconX + iconSize + 24 : panelX + 32;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = TEXT;
    ctx.font = `900 ${square ? 44 : 56}px ${FONT}`;
    ctx.fillText(moveFullText, textX, panelY + panelH / 2 + (activeMove ? -2 : 16));
    ctx.fillStyle = classConfig.color;
    ctx.font = `700 ${square ? 28 : 34}px ${FONT}`;
    if (activeMove) ctx.fillText(moveLabel, textX, panelY + panelH / 2 + (square ? 38 : 48));

    ctx.textAlign = 'right';
    ctx.fillStyle = TEXT;
    ctx.font = `800 ${square ? 40 : 50}px ${FONT}`;
    ctx.fillText(evalScoreText, panelX + panelW - 30, panelY + panelH / 2 - 2);
    ctx.fillStyle = MUTED;
    ctx.font = `600 ${square ? 20 : 24}px ${FONT}`;
    ctx.fillText(ENGINE_NAME, panelX + panelW - 30, panelY + panelH / 2 + (square ? 34 : 44));

    // 6. Koç yorumu (yalnızca dikey kartta yer var)
    if (!square && activeMove?.comment) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c9c7c4';
      const words = activeMove.comment.split(/\s+/);
      const lines: string[] = [];
      ctx.font = `500 30px ${FONT}`;
      let line = '';
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (ctx.measureText(next).width > panelW && line) {
          lines.push(line);
          line = w;
        } else line = next;
      }
      if (line) lines.push(line);
      const shown = lines.slice(0, 3);
      if (lines.length > 3) shown[2] = shown[2].replace(/\s*\S*$/, '…');
      shown.forEach((l, i) => ctx.fillText(l, width / 2, panelY + panelH + 80 + i * 44));
    }

    // 7. Alt bant: site linki ve davet
    const footerH = square ? 96 : 150;
    const footerY = height - footerH;
    ctx.fillStyle = '#1f1e1b';
    ctx.fillRect(0, footerY, width, footerH);
    ctx.fillStyle = ACCENT;
    ctx.fillRect(0, footerY, width, 4);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = TEXT;
    ctx.font = `700 ${square ? 24 : 30}px ${FONT}`;
    const ctaY = footerY + footerH / 2 + 2;
    if (square) {
      ctx.fillText(t('Maçlarını ücretsiz analiz et'), pad, ctaY);
      ctx.textAlign = 'right';
      ctx.fillStyle = ACCENT;
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText(SITE_HOST, width - pad, ctaY);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(t('Maçlarını ücretsiz analiz et'), width / 2, ctaY - 22);
      ctx.fillStyle = ACCENT;
      ctx.font = `800 34px ${FONT}`;
      ctx.fillText(SITE_HOST, width / 2, ctaY + 24);
    }

    return canvas;
  }, [
    whiteName,
    blackName,
    whiteRating,
    blackRating,
    matchResult,
    fen,
    activeMove,
    orientation,
    moveFullText,
    moveLabel,
    classConfig,
    evalScoreText,
    assetsLoaded,
  ]);

  // Generate preview data URL whenever dependencies change
  useEffect(() => {
    if (!isOpen) return;

    try {
      const canvas = drawCard(aspectRatio);
      canvasRef.current = canvas;
      const dataUrl = canvas.toDataURL('image/png');
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      console.error('Error generating card preview:', err);
    }
  }, [isOpen, aspectRatio, drawCard]);

  useEscapeToClose(isOpen, onClose);

  if (!isOpen) return null;

  const handleDownloadImage = () => {
    setIsDownloading(true);
    try {
      const canvas = drawCard(aspectRatio);
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const safeSan = (activeMove?.san || 'pozisyon').replace(/[^a-zA-Z0-9]/g, '');
      link.download = `hey_yaptigim_hamleye_bak_${safeSan}_chess_review.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 2500);
    } catch (err) {
      console.error('Download error:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleCopyImage = async () => {
    try {
      const canvas = drawCard(aspectRatio);
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        if (navigator.clipboard && window.ClipboardItem) {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': blob })
            ]);
            setCopiedImage(true);
            setTimeout(() => setCopiedImage(false), 2500);
            return;
          } catch {
            // Fall back to copying share text
          }
        }
        handleCopyText();
      }, 'image/png');
    } catch {
      handleCopyText();
    }
  };

  const handleWhatsAppShare = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('Hey, yaptığım hamleye bak!'),
          text: shareText,
          url: SITE_URL,
        });
      } catch {
        // User cancelled
      }
    } else {
      handleCopyText();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl bg-chess-card border border-chess-border rounded-2xl shadow-2xl max-h-[94dvh] flex flex-col text-gray-100 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-share-title"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-chess-surface border border-transparent hover:border-chess-border transition-colors cursor-pointer z-10"
          aria-label={t('Kapat')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="p-4 sm:p-5 pb-3 border-b border-chess-border/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-chess-surface border border-chess-border flex items-center justify-center text-chess-accent shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 id="move-share-title" className="text-base sm:text-lg font-black text-white tracking-tight flex items-center gap-2">
              {t('Hey, Yaptığım Hamleye Bak!')}
              <span className="hidden sm:inline-block whitespace-nowrap text-[11px] px-2 py-0.5 rounded-full bg-chess-surface text-gray-400 border border-chess-border font-semibold">
                {t('Görsel Kart')}
              </span>
            </h3>
            <p className="text-xs text-gray-400">
              {t('Hamleni ve site bağlantısını içeren paylaşım kartı')}
            </p>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* Aspect Ratio Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-chess-surface p-1.5 rounded-xl border border-chess-border text-xs">
            <span className="text-gray-400 font-semibold px-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-chess-accent" />
              <span>{t('Kart Formatı:')}</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setAspectRatio('1:1')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  aspectRatio === '1:1'
                    ? 'bg-chess-card text-chess-accent border border-chess-border shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                <span>{t('1:1 Kare (Post)')}</span>
              </button>

              <button
                type="button"
                onClick={() => setAspectRatio('9:16')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  aspectRatio === '9:16'
                    ? 'bg-chess-card text-chess-accent border border-chess-border shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{t('9:16 Dikey (Hikaye)')}</span>
              </button>
            </div>
          </div>

          {/* Real Live Card Preview Image */}
          <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-black/40 border border-chess-border/80 shadow-inner">
            {previewDataUrl ? (
              <div className="relative group max-h-[46dvh] flex items-center justify-center">
                <img
                  src={previewDataUrl}
                  alt={t('Hey yaptığım hamleye bak kartı')}
                  className={`rounded-xl shadow-2xl object-contain border border-chess-border/80 max-h-[44dvh] ${
                    aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[9/16]'
                  }`}
                />
                <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[11px] text-gray-300 font-mono border border-white/10 pointer-events-none">
                  {aspectRatio === '1:1' ? '1200 x 1200' : '1080 x 1920'}
                </div>
              </div>
            ) : (
              <div className="py-20 text-center text-gray-400 text-xs">
                <Sparkles className="w-6 h-6 mx-auto mb-2 text-chess-accent animate-spin" />
                <span>{t('Görsel kart hazırlanıyor...')}</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Download PNG Button */}
              <button
                type="button"
                onClick={handleDownloadImage}
                disabled={isDownloading || !previewDataUrl}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-chess-accent hover:bg-chess-accent/90 text-chess-dark font-extrabold text-xs transition-all shadow-md shadow-chess-accent/20 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{downloadSuccess ? t('Görsel İndirildi!') : t('Görseli İndir (PNG)')}</span>
              </button>

              {/* WhatsApp Share Button */}
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t('WhatsApp\'ta Paylaş')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Copy Image / Text Button */}
              <button
                type="button"
                onClick={handleCopyImage}
                className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-300 hover:text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                {copiedImage || copiedText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">{copiedImage ? t('Görsel Kopyalandı!') : t('Metin Kopyalandı!')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-gray-400" />
                    <span>{t('Görseli / Metni Kopyala')}</span>
                  </>
                )}
              </button>

              {/* Native / Instagram Story Share Button */}
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-300 hover:text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-gray-400" />
                <span>{t('Instagram / Diğer')}</span>
              </button>
            </div>
          </div>

          {/* Social tip alert */}
          <div className="p-2.5 rounded-xl bg-chess-surface/60 border border-chess-border/60 text-[11px] text-gray-400 leading-relaxed flex items-center gap-2">
            <span>
              <strong>{t('İpucu:')}</strong> {t('"Görseli İndir" ile kartı Instagram hikâyesine veya WhatsApp durumuna yükleyebilirsin. Dikey format hikâyeler için daha uygundur.')}
            </span>
          </div>

          <p className="text-[11px] text-gray-500 text-center">
            {rich('Kartta ve paylaşım metninde {host} bağlantısı yer alır.', { host: <span className="text-gray-200 font-semibold">{SITE_HOST}</span> })}
          </p>
        </div>
      </div>
    </div>
  );
};
