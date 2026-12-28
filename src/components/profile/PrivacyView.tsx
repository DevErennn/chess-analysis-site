import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { CONTACT_EMAIL, ISSUES_URL } from '../../lib/siteInfo';
import { msg, t } from '../../i18n';

interface PrivacyViewProps {
  onBack: () => void;
}

/** Sitenin gerçekte yaptığını anlatır: bir kayıt ya da dış bağlantı eklenirse bu metin de güncellenmelidir. */
const SECTIONS: Array<{ title: string; body?: string; items?: string[] }> = [
  {
    title: msg('Kısaca'),
    body: msg('Chess Review’da üyelik ve kullanıcı veritabanı yok. Reklam, izleme ya da ziyaretçi ölçümü yapılmaz, çerez kullanılmaz. İlerlemen yalnızca kendi tarayıcında durur; site onu bize göndermez.'),
  },
  {
    title: msg('Tarayıcında tutulanlar'),
    body: msg('İlk girişte sorarız. “Evet, hatırla” demeden bu kayıtlar tarayıcına yazılmaz; “Hayır” dersen yalnızca bu yanıtın saklanır. Kararını “Profilim” penceresinden istediğin an değiştirebilirsin. Evet dersen, seni ve kaldığın yeri hatırlamak için şunlar tarayıcının yerel depolama alanında tutulur:'),
    items: [
      msg('Yazdıysan takma adın'),
      msg('Tamamladığın dersler'),
      msg('Bulmaca puanın, istatistiklerin ve gördüğün bulmacalar'),
      msg('Chess.com ve Lichess aramalarında yazdığın son kullanıcı adları'),
      msg('Dil, ses, son açık sekme ve karşılama penceresi tercihlerin'),
    ],
  },
  {
    title: msg('Ne kadar kalır, nasıl silinir?'),
    body: msg('Kayıtlar sen silene ya da tarayıcın temizleyene kadar kalır. Hepsini “Profilim” penceresindeki “Verilerimi sil” düğmesiyle tek seferde silebilirsin. İndirdiğin yedek dosyası senin cihazındadır; arama geçmişini içermez.'),
  },
  {
    title: msg('Siteyi kullanırken bağlanılan hizmetler'),
    body: msg('İnternette her bağlantı gibi, aşağıdaki hizmetler IP adresini ve tarayıcı bilgilerini görür. Sunucuları yurt dışında olabilir ve kendi gizlilik kuralları geçerlidir:'),
    items: [
      msg('Vercel: siteyi barındırır. Sitenin çalışması ve güvenliği için teknik erişim kayıtları tutabilir.'),
      msg('Chess.com ve Lichess: maç aradığında yazdığın kullanıcı adı, tarayıcından doğrudan ilgili siteye gider ve o site IP adresini görür. Lichess’e yalnızca sen arama yaptığında bağlanılır. Chess.com sekmesi yeniden açıldığında son aradığın ad kendiliğinden bir daha sorulur.'),
      msg('Analiz, bilgisayara karşı oyun ve bulmacalar tarayıcında çalışır; maçların ve hamlelerin bir sunucuya gönderilmez.'),
      msg('GitHub ve WhatsApp: yalnızca bağlantılarına ya da paylaş düğmesine bastığında açılır.'),
    ],
  },
  {
    title: msg('Görüş bildirmek'),
    body: msg('Sitede görüş formu yok. Görüşler GitHub üzerinden alınır; orada yazdıkların herkese açıktır, bu yüzden kişisel bilgi yazma.'),
  },
  {
    title: msg('Sorumlu, amaç ve hukuki sebep'),
    body: msg('Sitenin geliştiricisi ve veri sorumlusu Eren UÇAR’dır (GitHub: DevErennn). Barındırma sırasında işlenen IP adresi ve erişim bilgileri otomatik yolla toplanır. Amaç siteyi sunmak ve güvenliğini sağlamaktır; hukuki sebep 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 5. maddesindeki meşru menfaattir.'),
  },
  {
    title: msg('Hakların'),
    body: msg('KVKK’nın 11. maddesine göre verilerinin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltilmesini ya da silinmesini isteme ve işlemeye itiraz etme hakkın var. Tarayıcındaki kayıtları biz göremediğimiz için onları yalnızca sen silebilirsin. Diğer istekler için {email} adresine yazabilirsin; başvurun en geç 30 gün içinde yanıtlanır. Sonuç alamazsan Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin.'),
  },
];

export const PrivacyView: React.FC<PrivacyViewProps> = ({ onBack }) => (
  <main className="max-w-2xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
    <button
      type="button"
      onClick={onBack}
      className="min-h-11 px-4 inline-flex items-center gap-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-sm font-semibold text-gray-200 cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" /> {t('Ana Sayfa')}
    </button>
    <h1 className="mt-6 text-2xl sm:text-3xl font-black text-white tracking-tight">{t('Gizlilik ve aydınlatma metni')}</h1>
    <p className="mt-2 text-xs text-gray-400">{t('Son güncelleme: {date}', { date: '28.12.2026' })}</p>
    {SECTIONS.map((s) => (
      <section key={s.title} className="mt-7 space-y-2.5 text-sm text-gray-300 leading-relaxed">
        <h2 className="text-base font-bold text-white">{t(s.title)}</h2>
        {s.body && <p>{t(s.body, { email: CONTACT_EMAIL })}</p>}
        {s.items && (
          <ul className="list-disc pl-5 space-y-1.5 marker:text-chess-accent">
            {s.items.map((item) => (
              <li key={item}>{t(item)}</li>
            ))}
          </ul>
        )}
      </section>
    ))}
    <a href={`mailto:${CONTACT_EMAIL}`} className="mt-6 flex items-center min-h-11 text-sm text-chess-accent underline break-all">
      {CONTACT_EMAIL}
    </a>
    <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 text-sm text-chess-accent underline">
      {t('GitHub’da görüş yaz')}
    </a>
  </main>
);
