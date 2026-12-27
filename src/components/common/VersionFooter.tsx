import { useEffect, useState } from 'react';
import { getEngineStatus, subscribeEngineStatus, type EngineStatus } from '../../lib/stockfishService';
import { t, msg, getLocale } from '../../i18n';

/** Build revision of the engine/analysis logic - bump when the analysis behaviour changes. */
const ANALYSIS_REVISION = 'r3';

const STATE_LABEL: Record<EngineStatus['state'], string> = {
  idle: msg('beklemede'),
  loading: msg('yükleniyor…'),
  ready: msg('hazır'),
  fallback: msg('yedek motor (yavaş)'),
  error: msg('HATA'),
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
    : built.toLocaleString(getLocale(), { dateStyle: 'short', timeStyle: 'short' });
  const bad = status.state === 'error' || status.state === 'fallback';

  return (
    <footer className="w-full px-4 py-3 text-center text-[11px] leading-relaxed text-gray-500 select-text">
      <span>
        {t('Sürüm')} v{__APP_VERSION__} · {ANALYSIS_REVISION} · commit {__BUILD_SHA__} · {t('derleme')} {builtText}
      </span>
      <span className="mx-2">|</span>
      <span className={bad ? 'text-red-400' : ''}>
        {t('Motor:')} {status.engine} – {t(STATE_LABEL[status.state])}
        {status.message ? ` (${status.message})` : ''}
      </span>
    </footer>
  );
}
