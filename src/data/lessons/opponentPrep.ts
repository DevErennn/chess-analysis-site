import type { LearnModule } from '../../lib/learn';

export const opponentPrep: LearnModule = {
  id: 'opponent-prep',
  title: 'Rakip Analizi',
  summary: 'Rakibin alışkanlığını bul, hattını seç, kendi açığını kapat',
  lessons: [
    {
      id: 'find-habits',
      title: 'Alışkanlığı Bul: Rakibin Hep Ne Oynuyor?',
      benefit: 'Hazırlık süreni gerçekten tahtaya gelecek konumlara harcarsın.',
      steps: [
        {
          kind: 'explain',
          fen: 'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
          text: 'Rakibinin son 20 maçına bak: e4’e karşı ne oynuyor, nerede kaybediyor? Diyelim hep Caro-Kann oynuyor. O zaman tek bir hat hazırlaman yeter.',
          arrows: { info: 'c6d5', move: 'e4d5' },
          squares: { focus: 'd5' },
        },
        {
          kind: 'squares',
          fen: 'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
          text: 'Caro-Kann oyuncusunun en sevdiği gelişim hamlesi c8’deki filini çıkarmaktır. Filin gitmek istediği kareye dokun.',
          answers: ['f5'],
          hint: 'Senin d3’ten tutabileceğin açık renkli kare.',
          success: 'f5. Hazırlığın amacı bu hamleyi zorlaştırmak.',
        },
        {
          kind: 'move',
          fen: 'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
          text: 'Caro-Kann oyuncusuna karşı sade Değişim Varyantı’nı hazırla.',
          answers: ['d2d4'],
          hint: 'Merkezi kur.',
          then: [
            { reply: 'd7d5', answers: ['e4d5'], hint: 'Merkez piyonunu değiş.' },
            { reply: 'c6d5', answers: ['f1d3'], hint: 'Siyah filin f5’e gelmesini engelle.' },
            { reply: 'b8c6', answers: ['c2c3'], hint: 'd4’ü sağlamlaştır.' },
          ],
          success: 'Fd3 ile Caro-Kann’ın en sevdiği hamleyi, Ff5’i zorlaştırdın. Tek fikir, bol tekrar.',
        },
      ],
    },
    {
      id: 'choose-the-battlefield',
      title: 'Savaş Alanını Sen Seç: Sevmediği Konuma Çek',
      benefit: 'Saldırgan rakibi, saldıracak taşı kalmayan bir konuma sokarsın.',
      steps: [
        {
          kind: 'explain',
          fen: 'rnbqkb1r/ppp2ppp/3p1n2/4p3/3PP3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 4',
          text: 'Rakibin karışık saldırıları seviyor, sade oyun sonlarında ise zorlanıyor. Burada vezirleri beşinci hamlede değişebilirsin; siyah rok hakkını da kaybeder.',
          arrows: { move: 'd4e5', info: 'd1d8' },
          squares: { target: 'd8', focus: 'e5' },
        },
        {
          kind: 'squares',
          fen: 'rnbqkb1r/ppp2ppp/3p1n2/4p3/3PP3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 4',
          text: 'Bu konumda tahtadan kaldırmak istediğin siyah taşa dokun.',
          answers: ['d8'],
          hint: 'Saldırıların en güçlü taşı.',
          success: 'Vezir. O giderse rakibin en sevdiği silahı da gider.',
        },
        {
          kind: 'move',
          fen: 'rnbqkb1r/ppp2ppp/3p1n2/4p3/3PP3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 4',
          text: 'Oyunu vezirsiz konuma çek.',
          answers: ['d4e5'],
          hint: 'Önce merkez piyonunu al, d hattı açılsın.',
          then: [{ reply: 'd6e5', answers: ['d1d8'], hint: 'Vezirleri değiş.' }],
          success: 'Konum yaklaşık eşit, ama senin istediğin türden. Hazırlık bazen hamle değil konum seçmektir.',
        },
      ],
    },
    {
      id: 'patch-your-holes',
      title: 'Kendine Rakip Gibi Bak: Açığını Kapat',
      benefit: 'Rakibin seni kaybettiğin hatta yakalamasını önlersin.',
      steps: [
        {
          kind: 'explain',
          fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4',
          flip: true,
          text: 'Rakibin de senin maçlarına bakar. Kızarmış Ciğer’e yenildiysen onu tekrar deneyecek: At g5 ve f7’ye çifte saldırı.',
          arrows: { target: 'g5f7 c4f7' },
          squares: { target: 'f7' },
        },
        {
          kind: 'squares',
          fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4',
          flip: true,
          text: 'Bu hatta hangi kareyi savunamadığın için kaybetmiştin? O kareye dokun.',
          answers: ['f7'],
          hint: 'Beyaz at ve fil aynı kareye bakıyor.',
          success: 'f7. Açığın adı belli: filin çaprazı kapanmalı.',
        },
        {
          kind: 'move',
          fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4',
          flip: true,
          text: 'Siyahsın. Bu kez hazırlıklısın: hattı kapat ve file saldır.',
          answers: ['d7d5'],
          hint: 'Filin çaprazını bir piyonla kes.',
          then: [
            { reply: 'e4d5', answers: ['c6a5'], hint: 'Atla d5’i alma! c4’teki file saldır.' },
            { reply: 'c4b5', answers: ['c7c6'], hint: 'Şahı piyonla kapat ve filin üstüne git.' },
          ],
          success: 'Bir piyon verdin ama hızlı gelişim aldın. Açığın artık rakibin için tuzak.',
        },
      ],
    },
  ],
};
