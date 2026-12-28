import React, { useRef, useState } from 'react';
import { Download, Trash2, Upload, UserRound, X } from 'lucide-react';
import { LEARN_MODULES } from '../../data/curriculum';
import { loadLearnProgress } from '../../lib/learn';
import { loadProgress } from '../../lib/puzzles';
import {
  createBackup,
  loadNickname,
  MAX_BACKUP_BYTES,
  MAX_NICKNAME,
  restoreBackup,
  saveNickname,
} from '../../lib/localProfile';
import { clearAll, setRemember, useRemember } from '../../lib/deviceStorage';
import { useEscapeToClose } from '../../lib/useEscapeToClose';
import { msg, t } from '../../i18n';

interface ProfileModalProps {
  onClose: () => void;
  onOpenPrivacy: () => void;
}

type Notice = { text: string; error?: boolean };
/** Geri alınamayan işlemler önce onay ister. */
type Pending = { kind: 'delete' } | { kind: 'restore'; text: string };

const STORAGE_ERROR = msg('Tarayıcın kayda izin vermiyor. Gizli sekmede olabilirsin.');
const BUTTON =
  'min-h-11 px-4 flex items-center justify-center gap-2 rounded-xl border border-chess-border bg-chess-surface hover:bg-chess-cardHover text-sm font-semibold text-gray-200 cursor-pointer transition-colors';

