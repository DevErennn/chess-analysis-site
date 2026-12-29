import React, { useState } from 'react';
import { Bell, Volume2 } from 'lucide-react';
import {
  isNotifyEnabled,
  isNotifySoundEnabled,
  notificationsBlocked,
  notificationsSupported,
  setNotifyEnabled,
  setNotifySoundEnabled,
} from '../../lib/analysisAlert';
import { playAnalysisCompleteSound } from '../../lib/soundEffects';
import { t } from '../../i18n';

/** Uzun analizlerde başka sekmeye geçenler için bitiş uyarısı ayarları (analiz sürerken de değişir). */
export const AnalysisAlertOptions: React.FC<{ isMuted?: boolean }> = ({ isMuted = false }) => {
  const [notify, setNotify] = useState(isNotifyEnabled);
  const [sound, setSound] = useState(isNotifySoundEnabled);
  const [blocked, setBlocked] = useState(notificationsBlocked);
  const supported = notificationsSupported();

  const toggleNotify = async () => {
    setNotify(await setNotifyEnabled(!notify));
    setBlocked(notificationsBlocked());
  };
  const toggleSound = () => {
    setNotifySoundEnabled(!sound);
    setSound(!sound);
    if (!sound) playAnalysisCompleteSound(); // nasıl duyulacağını göster
  };

  const row = (label: string, Icon: typeof Bell, on: boolean, onClick: () => void, disabled = false) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className="w-full min-h-9 flex items-center gap-2 text-left text-xs text-gray-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${on ? 'text-chess-accent' : 'text-gray-500'}`} />
      <span className="flex-1">{label}</span>
      <span
        className={`w-8 h-[18px] rounded-full p-0.5 shrink-0 transition-colors ${on ? 'bg-chess-accent' : 'bg-chess-border'}`}
      >
        <span className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${on ? 'translate-x-3.5' : ''}`} />
      </span>
    </button>
  );

  const hint = !supported
    ? t('Bu tarayıcı masaüstü bildirimini desteklemiyor.')
    : blocked
    ? t('Bildirim izni kapalı; tarayıcının site ayarlarından açılabilir.')
    : null;

  return (
    <div className="space-y-0.5">
      {row(t('Analiz tamamlandığında bildirim gönder'), Bell, notify, () => void toggleNotify(), !supported)}
      {hint && <p className="text-[11px] text-gray-500 leading-snug">{hint}</p>}
      {row(t('Analiz bitince ses çal'), Volume2, sound, toggleSound)}
      {sound && isMuted && (
        <p className="text-[11px] text-amber-300/90 leading-snug">{t('Site sesi kapalı; uyarı sesi için sesi aç (M).')}</p>
      )}
    </div>
  );
};
