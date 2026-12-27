import React, { useState } from 'react';
import { Globe } from 'lucide-react';
import { LANGUAGES, setLang, t, useLang, type Lang } from '../../i18n';

/** Site dili seçimi. Dar ekranda yalnızca dil kodu görünür. */
export const LanguageSelect: React.FC = () => {
  const lang = useLang();
  const [failed, setFailed] = useState(false);

  const change = (next: Lang) => {
    setFailed(false);
    setLang(next).catch(() => setFailed(true));
  };

  return (
    <div className="relative">
      <label
        title={t('Dil')}
        className="relative min-h-10 min-w-10 justify-center sm:min-h-0 sm:min-w-0 px-2 sm:px-3 py-1.5 rounded-lg bg-chess-surface hover:bg-chess-card border border-chess-border text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 font-medium text-xs focus-within:border-chess-accent"
      >
        <Globe className="hidden min-[400px]:block w-3.5 h-3.5 text-chess-accent" aria-hidden="true" />
        <span aria-hidden="true" className="uppercase">{lang}</span>
        <select
          aria-label={t('Dil')}
          value={lang}
          onChange={(e) => change(e.target.value as Lang)}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-base bg-chess-surface text-white"
        >
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id} lang={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      {failed && (
        <p role="alert" className="absolute right-0 top-full mt-2 w-56 p-2.5 rounded-lg bg-chess-card border border-red-500/40 text-xs text-red-200 shadow-xl z-40">
          {t('Dil değiştirilemedi. İnternet bağlantını kontrol et.')}
        </p>
      )}
    </div>
  );
};
