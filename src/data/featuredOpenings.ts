import type { FeaturedOpening, OpeningVariant } from '../lib/openingExplorer';

type VariantRow = [id: string, eco: string, name: string, turkishName: string, description: string, moves: string];

/** Kısa yazım: hamleler boşlukla ayrılmış SAN metnidir; açılışın ana hamleleri ilk varyantınkilerdir. */
function opening(
  id: string,
  name: string,
  turkishName: string,
  side: 'white' | 'black',
  description: string,
  rows: VariantRow[]
): FeaturedOpening {
  const variants: OpeningVariant[] = rows.map(([vid, eco, vname, vtr, vdesc, moves]) => ({
    id: vid,
    eco,
    name: vname,
    turkishName: vtr,
    description: vdesc,
    moves: moves.split(' '),
  }));
  return { id, eco: variants[0].eco, name, turkishName, side, description, moves: variants[0].moves, variants };
}

/** Açılış gezginindeki ek açılışlar. ECO kodları testte Lichess açılış tablosuyla karşılaştırılır. */
export const MORE_FEATURED_OPENINGS: FeaturedOpening[] = [
  opening('scotch-game', 'Scotch Game', 'İskoç Açılışı (Scotch Game)', 'white',
    '3. d4 ile merkezi hemen açan, taşlara hızlı gelişim alanı sağlayan doğrudan bir açılış.', [
      ['scotch-classical', 'C45', 'Scotch Game: Classical Variation', 'Klasik Varyant (4...Bc5)',
        'Siyah fili c5 karesine çıkarıp d4 atına baskı kurar.', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3'],
      ['scotch-mieses', 'C45', 'Scotch Game: Mieses Variation', 'Mieses Varyantı (5. Nxc6, 6. e5)',
        'Beyaz e5 sürüşüyle alan kazanır, Siyah merkezi baskı altına almaya çalışır.', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5'],
      ['scotch-gambit', 'C44', 'Scotch Game: Scotch Gambit', 'İskoç Gambiti (4. Bc4)',
        'Beyaz piyonu hemen geri almak yerine hızlı gelişimi seçer.', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4'],
    ]),
  opening('four-knights', 'Four Knights Game', 'Dört At Açılışı (Four Knights)', 'white',
    'İki tarafın da atlarını doğal karelerine çıkardığı, sağlam ve öğrenmesi kolay bir açılış.', [
      ['four-knights-spanish', 'C48', 'Four Knights Game: Spanish Variation', 'İspanyol Varyantı (4. Bb5)',
        'Beyaz c6 atına baskı kurar ve simetrik konumda üstünlük arar.', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5'],
      ['four-knights-scotch', 'C47', 'Four Knights Game: Scotch Variation', 'İskoç Varyantı (4. d4)',
        'Merkezi erken açarak taş oyununa geçen devam yolu.', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4'],
    ]),
  opening('vienna-game', 'Vienna Game', 'Viyana Açılışı (Vienna Game)', 'white',
    '2. Nc3 ile e4 piyonunu koruyup f4 sürüşünü hazırlayan, saldırgan planlara açık bir açılış.', [
      ['vienna-gambit', 'C29', 'Vienna Game: Vienna Gambit', 'Viyana Gambiti (3. f4)',
        'Beyaz f4 ile merkeze saldırır; Siyahın en iyi yanıtı 3...d5 kabul edilir.', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4'],
      ['vienna-stanley', 'C26', 'Vienna Game: Stanley Variation', 'Stanley Varyantı (3. Bc4)',
        'Fil f7 karesini hedef alır, oyun İtalyan Açılışı benzeri yapılara dönebilir.', 'e4 e5 Nc3 Nf6 Bc4'],
      ['vienna-mieses', 'C26', 'Vienna Game: Mieses Variation', 'Mieses Varyantı (3. g3)',
        'Fili g2 karesine yerleştiren sakin ve konumsal kurulum.', 'e4 e5 Nc3 Nf6 g3'],
    ]),
  opening('kings-gambit', "King's Gambit", 'Şah Gambiti (King\'s Gambit)', 'white',
    '2. f4 ile piyon feda ederek f sütununu ve merkezi açmayı hedefleyen romantik dönem açılışı.', [
      ['kings-gambit-accepted', 'C34', "King's Gambit Accepted: King's Knight's Gambit", 'Kabul Edilmiş (3. Nf3)',
        'Beyaz at gelişimiyle Qh4+ şahını önler ve f4 piyonunu geri almayı planlar.', 'e4 e5 f4 exf4 Nf3'],
      ['kings-gambit-falkbeer', 'C31', "King's Gambit Declined: Falkbeer Countergambit", 'Falkbeer Karşı Gambiti (2...d5)',
        'Siyah piyonu almak yerine merkezde karşı saldırıya geçer.', 'e4 e5 f4 d5 exd5'],
      ['kings-gambit-declined', 'C30', "King's Gambit Declined: Classical Variation", 'Kabul Edilmemiş (2...Bc5)',
        'Fil g1 karesini gözeterek Beyazın rok atmasını zorlaştırır.', 'e4 e5 f4 Bc5'],
    ]),
  opening('petrov-defense', "Petrov's Defense", 'Petrov Savunması (Rus Savunması)', 'black',
    '2...Nf6 ile e5 piyonunu savunmak yerine e4 piyonuna saldıran sağlam ve dengeli savunma.', [
      ['petrov-classical', 'C42', "Petrov's Defense: Classical Attack", 'Klasik Atak (5. d4)',
        'Beyaz merkezde alan kazanırken Siyah e4 atını ayakta tutmaya çalışır.', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4'],
      ['petrov-modern', 'C43', "Petrov's Defense: Modern Attack", 'Modern Atak (3. d4)',
        'Beyaz e5 piyonunu almak yerine merkezi hemen açar.', 'e4 e5 Nf3 Nf6 d4'],
    ]),
  opening('scandinavian-defense', 'Scandinavian Defense', 'İskandinav Savunması', 'black',
    '1...d5 ile Beyazın e4 piyonuna ilk hamlede karşı çıkan, teorisi az ve pratik bir savunma.', [
      ['scandinavian-main', 'B01', 'Scandinavian Defense: Main Line', 'Ana Varyant (3...Qa5)',
        'Vezir a5 karesine çekilir ve c3 atını gözetir.', 'e4 d5 exd5 Qxd5 Nc3 Qa5'],
      ['scandinavian-gubinsky', 'B01', 'Scandinavian Defense: Gubinsky-Melts Defense', '3...Qd6 Varyantı',
        'Vezir merkezde kalır, Siyah genellikle c6 veya a6 ile devam eder.', 'e4 d5 exd5 Qxd5 Nc3 Qd6'],
      ['scandinavian-modern', 'B01', 'Scandinavian Defense: Modern Variation', 'Modern Varyant (2...Nf6)',
        'Siyah veziri erken çıkarmadan piyonu atla geri almayı planlar.', 'e4 d5 exd5 Nf6 d4'],
    ]),
  opening('pirc-defense', 'Pirc Defense', 'Pirc Savunması', 'black',
    'Merkezi Beyaza bırakıp g7 filiyle uzaktan baskı kuran esnek ve dinamik savunma.', [
      ['pirc-classical', 'B08', 'Pirc Defense: Classical Variation', 'Klasik Varyant (4. Nf3)',
        'Beyaz sade gelişimle merkezini korur.', 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7'],
      ['pirc-austrian', 'B09', 'Pirc Defense: Austrian Attack', 'Avusturya Atağı (4. f4)',
        'Beyaz üç merkez piyonuyla en saldırgan kurulumu seçer.', 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O'],
      ['pirc-150', 'B07', 'Pirc Defense: 150 Attack', '150 Atağı (4. Be3, 5. Qd2)',
        'Vezir ve filin aynı çaprazda h6 karesini hedeflediği kolay ve etkili plan.', 'e4 d6 d4 Nf6 Nc3 g6 Be3 c6 Qd2'],
    ]),
  opening('alekhine-defense', 'Alekhine Defense', 'Alekhine Savunması', 'black',
    'Beyaz piyonlarını ileri çekip sonra bu merkeze saldırmayı amaçlayan kışkırtıcı savunma.', [
      ['alekhine-modern', 'B04', 'Alekhine Defense: Modern Variation', 'Modern Varyant (4. Nf3)',
        'Beyaz merkezini abartmadan sağlam bir üstünlük arar.', 'e4 Nf6 e5 Nd5 d4 d6 Nf3'],
      ['alekhine-four-pawns', 'B03', 'Alekhine Defense: Four Pawns Attack', 'Dört Piyon Atağı (5. f4)',
        'Beyaz geniş bir piyon merkezi kurar, Siyah bu merkezi yıkmaya çalışır.', 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4'],
    ]),
  opening('kings-indian', "King's Indian Defense", 'Şah Hint Savunması (King\'s Indian)', 'black',
    'Siyahın merkezi geçici olarak bırakıp şah kanadında güçlü saldırı aradığı keskin savunma.', [
      ['kings-indian-orthodox', 'E94', "King's Indian Defense: Orthodox Variation", 'Klasik Varyant (6...e5)',
        'Siyah e5 ile merkeze vurur, oyun genellikle karşılıklı kanat saldırılarına döner.', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O'],
      ['kings-indian-samisch', 'E80', "King's Indian Defense: Sämisch Variation", 'Sämisch Varyantı (5. f3)',
        'Beyaz e4 piyonunu f3 ile destekleyip uzun rok planlar.', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3'],
      ['kings-indian-fianchetto', 'E62', "King's Indian Defense: Fianchetto Variation", 'Fianketto Varyantı (g3)',
        'Beyaz kendi filini de g2 karesine yerleştirerek saldırıyı yavaşlatır.', 'd4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 g3'],
    ]),
  opening('nimzo-indian', 'Nimzo-Indian Defense', 'Nimzo-Hint Savunması', 'black',
    '3...Bb4 ile c3 atını açmaza alıp e4 karesini denetleyen, en saygın savunmalardan biri.', [
      ['nimzo-rubinstein', 'E40', 'Nimzo-Indian Defense: Normal Variation', 'Rubinstein Sistemi (4. e3)',
        'Beyaz taşlarını sakin biçimde geliştirir ve merkezi hazırlar.', 'd4 Nf6 c4 e6 Nc3 Bb4 e3'],
      ['nimzo-classical', 'E32', 'Nimzo-Indian Defense: Classical Variation', 'Klasik Varyant (4. Qc2)',
        'Beyaz piyon yapısının bozulmasını önler ve e4 sürüşünü destekler.', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2'],
      ['nimzo-samisch', 'E24', 'Nimzo-Indian Defense: Sämisch Variation', 'Sämisch Varyantı (4. a3)',
        'Beyaz çift fil karşılığında çift piyonu kabul eder.', 'd4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3'],
    ]),
  opening('grunfeld-defense', 'Grünfeld Defense', 'Grünfeld Savunması', 'black',
    'Beyaza büyük bir merkez verip g7 fili ve c5 sürüşüyle bu merkeze saldıran savunma.', [
      ['grunfeld-exchange', 'D85', 'Grünfeld Defense: Exchange Variation', 'Değişim Varyantı (4. cxd5)',
        'Beyaz güçlü bir piyon merkezi kurar, Siyah onu hedef alır.', 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7'],
      ['grunfeld-russian', 'D97', 'Grünfeld Defense: Russian Variation', 'Rus Varyantı (5. Qb3)',
        'Vezir d5 piyonuna baskı kurar, sonra c4 karesinden merkezi destekler.', 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3 dxc4 Qxc4 O-O e4'],
    ]),
  opening('dutch-defense', 'Dutch Defense', 'Hollanda Savunması (Dutch Defense)', 'black',
    '1...f5 ile e4 karesini denetleyen ve şah kanadında aktif oyun arayan savunma.', [
      ['dutch-leningrad', 'A87', 'Dutch Defense: Leningrad Variation', 'Leningrad Varyantı (g6)',
        'Siyah filini g7 karesine yerleştirip Şah Hint benzeri bir yapı kurar.', 'd4 f5 c4 Nf6 g3 g6 Bg2 Bg7 Nf3'],
      ['dutch-stonewall', 'A92', 'Dutch Defense: Stonewall Variation', 'Taş Duvar (Stonewall)',
        'd5-e6-f5 piyonlarıyla kapalı ve sağlam bir duvar örülür.', 'd4 f5 c4 Nf6 g3 e6 Bg2 Be7 Nf3 O-O O-O d5'],
    ]),
  opening('catalan-opening', 'Catalan Opening', 'Katalan Açılışı (Catalan)', 'white',
    'Vezir Gambiti ile g2 filini birleştiren, uzun süreli konumsal baskı kuran büyükusta açılışı.', [
      ['catalan-open', 'E04', 'Catalan Opening: Open Defense', 'Açık Katalan (4...dxc4)',
        'Siyah c4 piyonunu alır, Beyaz uzun çaprazda baskı kurar.', 'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3'],
      ['catalan-closed', 'E06', 'Catalan Opening: Closed Variation', 'Kapalı Katalan (4...Be7)',
        'Siyah merkezini koruyarak sağlam bir konum kurar.', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3'],
    ]),
  opening('english-opening', 'English Opening', 'İngiliz Açılışı (English Opening)', 'white',
    '1. c4 ile merkezi kanattan denetleyen, birçok farklı yapıya geçebilen esnek açılış.', [
      ['english-carls-bremen', 'A22', 'English Opening: Carls-Bremen System', 'Ters Sicilya (1...e5, 3. g3)',
        'Beyaz, Sicilya Savunması yapısını bir hamle fazlasıyla oynar.', 'c4 e5 Nc3 Nf6 g3'],
      ['english-symmetrical', 'A30', 'English Opening: Symmetrical Variation', 'Simetrik Varyant (1...c5)',
        'Siyah aynı hamleyle karşılık verir, mücadele d4 ve d5 kareleri için yapılır.', 'c4 c5 Nf3'],
      ['english-mikenas', 'A18', 'English Opening: Mikenas-Carls Variation', 'Mikenas Atağı (3. e4)',
        'Beyaz merkezi hızla ele geçiren saldırgan devam yolunu seçer.', 'c4 e6 Nc3 Nf6 e4'],
    ]),
];
