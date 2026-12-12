import { useEffect, useState } from 'react';
import { getEngineStatus, subscribeEngineStatus, type EngineStatus } from '../../lib/stockfishService';

/** Build revision of the engine/analysis logic - bump when the analysis behaviour changes. */
const ANALYSIS_REVISION = 'r2';

const STATE_LABEL: Record<EngineStatus['state'], string> = {
  idle: 'beklemede',
  loading: 'yükleniyor…',
  ready: 'hazır ✓',
  fallback: 'yedek motor (yavaş)',
  error: 'HATA',
};

/**
 * Small footer shown on every page: deploy version + engine status.
 * Lets you see at a glance whether the latest deploy is live and whether the engine loaded.
 */
export function VersionFooter() {
  const [status, setStatus] = useState<EngineStatus>(getEngineStatus());
  useEffect(() => subscribeEngineStatus(setStatus), []);

  const built = new Date(__BUILD_TIME__);
  const builtText = Number.isNaN(built.getTime())
    ? __BUILD_TIME__
    : built.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
  const bad = status.state === 'error' || status.state === 'fallback';

  return (
    <footer className="w-full px-4 py-3 text-center text-[11px] leading-relaxed text-gray-500 select-text">
      <span>
        Sürüm v{__APP_VERSION__} · {ANALYSIS_REVISION} · commit {__BUILD_SHA__} · derleme {builtText}
      </span>
      <span className="mx-2">|</span>
      <span className={bad ? 'text-red-400' : ''}>
        Motor: {status.engine} – {STATE_LABEL[status.state]}
        {status.message ? ` (${status.message})` : ''}
      </span>
    </footer>
  );
}
