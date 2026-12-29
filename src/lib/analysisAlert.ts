import { t } from '../i18n';
import { getItem, setItem } from './deviceStorage';
import { playAnalysisCompleteSound } from './soundEffects';

/** Analiz bitince verilen uyarılar: masaüstü bildirimi (izin ister) ve sekmeden çalınan ses. */
const NOTIFY_KEY = 'chess_analysis_notify';
const NOTIFY_SOUND_KEY = 'chess_analysis_notify_sound';

/** Android tarayıcıları sayfadan `new Notification()` çağrısına izin vermez. */
export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && !/Android/i.test(navigator.userAgent);
}

export const notificationsBlocked = (): boolean =>
  notificationsSupported() && Notification.permission === 'denied';

/** İzin sonradan geri alınmışsa kapalı sayılır. */
export const isNotifyEnabled = (): boolean =>
  notificationsSupported() && Notification.permission === 'granted' && getItem(NOTIFY_KEY) === 'true';

/** Açarken gerekirse izin ister; ayarın son hâlini döndürür. */
export async function setNotifyEnabled(on: boolean): Promise<boolean> {
  if (on && notificationsSupported() && Notification.permission === 'default') {
    await Notification.requestPermission();
  }
  setItem(NOTIFY_KEY, on && notificationsSupported() && Notification.permission === 'granted' ? 'true' : 'false');
  return isNotifyEnabled();
}

/** Ses, kullanıcı kapatmadıkça açıktır; sitenin genel ses düğmesi kapalıysa yine çalmaz. */
export const isNotifySoundEnabled = (): boolean => getItem(NOTIFY_SOUND_KEY) !== 'false';

export const setNotifySoundEnabled = (on: boolean): void => {
  setItem(NOTIFY_SOUND_KEY, on ? 'true' : 'false');
};

/** Bildirim yalnızca kullanıcı başka sekmede ya da penceredeyken gösterilir. */
export function announceAnalysisComplete(white: string, black: string): void {
  if (isNotifySoundEnabled()) playAnalysisCompleteSound();
  if (!isNotifyEnabled() || (!document.hidden && document.hasFocus())) return;
  try {
    const notification = new Notification(t('Analiz tamamlandı'), {
      body: t('{white} – {black}: sonuçlar hazır.', { white, black }),
      icon: '/mini-logo.png',
      tag: 'analysis-complete',
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    /* tarayıcı bildirimi göstermedi; ses yine de çalındı */
  }
}
