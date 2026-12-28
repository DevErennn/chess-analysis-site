import React from 'react';
import { Code2, Sparkles, MessageSquareHeart, Heart } from 'lucide-react';
import { GithubIcon } from './GithubIcon';
import { ISSUES_URL } from '../../lib/siteInfo';
import { t } from '../../i18n';

interface DevelopersSectionProps {
  onOpenPrivacy: () => void;
}

export const DevelopersSection: React.FC<DevelopersSectionProps> = ({ 
  onOpenPrivacy
}) => {
  return (
    <section className="w-full mt-16 pt-10 border-t border-chess-border/60">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center mb-8">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-chess-accent/10 border border-chess-accent/30 text-chess-accent text-xs font-semibold">
              <Code2 className="w-3.5 h-3.5" />
              <span>{t('Açık Kaynak & Bağımsız Geliştirme')}</span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-red-500/15 border border-red-500/35 text-red-100 text-xs font-bold shadow-sm">
              <img 
                src="/turkish.png" 
                alt={t('Türk Bayrağı')} 
                className="w-4 h-4 object-contain rounded-full shadow-sm" 
              />
              <span>{t('Türkiye’de Geliştirildi')}</span>
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            {t('Geliştirici')}
          </h2>
          <p className="text-xs text-gray-400 mt-1 max-w-lg mx-auto">
            {t('Chess Review platformunun arkasındaki geliştirici.')}
          </p>
        </div>

        {/* Developer Card */}
        <div className="max-w-sm mx-auto">
          <div className="relative group p-4 sm:p-5 rounded-2xl bg-chess-surface/70 hover:bg-chess-card border border-chess-border hover:border-chess-accent/50 transition-all duration-300 shadow-lg">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-chess-accent to-emerald-500 flex items-center justify-center text-chess-dark font-black text-sm shadow-md shrink-0 group-hover:scale-105 transition-transform">
                DE
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm sm:text-base text-white tracking-tight truncate">
                    DevErennn
                  </h3>
                  <span className="text-[11px] px-1.5 py-0.2 rounded bg-chess-accent/20 text-chess-accent font-bold uppercase tracking-wide">
                    Dev
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  {t('Full-Stack Geliştirici & Satranç Algoritmaları')}
                </p>
              </div>
            </div>
            
            <div className="mt-4 pt-3 border-t border-chess-border/50 flex items-center justify-between text-xs">
              <span className="text-[11px] text-gray-500 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-chess-accent" />
                {t('Motor Mimarisi')}
              </span>
              <a
                href="https://github.com/DevErennn/chess-analysis-site"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors font-medium text-xs min-h-11 px-2 -mx-2"
              >
                <GithubIcon className="w-3.5 h-3.5" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">{t('Projeye katkıları için Onur’a teşekkürler.')}</p>

        {/* Quick Feedback & Repository CTA Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
          <a
            href={ISSUES_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-11 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-gray-200 hover:text-white transition-colors shadow-sm"
          >
            <MessageSquareHeart className="w-4 h-4 text-chess-accent" />
            <span>{t('GitHub’da görüş yaz')}</span>
          </a>

          <a
            href="https://github.com/DevErennn/chess-analysis-site"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-11 rounded-xl bg-chess-card hover:bg-chess-cardHover border border-chess-border text-gray-200 hover:text-white transition-colors"
          >
            <GithubIcon className="w-4 h-4 text-gray-300" />
            <span>{t('GitHub Proje Deposu')}</span>
          </a>
        </div>

        {/* Bottom copyright notice */}
        <div className="mt-8 pt-4 border-t border-chess-border/40 text-center text-[11px] text-gray-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span>{t('Satranç tutkunları için sevgiyle geliştirildi')}</span>
            <Heart className="w-3 h-3 text-red-500 fill-red-500 inline" />
          </div>
          <div>
            <span>
              © 2026 Chess Review ·{' '}
              <button type="button" onClick={onOpenPrivacy} className="underline hover:text-gray-300 cursor-pointer min-h-11">
                {t('Gizlilik ve kullanım koşulları')}
              </button>{' '}
              ·{' '}
              <a
                href="https://github.com/DevErennn/chess-analysis-site/blob/main/LICENSE"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-gray-300"
              >
                {t('MIT Lisansı')}
              </a>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
