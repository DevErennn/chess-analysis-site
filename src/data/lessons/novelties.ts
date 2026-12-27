import type { LearnModule } from '../../lib/learn';

export const novelties: LearnModule = {
  id: 'novelties',
  title: 'Yenilik Geliştirme',
  summary: 'Yeni fikri bul, motorla sına, devamını hazırla',
  lessons: [
    {
      id: 'find-the-idea',
      title: 'Yeni Fikir: Herkesin Durduğu Yerde Bir Adım At',
      benefit: 'Bilinen bir konumda rakibini ilk kez düşünmek zorunda bırakırsın.',
      steps: [
        {
          kind: 'explain',
          fen: 'r1bqk2r/pp1n1ppp/2pbpn2/3p4/2PP4/2N1PN2/PPQ2PPP/R1B1KB1R w KQkq - 4 7',
          text: 'Yenilik, bilinen bir konumda daha önce oynanmamış hamledir. Burada herkes sakin gelişirken g4 fikri doğdu; bugün Şabalov-Şirov Gambiti adıyla teoridir.',
          arrows: { move: 'g2g4', info: 'g4g5', target: 'g5f6' },
          squares: { focus: 'g4', target: 'f6' },
        },
        {
          kind: 'squares',
          fen: 'r1bqk2r/pp1n1ppp/2pbpn2/3p4/2PP4/2N1PN2/PPQ2PPP/R1B1KB1R w KQkq - 4 7',
          text: 'g4 ve g5 ilerleyişinin kovmak istediği siyah taşa dokun.',
          answers: ['f6'],
          hint: 'g5’teki bir piyon hangi taşa vurur?',
          success: 'f6’daki at. O giderse siyah şah kanadı zayıflar.',
        },
        {
          kind: 'move',
          fen: 'r1bqk2r/pp1n1ppp/2pbpn2/3p4/2PP4/2N1PN2/PPQ2PPP/R1B1KB1R w KQkq - 4 7',
          text: 'Bir zamanların yeniliğini oyna.',
          answers: ['g2g4'],
          hint: 'Kanat piyonunu iki kare sür: amaç g5 ile atı kovmak.',
          then: [{ reply: 'f6g4', answers: ['h1g1'], hint: 'Siyah piyonu aldı. Kaleni açılan hatta getir.' }],
          success: 'Piyonun karşılığı açık g hattı. İyi yenilik, rakibin planını değiştirmek zorunda bırakandır.',
        },
      ],
    },
    {
      id: 'test-with-engine',
      title: 'Motorla Sına: Şaşırtıcı mı, Sağlam mı?',
      benefit: 'Çürük bir sürprizle kendini batırmaz, rakibinkini de cezalandırırsın.',
      steps: [
        {
          kind: 'explain',
          fen: 'r1b1kbnr/pppp1ppp/2n5/4P3/8/5N2/PqPBPPPP/RN1QKB1R w KQkq - 0 6',
          text: 'Motora üç soru sor: Rakibin en iyi cevabı ne, puan kaça düşüyor, tuzak tutmazsa ne kalıyor? Englund Gambiti bu sınavdan kalır; ama Fc3 oynarsan tutar.',
          arrows: { target: 'd2c3 b2c1', move: 'b1c3' },
          squares: { target: 'c1', focus: 'b2' },
        },
        {
          kind: 'squares',
          fen: 'r1b1kbnr/pppp1ppp/2n5/4P3/8/5N2/PqPBPPPP/RN1QKB1R w KQkq - 0 6',
          text: 'Beyaz Fc3 oynarsa siyah bir çiviyle kazanır ve c1’de mat tehdit eder. O çiviyi yapan fil hangi kareye gider?',
          answers: ['b4'],
          hint: 'f8’deki filin uzun yolunu takip et.',
          success: 'Fb4! Tuzağı gördün, artık içine düşmezsin.',
        },
        {
          kind: 'move',
          fen: 'r1b1kbnr/pppp1ppp/2n5/4P3/8/5N2/PqPBPPPP/RN1QKB1R w KQkq - 0 6',
          text: 'Beyazsın. Tuzağa düşmeden sürprizi çürüt.',
          answers: ['b1c3'],
          hint: 'Kaleni filinle değil, atını geliştirerek koru.',
          success: 'Gelişimde çok öndesin ve siyah vezir tehlikede. Sürpriz sağlam değilse sahibini vurur.',
        },
      ],
    },
    {
      id: 'prepare-the-follow-up',
      title: 'Devamını Hazırla: Yenilik Tek Hamle Değildir',
      benefit: 'Sürprizden sonra da ne yapacağını bilir, avantajını elinde tutarsın.',
      steps: [
        {
          kind: 'explain',
          fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP3P/8/PP2PPP1/RNBQKBNR b KQkq - 0 3',
          text: 'Motorların sevdirdiği bir fikir: erken h4. Amaç hemen mat değil; h5 ile g6’yı zorlamak ve kaleyi oyuna sokmak.',
          arrows: { move: 'h4h5', target: 'h5g6' },
          squares: { target: 'g6', focus: 'h1' },
        },
        {
          kind: 'squares',
          fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP3P/8/PP2PPP1/RNBQKBNR b KQkq - 0 3',
          text: 'h piyonu h5’e gelince hangi siyah piyona saldırır? Ona dokun.',
          answers: ['g6'],
          hint: 'Piyon çapraz alır.',
          success: 'g6. Siyah alırsa ya da aldırırsa h hattı kalene açılır.',
        },
        {
          kind: 'move',
          fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
          text: 'Fikri ve ardından gelen planı oyna.',
          answers: ['h2h4'],
          hint: 'Kenar piyonunu iki kare sür.',
          then: [
            { reply: 'f8g7', answers: ['b1c3'], hint: 'Önce geliş: atını çıkar.' },
            { reply: 'd7d6', answers: ['e2e4'], hint: 'Merkezi tam kur.' },
          ],
          success: 'h4 bekliyor, merkez hazır. Yeniliğini en az beş hamle sonrasına kadar hazırla.',
        },
      ],
    },
  ],
};
