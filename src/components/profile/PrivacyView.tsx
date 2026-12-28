import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { CONTACT_EMAIL, ISSUES_URL } from '../../lib/siteInfo';
import { msg, t } from '../../i18n';

interface PrivacyViewProps {
  onBack: () => void;
}

interface LegalSection {
  title: string;
  body?: string[];
  items?: string[];
  after?: string[];
}

/**
 * Sitenin gerçekte yaptığını anlatır: bir kayıt ya da dış bağlantı eklenirse bu metin ve UPDATED de güncellenmelidir.
 * Aydınlatma metni ile kullanım koşulları ayrı bölümlerdir; biri bilgilendirme, diğeri kuraldır.
 */
const UPDATED = '28.12.2026';
const PARTS: Array<{ title: string; sections: LegalSection[] }> = [
  {
    title: msg('Bölüm 1: Gizlilik ve aydınlatma metni'),
    sections: [
      {
        title: msg('Kısaca'),
        body: [
          msg('Chess Review’da üyelik ve kullanıcı veritabanı yok. Reklam, izleme ya da ziyaretçi ölçümü yapılmaz, çerez kullanılmaz. İlerlemen yalnızca kendi tarayıcında durur; site onu bize göndermez.'),
        ],
      },
      {
        title: msg('Veri sorumlusu ve iletişim'),
        body: [
          msg('Veri sorumlusu, siteyi kişisel bir proje olarak geliştiren Eren UÇAR’dır (GitHub: DevErennn). İletişim adresi: {email}. Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesindeki aydınlatma yükümlülüğü için hazırlanmıştır.'),
        ],
      },
      {
        title: msg('Hangi veriler, neden ve hangi hukuki sebeple işlenir?'),
        items: [
          msg('Erişim bilgileri: IP adresin, tarayıcı ve cihaz bilgin, istek zamanı ve açılan adres. Siteyi açtığında barındırma hizmeti bunları otomatik yolla işler. Amaç siteyi sunmak ve güvenliğini sağlamaktır. Hukuki sebep: meşru menfaat (KVKK m. 5/2-f).'),
          msg('E-posta yazışması: bize yazarsan e-posta adresin, adın ve mesajın. Amaç sana cevap vermek ve başvurunu sonuçlandırmaktır. Hukuki sebep: hukuki yükümlülük ve meşru menfaat (KVKK m. 5/2-ç ve f).'),
          msg('GitHub görüşleri: GitHub’da yazarsan kullanıcı adın ve yazdıkların herkese açık olur. Amaç görüşünü değerlendirmektir. Hukuki sebep: verinin senin tarafından herkese açılması ve meşru menfaat (KVKK m. 5/2-d ve f).'),
          msg('Tarayıcı kayıtları: aşağıda sayılan kayıtlar yalnızca iznin varsa ve yalnızca senin cihazında tutulur, bize ulaşmaz.'),
        ],
      },
      {
        title: msg('Toplamadıklarımız'),
        items: [
          msg('Kimlik numarası, telefon, adres, şifre ya da ödeme bilgisi istemeyiz.'),
          msg('Konum, kamera ya da mikrofon izni istemeyiz.'),
          msg('Reklam profili çıkarmaz, seni başka sitelerde izlemeyiz.'),
          msg('Hakkında otomatik karar vermeyiz; bulmaca puanın yalnızca tarayıcında hesaplanır.'),
          msg('Analiz, bilgisayara karşı oyun ve bulmacalar tarayıcında çalışır; maçların ve hamlelerin bir sunucuya gönderilmez.'),
        ],
      },
      {
        title: msg('Tarayıcında tutulanlar'),
        body: [
          msg('İlk girişte sorarız. “Evet, hatırla” demeden bu kayıtlar tarayıcına yazılmaz; “Hayır” dersen yalnızca bu yanıtın saklanır. Kararını “Profilim” penceresinden istediğin an değiştirebilirsin. Evet dersen, seni ve kaldığın yeri hatırlamak için şunlar tarayıcının yerel depolama alanında tutulur:'),
        ],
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
        body: [
          msg('Kayıtlar sen silene ya da tarayıcın temizleyene kadar kalır. Hepsini “Profilim” penceresindeki “Verilerimi sil” düğmesiyle tek seferde silebilirsin. İndirdiğin yedek dosyası senin cihazındadır; arama geçmişini içermez.'),
        ],
        items: [
          msg('Erişim bilgileri: barındırma hizmetinin kendi saklama süreleri geçerlidir. Biz ayrıca kopyasını almayız.'),
          msg('E-posta yazışması: konu kapandıktan sonra en geç 1 yıl içinde silinir. Bir uyuşmazlık ya da yasal zorunluluk varsa o sona erene kadar saklanabilir.'),
          msg('GitHub görüşleri: GitHub’da silinene kadar kalır.'),
        ],
      },
      {
        title: msg('Kimlerle paylaşılır, yurt dışına gider mi?'),
        body: [
          msg('İnternette her bağlantı gibi, aşağıdaki hizmetler IP adresini ve tarayıcı bilgilerini görür. Sunucuları yurt dışında olabilir ve kendi gizlilik kuralları geçerlidir:'),
        ],
        items: [
          msg('Vercel: siteyi barındırır. Sitenin çalışması ve güvenliği için teknik erişim kayıtları tutabilir.'),
          msg('Chess.com ve Lichess: maç aradığında yazdığın kullanıcı adı, tarayıcından doğrudan ilgili siteye gider ve o site IP adresini görür. Lichess’e yalnızca sen arama yaptığında bağlanılır. Chess.com sekmesi yeniden açıldığında son aradığın ad kendiliğinden bir daha sorulur.'),
          msg('GitHub ve WhatsApp: yalnızca bağlantılarına ya da paylaş düğmesine bastığında açılır.'),
          msg('Proton Mail: bize gönderdiğin e-postaları barındırır.'),
        ],
        after: [
          msg('Vercel ve GitHub ABD, Proton İsviçre merkezlidir. Bu yüzden IP adresin ve bize yazdıkların Türkiye dışında işlenebilir. Verilerini satmayız, reklam için paylaşmayız. Yetkili makamların hukuka uygun talepleri dışında başka kimseye vermeyiz.'),
        ],
      },
      {
        title: msg('Aranan kullanıcı adları'),
        body: [
          msg('Maç araması, Chess.com ve Lichess’in herkese açtığı maçları gösterir. Bu maçlar doğrudan tarayıcına gelir, bizde kopyası olmaz. Bir hesabın o sitelerde görünmesini istemiyorsan ayarını ilgili siteden değiştirmelisin.'),
        ],
      },
      {
        title: msg('Güvenlik'),
        body: [
          msg('Site şifreli bağlantıyla (HTTPS) açılır ve tarayıcının yalnızca bu metinde sayılan sitelerden veri almasına izin verir. Yine de internette hiçbir yöntem tam güvenlik sağlamaz. Ortak bir cihaz kullanıyorsan “Bu cihazda hatırla” ayarını kapalı tut.'),
        ],
      },
      {
        title: msg('Çocuklar'),
        body: [
          msg('Site her yaşa uygundur ve kimseden yaş ya da kişisel bilgi istemez. 18 yaşından küçüksen bize e-posta yazmadan veya GitHub’da paylaşım yapmadan önce anne, baba ya da vasinden izin al.'),
        ],
      },
      {
        title: msg('Hakların'),
        body: [
          msg('KVKK’nın 11. maddesine göre şu haklara sahipsin:'),
        ],
        items: [
          msg('verilerinin işlenip işlenmediğini öğrenme ve işlendiyse bilgi isteme'),
          msg('işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme'),
          msg('yurt içinde veya yurt dışında kimlere aktarıldığını bilme'),
          msg('eksik ya da yanlış verinin düzeltilmesini isteme'),
          msg('yasadaki koşullar çerçevesinde silinmesini ya da yok edilmesini isteme'),
          msg('düzeltme ve silmenin, verinin aktarıldığı kişilere bildirilmesini isteme'),
          msg('yalnızca otomatik analizle aleyhine çıkan bir sonuca itiraz etme'),
          msg('hukuka aykırı işleme yüzünden zarara uğrarsan zararın giderilmesini isteme'),
        ],
      },
      {
        title: msg('Nasıl başvurursun?'),
        body: [
          msg('{email} adresine adını, ne istediğini ve sana cevap verebileceğimiz bir adresi yaz. T.C. kimlik numaranı ya da kimlik fotoğrafını gönderme; kimliğini doğrulamamız gerekirse ayrıca sorarız. Başvurun ücretsizdir ve en geç 30 gün içinde yanıtlanır. Cevap gelmezse ya da yeterli bulmazsan Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin. Tarayıcındaki kayıtları biz göremeyiz; onları yalnızca sen silebilirsin.'),
          msg('Başvuruları adil ve güvenli yanıtlamak için şu kurallar geçerlidir:'),
        ],
        items: [
          msg('Adın ya da ne istediğin anlaşılmıyorsa önce eksik bilgiyi isteriz.'),
          msg('Aynı kişinin aynı içerikli başvurularını tek cevapla yanıtlayabiliriz.'),
          msg('Gerçek bir talep içermeyen otomatik ya da toplu gönderimleri ayrı ayrı yanıtlamayabiliriz; bunların kayıtlarını kanıt olarak saklayabiliriz.'),
          msg('Başvuranın kim olduğunu doğrulayamazsak kişisel veri paylaşmayız; nedenini açıklarız.'),
        ],
        after: [
          msg('Bu kurallar gerçek bir başvurunun cevapsız bırakılacağı anlamına gelmez.'),
        ],
      },
      {
        title: msg('Bu metin değişirse'),
        body: [
          msg('Site değişince bu metni de güncelleriz; sayfanın başındaki tarih son güncellemeyi gösterir. Yeni bir veri türü toplamaya başlarsak bunu önce burada açıklarız.'),
        ],
      },
    ],
  },
  {
    title: msg('Bölüm 2: Kullanım koşulları'),
    sections: [
      {
        title: msg('Kapsam'),
        body: [
          msg('Bu bölüm sitenin kullanım kurallarıdır; siteyi kullanırsan bu koşullar geçerli olur, kabul etmiyorsan siteyi kullanmamalısın. Birinci bölüm ise yalnızca bilgilendirmedir, onu kabul etmen istenmez.'),
        ],
      },
      {
        title: msg('Hizmetin niteliği'),
        body: [
          msg('Chess Review ücretsiz, açık kaynaklı ve kişisel bir projedir. Site olduğu gibi sunulur; her zaman açık, hatasız ya da her cihazla uyumlu olacağına söz verilmez. Özellikler haber verilmeden değişebilir, site geçici ya da kalıcı olarak kapanabilir.'),
        ],
      },
      {
        title: msg('Analizler ve dersler'),
        body: [
          msg('Hamle değerlendirmeleri, puanlar, açılış adları ve dersler eğitim ve eğlence amaçlıdır; hatalı ya da eksik olabilir. Bulmaca puanın resmî bir satranç reytingi değildir.'),
        ],
      },
      {
        title: msg('Adil oyun ve yasak kullanımlar'),
        items: [
          msg('Devam eden bir maçta ya da turnuvada analizden yardım alma; bu, oynadığın sitenin kurallarına aykırıdır ve hesabının kapanmasına yol açabilir.'),
          msg('Siteyi başkalarını rahatsız etmek, takip etmek ya da hedef göstermek için kullanma.'),
          msg('Siteye zarar vermeye, aşırı yük bindirmeye ya da güvenliğini aşmaya çalışma.'),
        ],
      },
      {
        title: msg('Paylaştıkların'),
        body: [
          msg('Paylaşım görselleri senin cihazında hazırlanır; maçtaki kullanıcı adları da görünebilir. Nerede ve kiminle paylaştığından sen sorumlusun.'),
        ],
      },
      {
        title: msg('İlerleme kaybı'),
        body: [
          msg('İlerlemen bizde olmadığı için kaybolursa geri getiremeyiz. Önemliyse “Profilim” penceresinden yedek al.'),
        ],
      },
      {
        title: msg('Bağımsızlık ve markalar'),
        body: [
          msg('Chess Review; Chess.com, Lichess, Stockfish, GitHub, WhatsApp ya da Vercel tarafından yönetilmez, desteklenmez ve onaylanmaz. Adlar ve markalar sahiplerine aittir. Bu hizmetlerin içeriğini, kurallarını ve kesintilerini biz denetlemeyiz.'),
        ],
      },
      {
        title: msg('Lisanslar'),
        body: [
          msg('Sitenin kodu MIT lisansıyla yayımlanır. Stockfish motoru GPLv3, Lichess bulmaca veritabanı CC0 lisanslıdır.'),
        ],
      },
      {
        title: msg('Sorumluluğun sınırı'),
        body: [
          msg('Yasaların izin verdiği ölçüde; sitenin kullanılmasından ya da kullanılamamasından, hatalı analizlerden, ilerleme kaybından, hesabına uygulanan yaptırımlardan ve üçüncü taraf hizmetlerden doğan zararlardan geliştirici sorumlu tutulamaz.'),
          msg('Bu sınır kast ve ağır kusur hâllerini, KVKK’dan doğan haklarını ve yasaların sana tanıdığı vazgeçilemez hakları kapsamaz.'),
        ],
      },
      {
        title: msg('Uygulanacak hukuk'),
        body: [
          msg('Bu koşullara Türk hukuku uygulanır. Yaşadığın ülkenin tüketicilere tanıdığı zorunlu haklar saklıdır. Çeviriler kolaylık içindir; fark olursa Türkçe metin esas alınır.'),
        ],
      },
    ],
  },
];

