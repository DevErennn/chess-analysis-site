import { useState, useEffect, useRef } from 'react';
import type { GameMetadata } from './types/chess';
import { LandingPage } from './components/landing/LandingPage';
import { AnalysisView } from './components/analysis/AnalysisView';
import { PlayArenaView, type PlayMode } from './components/play/PlayArenaView';
import { PuzzleView } from './components/puzzles/PuzzleView';
import { LearnView } from './components/learn/LearnView';
import { MaintenancePage } from './components/maintenance/MaintenancePage';
import { ProfileModal } from './components/profile/ProfileModal';
import { PrivacyView } from './components/profile/PrivacyView';
import { WelcomeModal } from './components/common/WelcomeModal';
import { SplashScreen } from './components/common/SplashScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { VersionFooter } from './components/common/VersionFooter';
import { preloadEngineAssets } from './lib/stockfishService';
import { resolveHistoryView, type AppView } from './lib/appView';
import { getItem, getRemember, removeItem, useRemember } from './lib/deviceStorage';
import { RememberPrompt } from './components/profile/RememberPrompt';
import { t, useLang } from './i18n';

function App() {
  useLang(); // Dil değişince bütün ekran yeniden çizilir
  const remember = useRemember();
  const [currentPgn, setCurrentPgn] = useState<string | null>(null);
  const [gameMetadata, setGameMetadata] = useState<GameMetadata | null>(null);
  const [viewMode, setViewMode] = useState<AppView>('landing');
  const [playInitialMode, setPlayInitialMode] = useState<PlayMode>('vs_stockfish');
  const landingScrollYRef = useRef<number>(0);

  // Warm up the chess engine files in the background (cached afterwards), unless data saver is on
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const t = setTimeout(() => {
      void preloadEngineAssets();
    }, 2500);
    return () => clearTimeout(t);
  }, []);

  // Eski sürümlerin tarayıcıda bıraktığı geri bildirim kopyalarını (isim, e-posta) temizle
  useEffect(() => {
    removeItem('chess_review_user_feedbacks');
    removeItem('chess_review_feedback_last_sent');
  }, []);

  // Analiz geçmiş kaydı, sayfa yenilendikten sonra da tarayıcıda kalır; ama maç bellekte değildir.
  const hasGameRef = useRef(false);
  useEffect(() => {
    hasGameRef.current = Boolean(currentPgn && gameMetadata);
  }, [currentPgn, gameMetadata]);

  // Sync browser Back/Forward buttons with in-app viewMode
  useEffect(() => {
    // Uygulama her zaman ana sayfadan açılır: önceki oturumdan kalan kayıt bunu yansıtsın.
    window.history.replaceState({ viewMode: 'landing' }, '');

    const handlePopState = (event: PopStateEvent) => {
      const nextView = resolveHistoryView(event.state?.viewMode, hasGameRef.current);
      if (nextView !== event.state?.viewMode) window.history.replaceState({ viewMode: nextView }, '');
      setViewMode(nextView);
      if (nextView === 'landing') {
        requestAnimationFrame(() => {
          window.scrollTo({ top: landingScrollYRef.current, behavior: 'instant' as ScrollBehavior });
        });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  // Yükleme ekranı bittiğinde ilk olarak Hoş Geldiniz & Bilgilendirme modalı açılsın
  const handleSplashFinish = () => {
    setShowSplash(false);
    // "Hayır" diyen ziyaretçide tanıtımın görüldüğü saklanamaz; yanıtın kendisi yeni olmadığını gösterir
    if (!getItem('chess_review_welcomed') && getRemember() !== 'no') {
      setTimeout(() => {
        setIsWelcomeOpen(true);
      }, 300);
    }
  };

  // Check if maintenance mode is enabled via environment variable or (dev only) ?maintenance=1
  const isMaintenance =
    import.meta.env.VITE_MAINTENANCE_MODE === 'true' ||
    (import.meta.env.DEV && window.location.search.includes('maintenance=1'));

  if (isMaintenance) {
    return <MaintenancePage />;
  }

  const handleSelectGame = (pgn: string, metadata: GameMetadata) => {
    if (viewMode === 'landing') {
      landingScrollYRef.current = window.scrollY;
    }
    setCurrentPgn(pgn);
    setGameMetadata(metadata);
    setViewMode('analysis');
    window.history.pushState({ viewMode: 'analysis' }, '');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleBackToLanding = () => {
    if (['analysis', 'play', 'puzzles', 'learn', 'privacy'].includes(window.history.state?.viewMode)) {
      window.history.back();
      return;
    }
    setViewMode('landing');
    requestAnimationFrame(() => {
      window.scrollTo({ top: landingScrollYRef.current, behavior: 'instant' as ScrollBehavior });
    });
  };

  const openFromLanding = (view: 'puzzles' | 'learn' | 'privacy') => {
    landingScrollYRef.current = window.scrollY;
    setViewMode(view);
    window.history.pushState({ viewMode: view }, '');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenPlayMode = (mode: PlayMode) => {
    if (viewMode === 'landing') {
      landingScrollYRef.current = window.scrollY;
    }
    setPlayInitialMode(mode);
    setViewMode('play');
    window.history.pushState({ viewMode: 'play' }, '');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-dvh bg-chess-dark text-gray-100 selection:bg-chess-accent selection:text-chess-dark">
      {/* Açılış Yükleme Ekranı (Devrilen Beyaz Şah Animasyonu) */}
      {showSplash && (
        <SplashScreen onFinish={handleSplashFinish} minDuration={2200} />
      )}

      {/* Keep LandingPage mounted so searched username, fetched games list, and scroll position are preserved */}
      <div className={viewMode === 'landing' ? 'block' : 'hidden'}>
        <LandingPage 
          onSelectGame={handleSelectGame} 
          onOpenPlayMode={handleOpenPlayMode}
          onOpenPuzzles={() => openFromLanding('puzzles')}
          onOpenLearn={() => openFromLanding('learn')}
          isActive={viewMode === 'landing'}
          isProfileOpen={isProfileOpen}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenPrivacy={() => openFromLanding('privacy')}
          onOpenWelcome={() => setIsWelcomeOpen(true)}
        />
      </div>

      {viewMode === 'play' && (
        <ErrorBoundary onBack={handleBackToLanding} fallbackTitle={t('Oyun ekranı yüklenemedi')}>
          <PlayArenaView
            initialMode={playInitialMode}
            onBack={handleBackToLanding}
            onAnalyzeGame={handleSelectGame}
          />
        </ErrorBoundary>
      )}

      {viewMode === 'puzzles' && (
        <ErrorBoundary onBack={handleBackToLanding} fallbackTitle={t('Bulmaca ekranı yüklenemedi')}>
          <PuzzleView onBack={handleBackToLanding} />
        </ErrorBoundary>
      )}

      {viewMode === 'privacy' && <PrivacyView onBack={handleBackToLanding} />}

      {viewMode === 'learn' && (
        <ErrorBoundary onBack={handleBackToLanding} fallbackTitle={t('Ders ekranı yüklenemedi')}>
          <LearnView onBack={handleBackToLanding} />
        </ErrorBoundary>
      )}

      {viewMode === 'analysis' && currentPgn && gameMetadata && (
        <ErrorBoundary key={currentPgn} onBack={handleBackToLanding} fallbackTitle={t('Analiz ekranı yüklenemedi')}>
          <AnalysisView
            key={currentPgn}
            pgn={currentPgn}
            metadata={gameMetadata}
            onBack={handleBackToLanding}
          />
        </ErrorBoundary>
      )}

      {/* Hoş Geldiniz & Bilgilendirme Modalı */}
      <WelcomeModal
        isOpen={isWelcomeOpen}
        onClose={() => setIsWelcomeOpen(false)}
      />

      {remember === null && viewMode === 'landing' && !showSplash && !isWelcomeOpen && !isProfileOpen && (
        <RememberPrompt onOpenPrivacy={() => openFromLanding('privacy')} />
      )}

      {isProfileOpen && (
        <ProfileModal
          onClose={() => setIsProfileOpen(false)}
          onOpenPrivacy={() => {
            setIsProfileOpen(false);
            openFromLanding('privacy');
          }}
        />
      )}

      <VersionFooter />
    </div>
  );
}

export default App;

