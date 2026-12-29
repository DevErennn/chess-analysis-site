import React from 'react';
import { Bot, Users, Compass, ArrowRight, Sparkles } from 'lucide-react';
import type { PlayMode } from '../play/PlayArenaView';
import { t } from '../../i18n';

interface PlayModesCardProps {
  onOpenPlayMode: (mode: PlayMode) => void;
}

export const PlayModesCard: React.FC<PlayModesCardProps> = ({ onOpenPlayMode }) => {
  return (
    <div className="bg-chess-card border border-chess-border rounded-2xl p-6 sm:p-7 shadow-xl shadow-black/40 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-chess-border/60">
        <div className="w-10 h-10 rounded-xl bg-chess-accent/15 border border-chess-accent/30 flex items-center justify-center text-chess-accent shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-gray-100">
            {t('Stockfish ile Oyna, Yüz Yüze Maç & Çalışma')}
          </h2>
          <p className="text-xs text-gray-400">
            {t('İster 100–3200 ELO arası botlara karşı oyna, ister arkadaşınla yüz yüze maç yap, ister tek başına canlı motor rehberiyle çalış')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Stockfish ile Oyna */}
        <button
          type="button"
          onClick={() => onOpenPlayMode('vs_stockfish')}
          className="group text-left p-5 rounded-2xl bg-chess-surface/80 hover:bg-chess-cardHover border border-chess-border hover:border-chess-accent/60 transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-2.5">
            <div className="w-11 h-11 rounded-xl bg-chess-accent/15 border border-chess-accent/30 flex items-center justify-center text-chess-accent">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white group-hover:text-chess-accent transition-colors">
              {t('Stockfish ile Oyna')}
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              {t('100 ELO acemiden 3200 ELO Magnus Carlsen seviyesine kadar bot seç, tarafını ve süreni belirle, maç sonrası analiz et.')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-chess-accent">
            <span>{t('Bot Seç & Oyna')}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 2. İki Kişi Yüz Yüze */}
        <button
          type="button"
          onClick={() => onOpenPlayMode('otb')}
          className="group text-left p-5 rounded-2xl bg-chess-surface/80 hover:bg-chess-cardHover border border-chess-border hover:border-cyan-400/60 transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-2.5">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white group-hover:text-cyan-400 transition-colors">
              {t('İki Kişi Yüz Yüze')}
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              {t('Beyaz ve Siyah oyuncu isimlerini yaz, istersen süre koşulu (3+0, 5+0, 10+0 vb.) ekle ve aynı tahtada karşılıklı oyna.')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400">
            <span>{t('Yüz Yüze Başlat')}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>

        {/* 3. Tek Başına Çalış */}
        <button
          type="button"
          onClick={() => onOpenPlayMode('solo_study')}
          className="group text-left p-5 rounded-2xl bg-chess-surface/80 hover:bg-chess-cardHover border border-chess-border hover:border-emerald-400/60 transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-2.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white group-hover:text-emerald-400 transition-colors">
              {t('Tek Başına Çalış')}
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              {t('İstediğin konumu kur ya da PGN yükleyip kaldığın yerden devam et; Stockfish her hamleden sonra en iyi hamleyi okla göstersin.')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <span>{t('Çalışmaya Başla')}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
      </div>
    </div>
  );
};
