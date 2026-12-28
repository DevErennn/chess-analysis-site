import React, { useState } from 'react';
import { 
  FileText, 
  User, 
  Infinity as InfinityIcon, 
  ShieldCheck, 
  Cpu, 
  BadgeCheck, 
  Sparkles,
  Award,
  Swords,
  UserRound,
  BookOpen,
  Gamepad2,
  Puzzle,
  GraduationCap,
  type LucideIcon
} from 'lucide-react';
import { GithubIcon } from '../common/GithubIcon';
import { PgnInputCard } from './PgnInputCard';
import { ChessComImporter } from './ChessComImporter';
import { LichessImporter } from './LichessImporter';
import { OpeningsExplorerCard } from './OpeningsExplorerCard';
import { PuzzlesCard } from './PuzzlesCard';
import { LearnCard } from './LearnCard';
import { ENGINE_NAME } from '../../lib/engineInfo';
import { PlayModesCard } from './PlayModesCard';
import type { PlayMode } from '../play/PlayArenaView';
import { LanguageSelect } from '../common/LanguageSelect';
import { WelcomeBack } from '../profile/WelcomeBack';
import { DevelopersSection } from '../common/DevelopersSection';
import { getLastActiveTab, setLastActiveTab, type LandingTab } from '../../lib/searchHistory';
import type { GameMetadata } from '../../types/chess';
import { t, msg } from '../../i18n';

const TABS: Array<{ id: LandingTab; label: string; Icon: LucideIcon }> = [
  { id: 'pgn', label: 'PGN', Icon: FileText },
  { id: 'chesscom', label: 'Chess.com', Icon: User },
  { id: 'lichess', label: 'Lichess', Icon: Swords },
  { id: 'openings', label: msg('Açılışlar'), Icon: BookOpen },
  { id: 'puzzles', label: msg('Bulmacalar'), Icon: Puzzle },
  { id: 'play', label: msg('Oyna'), Icon: Gamepad2 },
  { id: 'learn', label: msg('Öğren'), Icon: GraduationCap },
];

