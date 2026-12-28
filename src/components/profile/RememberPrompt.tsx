import React from 'react';
import { setRemember } from '../../lib/deviceStorage';
import { t } from '../../i18n';

interface RememberPromptProps {
  onOpenPrivacy: () => void;
}

/** İlk girişte sorulur. İki yanıt eşit görünür; yanıt verilmeden hiçbir şey kaydedilmez. */
export const RememberPrompt: React.FC<RememberPromptProps> = ({ onOpenPrivacy }) => {
  const button =
    'min-h-11 px-4 rounded-xl border border-chess-accent/60 bg-chess-surface hover:bg-chess-cardHover text-sm font-bold text-white cursor-pointer transition-colors';
  return (
    <section
      aria-labelledby="remember-title"
      className="fixed inset-x-3 bottom-3 z-40 max-w-xl mx-auto p-4 rounded-2xl bg-chess-card border border-chess-border shadow-2xl shadow-black/60 space-y-3"
    >
      <h2 id="remember-title" className="text-sm font-bold text-white">{t('İlerlemen bu cihazda hatırlansın mı?')}</h2>
      <p className="text-xs text-gray-300 leading-relaxed">
        {t('Evet dersen derslerin, bulmaca puanın, arama geçmişin ve ayarların yalnızca bu tarayıcıda saklanır, bize gönderilmez. Hayır dersen site aynı şekilde çalışır; varsa eski kayıtlar silinir, yenileri sayfa kapanınca gider.')}{' '}
        <button type="button" onClick={onOpenPrivacy} className="underline text-gray-300 hover:text-white cursor-pointer">
          {t('Gizlilik ve aydınlatma metni')}
        </button>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setRemember(false)} className={button}>{t('Hayır')}</button>
        <button type="button" onClick={() => setRemember(true)} className={button}>{t('Evet, hatırla')}</button>
      </div>
    </section>
  );
};