/** Açıkken çizilir; böylece her açılışta kayıtlar yeniden okunur. */
export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose, onOpenPrivacy }) => {
  const [name, setName] = useState(loadNickname);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [learned] = useState(loadLearnProgress);
  const [puzzles] = useState(loadProgress);
  const fileInput = useRef<HTMLInputElement>(null);
  const remember = useRemember() === 'yes';
  useEscapeToClose(true, onClose);

  const lessons = LEARN_MODULES.flatMap((m) => m.lessons);
  const stats = [
    { label: t('Biten ders'), value: `${lessons.filter((l) => learned.has(l.id)).length}/${lessons.length}` },
    { label: t('Bulmaca puanı'), value: puzzles.rating },
    { label: t('Çözülen bulmaca'), value: puzzles.solved },
  ];

  const submitName = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = saveNickname(name);
    if (ok) setName(loadNickname());
    const saved = remember ? t('Kaydedildi.') : t('Tamam. “Bu cihazda hatırla” kapalı olduğu için sayfa kapanınca silinecek.');
    setNotice(ok ? { text: saved } : { text: t(STORAGE_ERROR), error: true });
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([createBackup()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `chess-review-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setNotice({ text: t('Yedek dosyası indirildi. Öteki cihazda “Yedeği yükle” ile açabilirsin.') });
  };

  const chooseFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = file.size <= MAX_BACKUP_BYTES ? await file.text().catch(() => '') : '';
    setNotice(null);
    setPending({ kind: 'restore', text });
  };

  const confirm = () => {
    if (!pending) return;
    const ok = pending.kind === 'delete' ? clearAll() : restoreBackup(pending.text);
    setPending(null);
    // Açık ekranlar eski kayıtları bellekte tutar; sayfa yeniden açılınca hepsi yenisini okur.
    if (ok) window.location.reload();
    else {
      setNotice({
        text: pending.kind === 'delete' ? t(STORAGE_ERROR) : t('Bu dosya bir Chess Review yedeği değil. Kayıtların değişmedi.'),
        error: true,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-chess-card border border-chess-border shadow-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start gap-3">
          <UserRound className="w-10 h-10 p-2.5 shrink-0 rounded-xl bg-chess-accent/15 text-chess-accent" />
          <div className="min-w-0 flex-1">
            <h2 id="profile-title" className="text-lg font-bold text-white">{t('Profilim')}</h2>
            <p className="text-xs text-gray-400 leading-relaxed">
              {t('Üyelik yok. Bilgilerin yalnızca bu tarayıcıda durur, bize gönderilmez.')}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('Kapat')} className="p-2.5 -m-1 rounded-xl text-gray-400 hover:text-white hover:bg-chess-surface cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-chess-surface border border-chess-border cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setNotice(setRemember(e.target.checked) ? null : { text: t(STORAGE_ERROR), error: true })}
            className="mt-0.5 w-5 h-5 shrink-0 accent-chess-accent cursor-pointer"
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-white">{t('Bu cihazda hatırla')}</span>
            <span className="block text-xs text-gray-400 leading-relaxed">
              {t('Kapatırsan kayıtların tarayıcıdan silinir, ilerlemen yalnızca bu sayfa açık kaldıkça durur.')}
            </span>
          </span>
        </label>

        <form onSubmit={submitName} className="space-y-1.5">
          <label htmlFor="profile-name" className="block text-xs font-semibold text-gray-300">
            {t('Takma ad')} <span className="font-normal text-gray-400">{t('(isteğe bağlı)')}</span>
          </label>
          <div className="flex gap-2">
            <input
              id="profile-name"
              value={name}
              maxLength={MAX_NICKNAME}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              className="min-w-0 flex-1 min-h-11 px-3 rounded-xl bg-chess-surface border border-chess-border focus:border-chess-accent outline-none text-base sm:text-sm text-white"
            />
            <button type="submit" className="min-h-11 px-4 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark text-sm font-bold cursor-pointer">
              {t('Kaydet')}
            </button>
          </div>
        </form>

        <dl className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end p-2 sm:p-3 rounded-xl bg-chess-surface border border-chess-border">
              <dt className="text-[11px] text-gray-400 leading-snug">{s.label}</dt>
              <dd className="text-lg font-bold text-white tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>

        <div className="space-y-2">
          <p className="text-xs text-gray-400 leading-relaxed">
            {t('Tarayıcı verilerini temizlersen ilerlemen de silinir; bazı tarayıcılar uzun süre girilmeyen sitelerin kayıtlarını kendiliğinden siler. Kaybetmemek ya da başka cihaza taşımak için yedek al.')}
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            <button type="button" onClick={download} className={BUTTON}>
              <Download className="w-4 h-4 text-chess-accent" /> {t('Yedeği indir')}
            </button>
            <button type="button" onClick={() => fileInput.current?.click()} className={BUTTON}>
              <Upload className="w-4 h-4 text-chess-accent" /> {t('Yedeği yükle')}
            </button>
          </div>
          <input ref={fileInput} type="file" accept=".json,application/json" onChange={chooseFile} className="hidden" aria-label={t('Yedeği yükle')} />
        </div>

        {pending ? (
          <div role="alertdialog" aria-labelledby="profile-confirm" className="p-4 rounded-xl bg-red-500/10 border border-red-500/40 space-y-3">
            <p id="profile-confirm" className="text-sm text-red-100 leading-relaxed">
              {pending.kind === 'delete'
                ? t('Takma adın, ders ve bulmaca ilerlemen, arama geçmişin ve ayarların bu tarayıcıdan silinecek. Bu işlem geri alınamaz.')
                : t('Yedekteki ilerleme, bu cihazdaki ilerlemenin yerine geçecek ve bu cihazda hatırlanacak.')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPending(null)} className={BUTTON}>{t('Vazgeç')}</button>
              <button type="button" onClick={confirm} className="min-h-11 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold cursor-pointer">
                {pending.kind === 'delete' ? t('Evet, sil') : t('Evet, yükle')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setPending({ kind: 'delete' });
            }}
            className="w-full min-h-11 flex items-center justify-center gap-2 rounded-xl border border-red-500/40 text-red-300 hover:bg-red-500/10 text-sm font-semibold cursor-pointer"
          >
            <Trash2 className="w-4 h-4" /> {t('Verilerimi sil')}
          </button>
        )}

        <p role="status" className={`text-sm empty:hidden ${notice?.error ? 'text-red-300' : 'text-chess-accent'}`}>{notice?.text}</p>

        <button type="button" onClick={onOpenPrivacy} className="min-h-11 text-xs text-gray-400 hover:text-white underline cursor-pointer">
          {t('Gizlilik ve aydınlatma metni')}
        </button>
      </div>
    </div>
  );
};
