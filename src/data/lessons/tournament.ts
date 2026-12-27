import type { LearnModule } from '../../lib/learn';

export const tournament: LearnModule = {
  id: 'tournament',
  title: 'Turnuva Yönetimi',
  summary: 'Süreyi doğru harca, yorulunca sadeleş, kötü konumda direnmeyi bil',
  lessons: [
    {
      id: 'clock',
      title: 'Süre: Kritik Anda Harca, Zorunlu Hamlede Kazan',
      benefit: 'Zaman sıkışmasına düşmez, en önemli hamleye en çok vakti ayırırsın.',
      steps: [
        {
          kind: 'explain',
          fen: '6k1/5ppp/8/8/8/8/r4PPP/1R4K1 b - - 0 1',
          text: 'Zorunlu hamlede düşünme, oyna: burada siyah b8’deki matı hemen önlemeli. Bir feda ya da büyük değişim varsa dur ve hesapla. Süreni hamlelere eşit değil, önemine göre dağıt.',
          arrows: { target: 'b1b8' },
          squares: { target: 'b8', focus: 'g8' },
        },
        {
          kind: 'move',
          fen: '1R4k1/5ppp/3r4/8/8/8/5PPP/6K1 b - - 0 1',
          flip: true,
          text: 'Siyahsın ve şah altındasın. Tek yasal hamle var: saniyeler içinde oyna.',
          answers: ['d6d8'],
          hint: 'Kaleni araya koy.',
          success: 'Burada kazandığın dakikalar kritik ana kalır.',
        },
        {
          kind: 'move',
          fen: '5r1k/pp2Nppp/8/3R3Q/8/8/1q3PPP/6K1 w - - 0 1',
          text: 'İşte kritik an: bütün taşların siyah şahın çevresinde. Şimdi zaman harca ve iki hamlelik matı bul.',
          answers: ['h5h7'],
          hint: 'Önce şahlar. At g8 ve g6’yı tutuyor; h hattı açılırsa ne olur?',
          then: [{ reply: 'h8h7', answers: ['d5h5'], hint: 'Kaleni h hattına getir.' }],
          success: 'Mat! Üç dakika düşünmeye değen hamle buydu.',
        },
      ],
    },
    {
      id: 'energy',
      title: 'Kondisyon: Yorgunken Oyunu Sadeleştir',
      benefit: 'Uzun turnuvanın son saatinde yorgunluktan maç kaybetmezsin.',
      steps: [
        {
          kind: 'explain',
          fen: '3r1k2/4bppp/8/8/8/2N1B3/3R1PPP/6K1 w - - 0 1',
          text: 'Uyku, su ve hafif yemek hamle kalitesini korur; turlar arasında kısa bir yürüyüş yap. Tahtada da enerjini koru: öndeysen en az hesap isteyen yolu seç.',
          arrows: { move: 'd2d8' },
          squares: { focus: 'c3', target: 'd8' },
        },
        {
          kind: 'squares',
          fen: '3r1k2/4bppp/8/8/8/2N1B3/3R1PPP/6K1 w - - 0 1',
          text: 'Beyaz bir taş önde. Bu üstünlüğü sağlayan, siyahta karşılığı olmayan taşa dokun.',
          answers: ['c3'],
          hint: 'Siyahın da bir kalesi ve bir fili var. Hangi taşın eşi yok?',
          success: 'At. Kaleler ve filler değişildikçe onun değeri artar.',
        },
        {
          kind: 'move',
          fen: '3r1k2/4bppp/8/8/8/2N1B3/3R1PPP/6K1 w - - 0 1',
          text: 'Bir at öndesin ve yorgunsun. Kaleleri değişerek konumu sadeleştir.',
          answers: ['d2d8'],
          hint: 'd hattındaki kaleyi al.',
          then: [{ reply: 'e7d8', answers: ['g1f1'], hint: 'Acele yok: şahını merkeze getir.' }],
          success: 'Daha az taş, daha az hata. Kazanç sana kalan enerjiyle de gelir.',
        },
      ],
    },
    {
      id: 'resilience',
      title: 'Psikoloji: Kötü Konumda Pes Etme',
      benefit: 'Kaybettiğini sandığın maçlardan yarım puan çıkarırsın.',
      steps: [
        {
          kind: 'explain',
          fen: '6k1/5p1p/8/8/8/4Q3/q1r2PPP/6K1 w - - 0 1',
          text: 'Hata yaptıktan sonra bir dakika dur, nefes al ve konuma yeni gelmiş gibi bak. Bir kale geridesin ama siyah şahın önü açık: sürekli şah var.',
          arrows: { move: 'e3g5', info: 'g5d8' },
          squares: { target: 'g8', focus: 'g5' },
        },
        {
          kind: 'move',
          fen: '6k1/5p1p/8/8/8/4Q3/q1r2PPP/6K1 w - - 0 1',
          text: 'Beraberliği kurtar: şahı bırakma.',
          answers: ['e3g5'],
          hint: 'g hattından şah çek.',
          then: [
            { reply: 'g8f8', answers: ['g5d8'], hint: 'Son yataydan şah çek.' },
            { reply: 'f8g7', answers: ['d8g5'], hint: 'Aynı kareye dön.' },
          ],
          success: 'Aynı konum üç kez tekrarlanınca berabere. Yarım puan, moralinle birlikte geri geldi.',
        },
        {
          kind: 'explain',
          fen: '6k1/8/8/8/8/4q2p/7P/R6K w - - 0 1',
          text: 'Son umut pattır. Beyaz şahın ve piyonun hamlesi yok. Kaleni de verebilirsen maç berabere biter.',
          arrows: { move: 'a1a8', info: 'a8a7' },
          squares: { focus: 'h1', target: 'g1 g2' },
        },
        {
          kind: 'move',
          fen: '6k1/8/8/8/8/4q2p/7P/R6K w - - 0 1',
          text: 'Kaleni “çılgın kale”ye çevir: siyah almak zorunda kalana kadar şah çek.',
          answers: ['a1a8'],
          hint: 'Son yataydan şah çek.',
          then: [{ reply: 'g8g7', answers: ['a8a7'], hint: 'Kaleni vezirin önüne at.' }],
          success: 'Vezir kaleyi alırsa pat. Son hamleye kadar kaynak aramak bir turnuva becerisidir.',
        },
      ],
    },
  ],
};