interface LandingPageProps {
  onSelectGame: (pgn: string, metadata: GameMetadata) => void;
  onOpenPlayMode?: (mode: PlayMode) => void;
  onOpenPuzzles?: () => void;
  onOpenLearn?: () => void;
  /** Sayfa başka bir ekranın arkasında gizliyken false olur. */
  isActive?: boolean;
  isProfileOpen?: boolean;
  onOpenProfile: () => void;
  onOpenPrivacy: () => void;
  onOpenWelcome?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ 
  onSelectGame, 
  onOpenPlayMode,
  onOpenPuzzles,
  onOpenLearn,
  isActive = true,
  isProfileOpen = false,
  onOpenProfile,
  onOpenPrivacy,
  onOpenWelcome
}) => {
  const [activeTab, setActiveTab] = useState<LandingTab>(() => getLastActiveTab());

  const handleTabChange = (tab: LandingTab) => {
    setActiveTab(tab);
    setLastActiveTab(tab);
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between overflow-x-hidden">
      {/* Navigation / Header */}
      <header className="border-b border-chess-border/70 bg-chess-dark/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <img 
              src="/mini-logo.png" 
              alt="Chess Review" 
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shadow-md border border-chess-border/60 object-contain bg-chess-surface shrink-0"
            />
            <div className="min-w-0">
              <span className="font-extrabold text-base sm:text-lg tracking-tight text-white flex items-center gap-1.5">
                Chess<span className="text-chess-accent">Review</span>
                <span className="hidden lg:inline-block text-[11px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-chess-surface border border-chess-border text-chess-accent">
                  {t('Açık Kaynak')}
                </span>
              </span>
            </div>

            {/* %100 Türk Geliştirici Logosu - Büyütülmüş & Görünür */}
            <div 
              className="hidden min-[350px]:flex items-center md:pl-3 md:border-l border-chess-border/70 shrink-0"
              title={t('Türkiye’de Geliştirildi')}
            >
              <img 
                src="/turkish.png" 
                alt={t('Türkiye’de Geliştirildi')} 
                className="h-9 sm:h-11 w-auto object-contain shrink-0 drop-shadow hover:scale-105 transition-transform"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs shrink-0">
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-chess-surface border border-chess-border text-gray-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{ENGINE_NAME}</span>
            </div>

            <LanguageSelect />

            {onOpenWelcome && (
              <button
                type="button"
                onClick={onOpenWelcome}
                className="min-h-10 min-w-10 justify-center px-2.5 sm:min-h-0 sm:min-w-0 sm:px-3 py-1.5 rounded-lg bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 font-medium cursor-pointer text-xs"
                title={t('Sitenin Kullanımı ve Özellikleri')}
              >
                <Sparkles className="w-3.5 h-3.5 text-chess-accent" />
                <span className="hidden sm:inline">{t('Nasıl Kullanılır?')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-10 min-w-10 justify-center px-2.5 sm:min-h-0 sm:min-w-0 sm:px-3 py-1.5 rounded-lg bg-chess-surface hover:bg-chess-card border border-chess-border text-chess-accent hover:text-white transition-colors flex items-center gap-1.5 font-medium cursor-pointer text-xs"
              title={t('Profilim')}
              aria-label={t('Profilim')}
            >
              <UserRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Profilim')}</span>
            </button>

            <a
              href="https://github.com/DevErennn/chess-analysis-site"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:flex px-3 py-1.5 rounded-lg bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-300 hover:text-white transition-colors items-center gap-1.5 font-medium text-xs"
            >
              <GithubIcon className="w-3.5 h-3.5 text-gray-400" />
              <span className="hidden md:inline">GitHub</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1 w-full">
        {/* Hero Section */}
        <section className="text-center mb-10 sm:mb-12">
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-chess-accent/10 border border-chess-accent/30 text-chess-accent text-xs font-semibold shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Tamamen Ücretsiz • Sınırsız Oyun Analizi')}</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-500/15 border border-red-500/35 text-red-100 text-xs font-bold shadow-sm">
              <img 
                src="/turkish.png" 
                alt={t('Türk Bayrağı')} 
                className="w-4 h-4 object-contain rounded-full shadow-sm" 
              />
              <span>{t('Türkiye’de Geliştirildi')}</span>
            </div>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight mb-4 leading-tight sm:leading-snug">
            {t('Ücretsiz & Sınırsız')} <br className="hidden sm:inline" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-chess-accent via-emerald-400 to-chess-brilliant">
              {t('Satranç Oyun Analizi')}
            </span>
          </h1>

          <p className="text-sm sm:text-base text-gray-300 max-w-2xl mx-auto leading-relaxed">
            {t('Chess.com Game Review kalitesinde, tamamen tarayıcınızda çalışan, Stockfish destekli ücretsiz analiz aracı. Üyelik veya kredi kartı gerektirmez.')}
          </p>

          {/* Quick Feature Badges */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto mt-8">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-chess-card/60 border border-chess-border/70 text-left">
              <div className="p-2 rounded-lg bg-chess-accent/10 text-chess-accent shrink-0">
                <InfinityIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-gray-200">{t('%100 Ücretsiz')}</div>
                <div className="text-[11px] text-gray-400 leading-snug">{t('Sınırsız İnceleme')}</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-chess-card/60 border border-chess-border/70 text-left">
              <div className="p-2 rounded-lg bg-chess-accent/10 text-chess-accent shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-gray-200">{t('Sıfır Sunucu Kaydı')}</div>
                <div className="text-[11px] text-gray-400 leading-snug">{t('Gizli & İstemci Tabanlı')}</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-chess-card/60 border border-chess-border/70 text-left">
              <div className="p-2 rounded-lg bg-chess-accent/10 text-chess-accent shrink-0">
                <Cpu className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-gray-200">{t('Stockfish Motoru')}</div>
                <div className="text-[11px] text-gray-400 leading-snug">{t('Tarayıcında çalışır')}</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-chess-card/60 border border-chess-border/70 text-left">
              <div className="p-2 rounded-lg bg-chess-accent/10 text-chess-accent shrink-0">
                <BadgeCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-gray-200">{t('Hamle Rozetleri')}</div>
                <div className="text-[11px] text-gray-400 leading-snug">{t('Göz alıcıdan büyük hataya')}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Kapanıp açılınca kayıtları yeniden okur */}
        {isActive && <WelcomeBack key={String(isProfileOpen)} onOpenProfile={onOpenProfile} />}

        {/* Tab Selection */}
        <section className="max-w-3xl mx-auto">
          <div
            role="tablist"
            aria-label={t('Bölümler')}
            className="grid grid-cols-12 md:grid-cols-7 p-1.5 rounded-2xl bg-chess-surface border border-chess-border mb-6 shadow-inner gap-1"
          >
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(id)}
                  className={`min-h-11 flex max-md:flex-col items-center justify-center gap-1 md:gap-1.5 px-1 md:px-2 max-md:py-1.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap border max-md:col-span-3 max-md:[&:nth-child(n+5)]:col-span-4 ${
                    isActive
                      ? 'bg-chess-card text-white border-chess-border shadow-md'
                      : 'text-gray-400 border-transparent hover:text-gray-200 hover:bg-chess-card/40'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-chess-accent' : ''}`} />
                  <span>{t(label)}</span>
                </button>
              );
            })}
          </div>

          {/* Active Tab Component */}
          {activeTab === 'pgn' ? (
            <PgnInputCard onSelectGame={onSelectGame} />
          ) : activeTab === 'chesscom' ? (
            <ChessComImporter onSelectGame={onSelectGame} />
          ) : activeTab === 'lichess' ? (
            <LichessImporter onSelectGame={onSelectGame} />
          ) : activeTab === 'openings' ? (
            <OpeningsExplorerCard onSelectGame={onSelectGame} />
          ) : activeTab === 'puzzles' ? (
            isActive && <PuzzlesCard onStart={() => onOpenPuzzles?.()} />
          ) : activeTab === 'learn' ? (
            isActive && <LearnCard onStart={() => onOpenLearn?.()} />
          ) : (
            <PlayModesCard onOpenPlayMode={(m) => onOpenPlayMode?.(m)} />
          )}
        </section>

        {/* Additional information card */}
        <section className="max-w-3xl mx-auto mt-12 p-5 rounded-2xl bg-chess-surface/40 border border-chess-border/60 flex flex-col sm:flex-row items-center gap-4 text-xs text-gray-400">
          <div className="w-10 h-10 rounded-xl bg-chess-card border border-chess-border flex items-center justify-center text-chess-accent shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <span className="text-gray-200 font-semibold">{t('Nasıl Çalışır?')}</span> {t('PGN kodunu yapıştırdığınızda veya Chess.com maçınızı seçtiğinizde, hamleler ve oyun metadataları ayrıştırılır ve tarayıcınızda çalışan analiz motoruna aktarılır.')}
          </div>
        </section>
      </main>

      {/* Geliştiriciler & Footer */}
      <footer className="bg-chess-dark pb-8">
        <DevelopersSection 
          onOpenPrivacy={onOpenPrivacy}
        />
      </footer>
    </div>
  );
};
