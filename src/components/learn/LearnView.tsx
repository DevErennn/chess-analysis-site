import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Circle } from 'lucide-react';
import { LEARN_LEVELS, LEARN_MODULES } from '../../data/curriculum';
import { loadLearnProgress, nextLesson, percentDone, saveLearnProgress, type LearnModule, type LearnProgress } from '../../lib/learn';
import { LessonPlayer } from './LessonPlayer';
import { ProgressBar } from './ProgressBar';
import { t, pct } from '../../i18n';

interface LearnViewProps {
  onBack: () => void;
}

const moduleOf = (lessonId: string | null) => LEARN_MODULES.find((m) => m.lessons.some((l) => l.id === lessonId));

/** Açık ders tarayıcı geçmişinde tutulur; böylece "geri" önce ders listesine döner. */
const lessonInHistory = (): string | null => {
  const id: unknown = typeof window === 'undefined' ? null : window.history.state?.lesson;
  return typeof id === 'string' && moduleOf(id) ? id : null;
};

export const LearnView: React.FC<LearnViewProps> = ({ onBack }) => {
  const [progress, setProgress] = useState<LearnProgress>(loadLearnProgress);
  const [lessonId, setLessonId] = useState<string | null>(lessonInHistory);
  const listScrollY = useRef(0);

  useEffect(() => {
    const onPopState = () => setLessonId(lessonInHistory());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useLayoutEffect(() => {
    window.scrollTo({ top: lessonId ? 0 : listScrollY.current, behavior: 'instant' as ScrollBehavior });
  }, [lessonId]);

  const openLesson = (id: string) => {
    const state = { viewMode: 'learn', lesson: id };
    if (lessonId) {
      window.history.replaceState(state, '');
    } else {
      listScrollY.current = window.scrollY;
      window.history.pushState(state, '');
    }
    setLessonId(id);
  };

  const completeLesson = (id: string) => {
    const next = new Set(progress).add(id);
    setProgress(next);
    saveLearnProgress(next);
  };

  const totalPercent = percentDone(LEARN_MODULES, progress);
  const upcoming = nextLesson(LEARN_MODULES, progress);
  const openModule = moduleOf(lessonId);
  const lesson = openModule?.lessons.find((l) => l.id === lessonId);

  if (openModule && lesson) {
    return (
      <LessonPlayer
        key={lesson.id}
        lesson={lesson}
        moduleTitle={t(openModule.title)}
        modulePercent={percentDone([openModule], progress)}
        totalPercent={totalPercent}
        hasNext={upcoming !== null}
        onComplete={() => completeLesson(lesson.id)}
        onNext={() => upcoming && openLesson(upcoming.id)}
        onExit={() => window.history.back()}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-chess-dark text-gray-100">
      <header className="sticky top-0 z-30 border-b border-chess-border/70 bg-chess-dark/95 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-11 flex items-center gap-1.5 px-3 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Ana Sayfa')}</span>
          </button>
          <h1 className="text-sm font-bold text-white">{t('Satranç Öğren')}</h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-8">
        <section className="p-4 sm:p-5 rounded-2xl bg-chess-card border border-chess-border space-y-4">
          <ProgressBar label={t('Tüm eğitim')} percent={totalPercent} />
          {upcoming ? (
            <button
              type="button"
              onClick={() => openLesson(upcoming.id)}
              className="w-full min-h-12 px-4 py-2 flex items-center justify-between gap-3 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark text-left text-sm font-bold cursor-pointer transition-colors"
            >
              <span>
                <span className="block text-xs font-semibold opacity-80">{progress.size > 0 ? t('Devam et') : t('Başla')}</span>
                {t(upcoming.title)}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <p className="text-sm text-gray-300">{t('Yayımlanan bütün dersleri tamamladın. Yeni modüller hazırlanıyor.')}</p>
          )}
        </section>

        {LEARN_LEVELS.map((level) => (
          <section key={level.id} className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  {t('{n}. Seviye: {title}', { n: level.id, title: t(level.title) })}
                </h2>
                <p className="text-xs text-gray-400">{t(level.focus)}</p>
              </div>
              <span className="text-xs font-semibold text-gray-300 tabular-nums">{pct(percentDone(level.modules, progress))}</span>
            </div>
            <div className="rounded-2xl border border-chess-border bg-chess-card divide-y divide-chess-border overflow-hidden">
              {level.modules.map((module) => (
                <ModuleRow
                  key={module.id}
                  module={module}
                  progress={progress}
                  isCurrent={upcoming !== null && module.lessons.includes(upcoming)}
                  onOpen={openLesson}
                />
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
};

interface ModuleRowProps {
  module: LearnModule;
  progress: LearnProgress;
  isCurrent: boolean;
  onOpen: (lessonId: string) => void;
}

const ModuleRow: React.FC<ModuleRowProps> = ({ module, progress, isCurrent, onOpen }) => {
  if (module.lessons.length === 0) {
    return (
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-gray-400">{t(module.title)}</h3>
          <p className="text-xs text-gray-400">{t(module.summary)}</p>
        </div>
        <span className="shrink-0 text-[11px] text-gray-400">{t('Hazırlanıyor')}</span>
      </div>
    );
  }
  return (
    <details open={isCurrent} className="group">
      <summary className="px-4 py-3 flex items-center gap-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-chess-cardHover transition-colors">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-white">{t(module.title)}</h3>
          <p className="text-xs text-gray-400">{t(module.summary)}</p>
        </div>
        <strong className="text-sm text-chess-accent tabular-nums">{pct(percentDone([module], progress))}</strong>
        <ChevronDown className="w-4 h-4 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>
      <ol className="pb-2">
        {module.lessons.map((lesson) => {
          const done = progress.has(lesson.id);
          return (
            <li key={lesson.id}>
              <button
                type="button"
                onClick={() => onOpen(lesson.id)}
                className="w-full min-h-11 px-4 py-2 flex items-center gap-3 text-left text-sm text-gray-200 hover:bg-chess-cardHover cursor-pointer transition-colors"
              >
                {done ? (
                  <CheckCircle2 aria-label={t('Tamamlandı')} className="w-4 h-4 shrink-0 text-chess-accent" />
                ) : (
                  <Circle aria-hidden className="w-4 h-4 shrink-0 text-gray-500" />
                )}
                <span>{t(lesson.title)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </details>
  );
};
