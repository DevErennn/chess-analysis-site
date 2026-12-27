import { useState, useEffect, useRef } from 'react';
import type { GameMetadata } from './types/chess';
import { LandingPage } from './components/landing/LandingPage';
import { AnalysisView } from './components/analysis/AnalysisView';
import { PlayArenaView, type PlayMode } from './components/play/PlayArenaView';
import { PuzzleView } from './components/puzzles/PuzzleView';
import { LearnView } from './components/learn/LearnView';
import { MaintenancePage } from './components/maintenance/MaintenancePage';
import { FeedbackModal } from './components/common/FeedbackModal';
import { WelcomeModal } from './components/common/WelcomeModal';
import { SplashScreen } from './components/common/SplashScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { VersionFooter } from './components/common/VersionFooter';
import { preloadEngineAssets } from './lib/stockfishService';
import { resolveHistoryView, type AppView } from './lib/appView';
import { t, useLang } from './i18n';

function App() {
  useLang(); // Dil değişince bütün ekran yeniden çizilir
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
    try {
      localStorage.removeItem('chess_review_user_feedbacks');
    } catch {
      // Ignore storage errors
    }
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
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  // Yükleme ekranı bittiğinde ilk olarak Hoş Geldiniz & Bilgilendirme modalı açılsın
  const handleSplashFinish = () => {
    setShowSplash(false);
    const hasSeenWelcome =
      sessionStorage.getItem('chess_review_welcomed') ?? localStorage.getItem('chess_review_welcomed');
    if (!hasSeenWelcome) {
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
    if (['analysis', 'play', 'puzzles', 'learn'].includes(window.history.state?.viewMode)) {
      window.history.back();
      return;
    }
    setViewMode('landing');
    requestAnimationFrame(() => {
      window.scrollTo({ top: landingScrollYRef.current, behavior: 'instant' as ScrollBehavior });
    });
  };

  const openFromLanding = (view: 'puzzles' | 'learn') => {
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
          onOpenFeedback={() => setIsFeedbackOpen(true)} 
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
            onOpenFeedback={() => setIsFeedbackOpen(true)}
          />
        </ErrorBoundary>
      )}

      {/* Hoş Geldiniz & Bilgilendirme Modalı */}
      <WelcomeModal
        isOpen={isWelcomeOpen}
        onClose={() => setIsWelcomeOpen(false)}
        onOpenFeedback={() => {
          setIsWelcomeOpen(false);
          setIsFeedbackOpen(true);
        }}
      />

      {/* Görüş ve Önerileriniz Penceresi */}
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />

      <VersionFooter />
    </div>
  );
}

export default App;