const anchor = (part: number, section: number) => `yasal-${part}-${section}`;
/** Adres çubuğuna # eklemez: geçmiş kaydı "geri" düğmesinin ana sayfaya dönmesi için gereklidir. */
const jumpTo = (id: string) => {
  const target = document.getElementById(id);
  target?.scrollIntoView();
  target?.focus({ preventScroll: true });
};

export const PrivacyView: React.FC<PrivacyViewProps> = ({ onBack }) => {
  const text = (s: string) => t(s, { email: CONTACT_EMAIL });
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="min-h-11 px-4 inline-flex items-center gap-2 rounded-xl bg-chess-surface hover:bg-chess-card border border-chess-border text-sm font-semibold text-gray-200 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> {t('Ana Sayfa')}
      </button>
      <h1 id="yasal-bas" tabIndex={-1} className="mt-6 text-2xl sm:text-3xl font-black text-white tracking-tight outline-none scroll-mt-6">
        {t('Gizlilik ve kullanım koşulları')}
      </h1>
      <p className="mt-2 text-xs text-gray-400">{t('Son güncelleme: {date}', { date: UPDATED })}</p>

      <nav aria-label={t('İçindekiler')} className="mt-6 p-4 sm:p-5 rounded-2xl bg-chess-card border border-chess-border grid sm:grid-cols-2 gap-x-6 gap-y-5">
        {PARTS.map((part, i) => (
          <div key={part.title}>
            <p className="mb-1 text-sm font-bold text-white">{t(part.title)}</p>
            <ul>
              {part.sections.map((s, j) => (
                <li key={s.title}>
                  <button
                    type="button"
                    onClick={() => jumpTo(anchor(i, j))}
                    className="w-full py-2 text-left text-sm leading-snug text-gray-300 hover:text-chess-accent underline decoration-chess-border underline-offset-4 cursor-pointer"
                  >
                    {t(s.title)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {PARTS.map((part, i) => (
        <section key={part.title} className="mt-12">
          <h2 className="pb-3 border-b border-chess-border text-xl font-black text-white tracking-tight">{t(part.title)}</h2>
          {part.sections.map((s, j) => (
            <section key={s.title} className="mt-7 space-y-2.5 text-sm text-gray-300 leading-relaxed break-words">
              <h3 id={anchor(i, j)} tabIndex={-1} className="text-base font-bold text-white outline-none scroll-mt-6">
                {t(s.title)}
              </h3>
              {s.body?.map((p) => <p key={p}>{text(p)}</p>)}
              {s.items && (
                <ul className="list-disc pl-5 space-y-1.5 marker:text-chess-accent">
                  {s.items.map((item) => (
                    <li key={item}>{text(item)}</li>
                  ))}
                </ul>
              )}
              {s.after?.map((p) => <p key={p}>{text(p)}</p>)}
            </section>
          ))}
        </section>
      ))}

      <div className="mt-10 pt-4 border-t border-chess-border flex flex-col items-start text-sm text-chess-accent">
        <a href={`mailto:${CONTACT_EMAIL}`} className="flex items-center min-h-11 underline break-all">
          {CONTACT_EMAIL}
        </a>
        <a href={ISSUES_URL} target="_blank" rel="noreferrer" className="flex items-center min-h-11 underline">
          {t('GitHub’da görüş yaz')}
        </a>
        <button type="button" onClick={() => jumpTo('yasal-bas')} className="min-h-11 underline cursor-pointer">
          {t('Başa dön')}
        </button>
      </div>
    </main>
  );
};
