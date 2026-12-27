import React, { useState } from 'react';
import { 
  X, 
  MessageSquareHeart, 
  Send, 
  CheckCircle2, 
  Sparkles, 
  Bug, 
  Lightbulb, 
  HeartHandshake,
  Loader2
} from 'lucide-react';
import { useEscapeToClose } from '../../lib/useEscapeToClose';
import { GithubIcon } from './GithubIcon';
import { t, rich } from '../../i18n';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}



export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [feedbackType, setFeedbackType] = useState<'suggestion' | 'bug' | 'praise' | 'other'>('suggestion');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleClose = () => {
    setSubmitted(false);
    setIsSending(false);
    setMessage('');
    setName('');
    setEmail('');
    setEmailError(null);
    setFormError(null);
    onClose();
  };
  // Yanlışlıkla basılan Escape yazılan mesajı silmesin.
  useEscapeToClose(isOpen, submitted ? handleClose : onClose);

  if (!isOpen) return null;

  const validateEmail = (val: string): boolean => {
    const trimmed = val.trim();
    if (!trimmed) {
      setEmailError(null);
      return true;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailError(t('Lütfen geçerli bir e-posta adresi giriniz (örn: isim@mail.com).'));
      return false;
    }
    setEmailError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Bot trap: if honeypot is filled, simulate success without dispatching
    if (honeypot) {
      console.warn('Honeypot tetiklendi (bot koruması), gönderim atlandı.');
      setSubmitted(true);
      return;
    }

    if (!message.trim() || isSending) return;

    if (!validateEmail(email)) {
      return;
    }

    // Rate limiting / cooldown (1 feedback per 30 seconds per browser)
    try {
      const lastSent = Number(localStorage.getItem('chess_review_feedback_last_sent') || 0);
      const now = Date.now();
      if (now - lastSent < 30000) {
        const remainingSec = Math.ceil((30000 - (now - lastSent)) / 1000);
        setFormError(t('Spam koruması: Lütfen {remainingSec} saniye sonra tekrar deneyin.', { remainingSec }));
        return;
      }
    } catch {
      // Ignore storage errors
    }

    setIsSending(true);

    const trimmedName = name.trim().slice(0, 80);
    const trimmedEmail = email.trim().slice(0, 120);
    const trimmedMessage = message.trim().slice(0, 1500);

    // Webhook URL yalnızca sunucuda (DISCORD_WEBHOOK_URL) tutulur; tarayıcıda kişisel veri saklanmaz.
    let delivered = false;

    try {
      const apiResponse = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: feedbackType,
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
        }),
      });

      delivered = apiResponse.ok;
    } catch {
      // Serverless route not available (e.g. Vite dev server without vercel CLI)
    }

    setIsSending(false);
    if (!delivered) {
      setFormError(t('Mesajınız iletilemedi. Lütfen biraz sonra tekrar deneyin veya GitHub üzerinden issue açın.'));
      return;
    }

    try {
      localStorage.setItem('chess_review_feedback_last_sent', String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    setSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-lg bg-chess-card border border-chess-border rounded-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col text-gray-100"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
      >
        {/* Top gradient highlight banner */}
        <div className="h-1.5 w-full bg-gradient-to-r from-chess-accent via-emerald-400 to-cyan-400 shrink-0" />

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-chess-surface border border-transparent hover:border-chess-border transition-colors cursor-pointer z-10"
          aria-label={t('Kapat')}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-5 sm:p-7 overflow-y-auto flex-1">
          {!submitted ? (
            <>
              {/* Modal Header */}
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-chess-accent/15 border border-chess-accent/30 flex items-center justify-center text-chess-accent shrink-0 shadow-inner">
                  <MessageSquareHeart className="w-6 h-6" />
                </div>
                <div>
                  <h3 id="feedback-title" className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                    {t('Görüş ve Önerileriniz')}
                    <span className="hidden sm:inline text-[11px] px-2 py-0.5 rounded-full bg-chess-accent/20 text-chess-accent font-bold uppercase tracking-wider">
                      {t('Geri Bildirim')}
                    </span>
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {t('Chess Review deneyiminizi geliştirmemiz için düşünceleriniz çok kıymetli!')}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 mt-5">
                {/* Honeypot field (hidden from genuine users, traps automated bots) */}
                <input
                  type="text"
                  name="website_feedback_hp"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="opacity-0 absolute -z-50 h-0 w-0 pointer-events-none"
                  aria-hidden="true"
                />

                {/* Type Selection */}
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-2">
                    {t('Geri Bildirim Türü')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setFeedbackType('suggestion')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border font-medium transition-colors cursor-pointer ${
                        feedbackType === 'suggestion'
                          ? 'bg-chess-accent/20 border-chess-accent text-chess-accent font-bold shadow-sm'
                          : 'bg-chess-surface border-chess-border text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>{t('Öneri')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFeedbackType('bug')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border font-medium transition-colors cursor-pointer ${
                        feedbackType === 'bug'
                          ? 'bg-red-500/20 border-red-500 text-red-400 font-bold shadow-sm'
                          : 'bg-chess-surface border-chess-border text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <Bug className="w-3.5 h-3.5" />
                      <span>{t('Hata|bildirim')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFeedbackType('praise')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border font-medium transition-colors cursor-pointer ${
                        feedbackType === 'praise'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 font-bold shadow-sm'
                          : 'bg-chess-surface border-chess-border text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('Beğeni')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFeedbackType('other')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border font-medium transition-colors cursor-pointer ${
                        feedbackType === 'other'
                          ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400 font-bold shadow-sm'
                          : 'bg-chess-surface border-chess-border text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <HeartHandshake className="w-3.5 h-3.5" />
                      <span>{t('Diğer')}</span>
                    </button>
                  </div>
                </div>

                {/* Message Input */}
                <div>
                  <label htmlFor="feedback-message" className="block text-xs font-semibold text-gray-300 mb-1.5">
                    {t('Mesajınız veya Öneriniz')} <span className="text-chess-accent">*</span>
                  </label>
                  <textarea
                    id="feedback-message"
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t('Deneyiminizi, görmek istediğiniz özellikleri veya karşılaştığınız durumları yazabilirsiniz...')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-chess-surface border border-chess-border text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-chess-accent focus:ring-1 focus:ring-chess-accent transition-colors resize-none"
                  />
                </div>

                {/* Contact Section: 1. Name & 2. Email (both optional) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="feedback-name" className="block text-xs font-semibold text-gray-300 mb-1.5">
                      {t('İsim / Kullanıcı Adı')} <span className="text-gray-500 font-normal">{t('(opsiyonel)')}</span>
                    </label>
                    <input
                      id="feedback-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('Örn: Ahmet veya Chess.com nicki')}
                      className="w-full px-3.5 py-2 rounded-xl bg-chess-surface border border-chess-border text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-chess-accent focus:ring-1 focus:ring-chess-accent transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="feedback-email" className="block text-xs font-semibold text-gray-300 mb-1.5">
                      {t('E-posta Adresi')} <span className="text-gray-500 font-normal">{t('(opsiyonel)')}</span>
                    </label>
                    <input
                      id="feedback-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) validateEmail(e.target.value);
                      }}
                      onBlur={(e) => validateEmail(e.target.value)}
                      placeholder={t('ornek@mail.com')}
                      className={`w-full px-3.5 py-2 rounded-xl bg-chess-surface border text-xs text-gray-100 placeholder-gray-500 focus:outline-none transition-colors ${
                        emailError 
                          ? 'border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500/50' 
                          : 'border-chess-border focus:border-chess-accent focus:ring-1 focus:ring-chess-accent'
                      }`}
                    />
                    {emailError && (
                      <p className="text-[11px] text-red-400 mt-1 font-medium animate-in fade-in">
                        {emailError}
                      </p>
                    )}
                  </div>
                </div>

                {/* Developer note */}
                <div className="p-3 rounded-xl bg-chess-surface/70 border border-chess-border/60 text-[11px] text-gray-400 leading-relaxed flex items-center gap-2">
                  <span>
                    {rich('Geri bildirimler doğrudan geliştirici {dev} tarafından incelenmektedir. Yazdığınız mesaj, isim ve e-posta Discord üzerinden geliştiriciye iletilir.', {
                    dev: <strong className="text-gray-200">DevErennn</strong>,
                  })}
                  </span>
                </div>

                {formError && (
                  <div role="alert" className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[12px] text-amber-300 flex items-center gap-2">
                    <span>{formError}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center justify-between gap-3 pt-2">
                  <a
                    href="https://github.com/DevErennn/chess-analysis-site/issues"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors"
                  >
                    <GithubIcon className="w-3.5 h-3.5" />
                    <span>{t('GitHub\'da Issue Aç')}</span>
                  </a>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-4 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {t('Daha Sonra')}
                    </button>
                    <button
                      type="submit"
                      disabled={!message.trim() || isSending}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-chess-accent hover:bg-chess-accent/90 text-chess-dark text-xs font-bold transition-all shadow-md shadow-chess-accent/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isSending ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{t('İletiliyor...')}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>{t('Gönder')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </>
          ) : (
            /* Success confirmation screen */
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-lg">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-xl font-black text-white">{t('Görüşünüz İletildi!')}</h4>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 mt-2 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  <span>{t('Geliştiriciye ulaştırıldı')}</span>
                </div>
                <p className="text-xs text-gray-300 max-w-sm mx-auto mt-2 leading-relaxed">
                  {t('Değerli görüş ve önerileriniz için çok teşekkür ederim. Mesajınızı inceleyeceğim.')}
                </p>
              </div>

              <div className="pt-4 flex items-center justify-center gap-3">
                <a
                  href="https://github.com/DevErennn/chess-analysis-site"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-xs font-semibold text-gray-200 transition-colors"
                >
                  <GithubIcon className="w-4 h-4 text-chess-accent" />
                  <span>{t('GitHub Projesi')}</span>
                </a>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2 rounded-xl bg-chess-accent hover:bg-chess-accent/90 text-chess-dark text-xs font-bold transition-colors cursor-pointer"
                >
                  {t('Tamamdır')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
