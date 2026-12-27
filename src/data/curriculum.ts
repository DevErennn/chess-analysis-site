import type { LearnLevel, LearnModule } from '../lib/learn';
import { boardAndPieces } from './lessons/boardAndPieces';

const planned = (id: string, title: string, summary: string): LearnModule => ({ id, title, summary, lessons: [] });

export const LEARN_LEVELS: LearnLevel[] = [
  {
    id: 1,
    title: 'Temeller',
    focus: 'Kuralları öğren, ilk matını yap.',
    modules: [
      boardAndPieces,
      planned('check-and-draw', 'Şah, Mat ve Beraberlik', 'Şah çekme, çifte şah, mat, pat ve beraberlik yolları'),
      planned('special-rules', 'Özel Kurallar', 'Kısa ve uzun rok, geçerken alma, terfi'),
      planned('basic-mates', 'Temel Matlar', 'Merdiven matı ve tek vezirle mat'),
    ],
  },
  {
    id: 2,
    title: 'Prensipler ve Taktikler',
    focus: 'Açılışı sağlam kur, taktikle taş kazan.',
    modules: [
      planned('opening-principles', 'Açılış Prensipleri', 'Merkez, gelişim, erken vezir hatası ve şah güvenliği'),
      planned('basic-tactics', 'Temel Taktikler', 'Çatal, açmaz, şiş, saptırma, boşa çıkarma ve açarak saldırı'),
      planned('basic-endgames', 'Basit Oyun Sonları', 'Tek kaleyle mat, opozisyon ve omuzlama'),
    ],
  },
  {
    id: 3,
    title: 'Strateji',
    focus: 'Konumu oku, plan kur.',
    modules: [
      planned('pawn-structures', 'Piyon Yapıları', 'İzole, çift, geçer ve geri kalmış piyon'),
      planned('positional-play', 'Konumsal Kavramlar', 'Açık hat, 7. yatay, iyi ve kötü fil, karakol'),
      planned('repertoire', 'Açılış Repertuvarı', 'Beyaz ve siyahla temel açılışların planları'),
      planned('rook-endgames', 'Kale Oyun Sonları', 'Lucena ve Philidor konumları'),
    ],
  },
  {
    id: 4,
    title: 'Planlama ve Hesaplama',
    focus: 'Uzun vadeli düşün, disiplinli hesapla.',
    modules: [
      planned('plans-and-trades', 'Planlar ve Taş Değişimi', 'Hangi taş kalmalı, hangisi değişilmeli?'),
      planned('calculation', 'Hesaplama Teknikleri', 'Aday hamleler ve zorlayıcı hamle sırası'),
      planned('prophylaxis', 'Profilaksi', 'Rakibin planını önceden görüp engelleme'),
      planned('dynamic-static', 'Dinamik ve Statik Üstünlük', 'Konumsal feda, inisiyatif ve zaman avantajı'),
      planned('classic-games', 'Klasik Oyunlar', 'Dünya şampiyonlarının öğretici maçları'),
    ],
  },
  {
    id: 5,
    title: 'Derinleşme',
    focus: 'Teoriyi derinleştir, hata payını azalt.',
    modules: [
      planned('opening-theory', 'Derin Açılış Teorisi', 'Ana ve yan varyantlar, sürpriz hamleler'),
      planned('complex-endgames', 'Karmaşık Oyun Sonları', 'Fil ve at uyumu, vezir oyun sonları, geçişler'),
      planned('game-analysis', 'Oyun Analizi Yöntemi', 'Önce motorsuz analiz, sonra motorla kıyas'),
    ],
  },
  {
    id: 6,
    title: 'Turnuva Oyuncusu',
    focus: 'Rakibe hazırlan, turnuvayı yönet.',
    modules: [
      planned('opponent-prep', 'Rakip Analizi', 'Veri tabanıyla rakibe özel açılış hazırlığı'),
      planned('novelties', 'Yenilik Geliştirme', 'Bilinen hatlarda motor destekli yeni fikirler'),
      planned('tournament', 'Turnuva Yönetimi', 'Zaman kontrolü, kondisyon ve psikoloji'),
    ],
  },
];

export const LEARN_MODULES: LearnModule[] = LEARN_LEVELS.flatMap((l) => l.modules);
