import type { GameMetadata } from '../types/chess';
import openingsJson from '../data/openings.json';
import { isLichessBookMove, isNamedBookPosition, detectLichessOpening } from './lichessBook';
import { MORE_FEATURED_OPENINGS } from '../data/featuredOpenings';

export interface OpeningInfo {
  eco: string;
  name: string;
  turkishName: string;
  moves?: string[];
}

/**
 * Common opening database mapped by move sequence (SAN strings)
 */
interface OpeningDefinition {
  eco: string;
  name: string;
  turkishName: string;
  moves: string[]; // Sequential SAN moves
}

const POPULAR_OPENINGS: OpeningDefinition[] = [
  // Sicilian Lines
  {
    eco: 'B90',
    name: 'Sicilian Defense: Najdorf Variation',
    turkishName: 'Sicilya Savunması: Najdorf Varyantı',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
  },
  {
    eco: 'B70',
    name: 'Sicilian Defense: Dragon Variation',
    turkishName: 'Sicilya Savunması: Ejder Varyantı',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
  },
  {
    eco: 'B33',
    name: 'Sicilian Defense: Sveshnikov Variation',
    turkishName: 'Sicilya Savunması: Sveşnikov Varyantı',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'],
  },
  {
    eco: 'B22',
    name: 'Sicilian Defense: Alapin Variation',
    turkishName: 'Sicilya Savunması: Alapin Varyantı',
    moves: ['e4', 'c5', 'c3'],
  },
  {
    eco: 'B23',
    name: 'Sicilian Defense: Closed',
    turkishName: 'Kapalı Sicilya Savunması',
    moves: ['e4', 'c5', 'Nc3'],
  },
  {
    eco: 'B30',
    name: 'Sicilian Defense: Rossolimo Variation',
    turkishName: 'Sicilya Savunması: Rossolimo Varyantı',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5'],
  },
  {
    eco: 'B27',
    name: 'Sicilian Defense: Open',
    turkishName: 'Açık Sicilya Savunması',
    moves: ['e4', 'c5', 'Nf3'],
  },
  {
    eco: 'B20',
    name: 'Sicilian Defense',
    turkishName: 'Sicilya Savunması',
    moves: ['e4', 'c5'],
  },

  // Italian Game & Giuoco Piano
  {
    eco: 'C54',
    name: 'Italian Game: Giuoco Piano (Main Line)',
    turkishName: 'İtalyan Açılışı: Giuoco Piano',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
  },
  {
    eco: 'C51',
    name: 'Italian Game: Evans Gambit',
    turkishName: 'İtalyan Açılışı: Evans Gambiti',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'],
  },
  {
    eco: 'C53',
    name: 'Italian Game: Giuoco Piano',
    turkishName: 'İtalyan Açılışı: Giuoco Piano',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
  },
  {
    eco: 'C55',
    name: 'Italian Game: Two Knights Defense',
    turkishName: 'İki At Savunması',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
  },
  {
    eco: 'C50',
    name: 'Italian Game',
    turkishName: 'İtalyan Açılışı',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
  },

  // Ruy Lopez (Spanish Opening)
  {
    eco: 'C88',
    name: 'Ruy Lopez: Closed',
    turkishName: 'İspanyol Açılışı: Kapalı Ruy Lopez',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6'],
  },
  {
    eco: 'C65',
    name: 'Ruy Lopez: Berlin Defense',
    turkishName: 'İspanyol Açılışı: Berlin Savunması',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'],
  },
  {
    eco: 'C68',
    name: 'Ruy Lopez: Exchange Variation',
    turkishName: 'İspanyol Açılışı: Değişim Varyantı',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6'],
  },
  {
    eco: 'C60',
    name: 'Ruy Lopez',
    turkishName: 'İspanyol Açılışı (Ruy Lopez)',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
  },

  // Center Game & Danish Gambit
  {
    eco: 'C21',
    name: 'Danish Gambit Accepted',
    turkishName: 'Danimarka Gambiti (Kabul Edilmiş)',
    moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Bc4', 'cxb2', 'Bxb2'],
  },
  {
    eco: 'C21',
    name: 'Danish Gambit: Schlechter Defense',
    turkishName: 'Danimarka Gambiti: Schlechter Savunması',
    moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'd5'],
  },
  {
    eco: 'C21',
    name: 'Danish Gambit: Sorensen Defense',
    turkishName: 'Danimarka Gambiti: Sorensen Savunması',
    moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Nxc3'],
  },
  {
    eco: 'C21',
    name: 'Danish Gambit',
    turkishName: 'Danimarka Gambiti',
    moves: ['e4', 'e5', 'd4', 'exd4', 'c3'],
  },
  {
    eco: 'C22',
    name: 'Center Game',
    turkishName: 'Merkez Oyunu',
    moves: ['e4', 'e5', 'd4', 'exd4', 'Qxd4'],
  },
  {
    eco: 'C21',
    name: 'Center Game',
    turkishName: 'Merkez Oyunu',
    moves: ['e4', 'e5', 'd4', 'exd4'],
  },

  // Scotch Game
  {
    eco: 'C45',
    name: 'Scotch Game',
    turkishName: 'İskoç Açılışı',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
  },

  // French Defense
  {
    eco: 'C02',
    name: 'French Defense: Advance Variation',
    turkishName: 'Fransız Savunması: İlerleme Varyantı',
    moves: ['e4', 'e6', 'd4', 'd5', 'e5'],
  },
  {
    eco: 'C10',
    name: 'French Defense: Rubinstein Variation',
    turkishName: 'Fransız Savunması: Rubinstein Varyantı',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'dxe4'],
  },
  {
    eco: 'C00',
    name: 'French Defense',
    turkishName: 'Fransız Savunması',
    moves: ['e4', 'e6'],
  },

  // Caro-Kann Defense
  {
    eco: 'B12',
    name: 'Caro-Kann Defense: Advance Variation',
    turkishName: 'Caro-Kann Savunması: İlerleme Varyantı',
    moves: ['e4', 'c6', 'd4', 'd5', 'e5'],
  },
  {
    eco: 'B15',
    name: 'Caro-Kann Defense: Main Line',
    turkishName: 'Caro-Kann Savunması',
    moves: ['e4', 'c6', 'd4', 'd5', 'Nc3'],
  },
  {
    eco: 'B10',
    name: 'Caro-Kann Defense',
    turkishName: 'Caro-Kann Savunması',
    moves: ['e4', 'c6'],
  },

  // Scandinavian Defense
  {
    eco: 'B01',
    name: 'Scandinavian Defense',
    turkishName: 'İskandinav Savunması',
    moves: ['e4', 'd5'],
  },

  // Pirc Defense
  {
    eco: 'B07',
    name: 'Pirc Defense',
    turkishName: 'Pirc Savunması',
    moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'],
  },
  {
    eco: 'B07',
    name: 'Pirc Defense',
    turkishName: 'Pirc Savunması',
    moves: ['e4', 'd6'],
  },

  // Alekhine's Defense
  {
    eco: 'B02',
    name: "Alekhine's Defense",
    turkishName: 'Alekhine Savunması',
    moves: ['e4', 'Nf6'],
  },

  // Vienna Game & King's Gambit
  {
    eco: 'C25',
    name: 'Vienna Game',
    turkishName: 'Viyana Oyunu',
    moves: ['e4', 'e5', 'Nc3'],
  },
  {
    eco: 'C30',
    name: "King's Gambit",
    turkishName: 'Şah Gambiti',
    moves: ['e4', 'e5', 'f4'],
  },

  // Russian / Petrov Defense
  {
    eco: 'C42',
    name: "Petrov's Defense",
    turkishName: 'Petrov Savunması (Rus Oyunu)',
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
  },

  // Queen's Gambit & 1.d4
  {
    eco: 'D30',
    name: "Queen's Gambit Declined: Main Line",
    turkishName: 'Kabul Edilmemiş Vezir Gambiti',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'],
  },
  {
    eco: 'D35',
    name: "Queen's Gambit Declined: Exchange",
    turkishName: 'Kabul Edilmemiş Vezir Gambiti: Değişim',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5'],
  },
  {
    eco: 'D30',
    name: "Queen's Gambit Declined",
    turkishName: 'Kabul Edilmemiş Vezir Gambiti',
    moves: ['d4', 'd5', 'c4', 'e6'],
  },
  {
    eco: 'D20',
    name: "Queen's Gambit Accepted",
    turkishName: 'Kabul Edilmiş Vezir Gambiti',
    moves: ['d4', 'd5', 'c4', 'dxc4'],
  },
  {
    eco: 'D10',
    name: 'Slav Defense',
    turkishName: 'Slav Savunması',
    moves: ['d4', 'd5', 'c4', 'c6'],
  },
  {
    eco: 'D06',
    name: "Queen's Gambit",
    turkishName: 'Vezir Gambiti',
    moves: ['d4', 'd5', 'c4'],
  },
  {
    eco: 'D02',
    name: 'London System: Main Line',
    turkishName: 'Londra Sistemi (Ana Devam Yolu)',
    moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6'],
  },
  {
    eco: 'D02',
    name: 'London System',
    turkishName: 'Londra Sistemi',
    moves: ['d4', 'd5', 'Bf4'],
  },
  {
    eco: 'A45',
    name: 'London System (Indian)',
    turkishName: 'Londra Sistemi (Hint)',
    moves: ['d4', 'Nf6', 'Bf4'],
  },
  {
    eco: 'D02',
    name: "Queen's Pawn Game: London System",
    turkishName: 'Vezir Piyonu: Londra Sistemi',
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
  },
  {
    eco: 'D00',
    name: "Queen's Pawn Game",
    turkishName: 'Vezir Piyonu Açılışı',
    moves: ['d4', 'd5'],
  },

  // Indian Defenses
  {
    eco: 'E60',
    name: "King's Indian Defense",
    turkishName: 'Şah-Hint Savunması',
    moves: ['d4', 'Nf6', 'c4', 'g6'],
  },
  {
    eco: 'D80',
    name: 'Grünfeld Defense',
    turkishName: 'Grünfeld Savunması',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'],
  },
  {
    eco: 'E20',
    name: 'Nimzo-Indian Defense',
    turkishName: 'Nimzo-Hint Savunması',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
  },
  {
    eco: 'E12',
    name: "Queen's Indian Defense",
    turkishName: 'Vezir-Hint Savunması',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'],
  },
  {
    eco: 'A56',
    name: 'Benoni Defense',
    turkishName: 'Benoni Savunması',
    moves: ['d4', 'Nf6', 'c4', 'c5'],
  },

  // Flank Openings
  {
    eco: 'A10',
    name: 'English Opening',
    turkishName: 'İngiliz Açılışı',
    moves: ['c4'],
  },
  {
    eco: 'A04',
    name: 'Réti Opening',
    turkishName: 'Réti Açılışı',
    moves: ['Nf3'],
  },
  {
    eco: 'A02',
    name: "Bird's Opening",
    turkishName: 'Bird Açılışı',
    moves: ['f4'],
  },
  {
    eco: 'A00',
    name: 'Uncommon Opening',
    turkishName: 'Nadir Açılış',
    moves: [],
  },
];

// Merge openings.json entries so detectOpening & isBookMove share one unified book database
const JSON_OPENINGS: OpeningDefinition[] = (
  openingsJson as Array<{ eco: string; name: string; moves: string[] }>
).map((item) => ({
  eco: item.eco,
  name: item.name,
  turkishName: item.name,
  moves: item.moves,
}));

export interface OpeningVariant {
  id: string;
  eco: string;
  name: string;
  turkishName: string;
  description: string;
  moves: string[];
}

export interface FeaturedOpening {
  id: string;
  eco: string;
  name: string;
  turkishName: string;
  side: 'white' | 'black';
  description: string;
  moves: string[];
  variants: OpeningVariant[];
}

export const FEATURED_OPENINGS: FeaturedOpening[] = [
  {
    id: 'italian-game',
    eco: 'C54',
    name: 'Italian Game',
    turkishName: 'İtalyan Açılışı (Italian Game)',
    side: 'white',
    description:
      'Merkezi kontrol eden, filleri hızla oyuna sokan ve şah kanadına baskı kuran klasik ve öğretici bir açılış.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
    variants: [
      {
        id: 'italian-giuoco-piano',
        eco: 'C54',
        name: 'Italian Game: Giuoco Piano',
        turkishName: 'Giuoco Piano (Ana Varyant)',
        description: 'c3 ve d4 hazırlığı ile sağlam merkez kurulumunu hedefleyen klasik devam yolu.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6'],
      },
      {
        id: 'italian-evans-gambit',
        eco: 'C51',
        name: 'Italian Game: Evans Gambit',
        turkishName: 'Evans Gambiti (4. b4)',
        description: 'b4 piyonu feda edilerek hızlı gelişim ve merkez hakimiyeti kazanılan agresif varyant.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3'],
      },
      {
        id: 'italian-two-knights',
        eco: 'C55',
        name: 'Italian Game: Two Knights Defense',
        turkishName: 'İki At Savunması (3...Nf6)',
        description: 'Siyahın e4 piyonuna hemen saldırarak aktif karşı oyun aradığı dinamik savunma.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
      },
    ],
  },
  {
    id: 'sicilian-defense',
    eco: 'B90',
    name: 'Sicilian Defense',
    turkishName: 'Sicilya Savunması (Sicilian Defense)',
    side: 'black',
    description:
      '1. e4 hamlesine karşı en keskin ve popüler savunma. Siyah asimetrik piyon yapısıyla karşı oyun arar.',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    variants: [
      {
        id: 'sicilian-najdorf',
        eco: 'B90',
        name: 'Sicilian Defense: Najdorf Variation',
        turkishName: 'Najdorf Varyantı (5...a6)',
        description: 'b5 sürüşünü hazırlayan ve büyükustaların en çok tercih ettiği keskin varyant.',
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
      },
      {
        id: 'sicilian-dragon',
        eco: 'B70',
        name: 'Sicilian Defense: Dragon Variation',
        turkishName: 'Ejder Varyantı (Dragon)',
        description: 'g6-Bg7 fianchetto filiyle uzun çaprazda büyük baskı kuran saldırgan varyant.',
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'],
      },
      {
        id: 'sicilian-sveshnikov',
        eco: 'B33',
        name: 'Sicilian Defense: Sveshnikov Variation',
        turkishName: 'Sveşnikov Varyantı (5...e5)',
        description: 'd5 karesini zayıflatma pahasına merkezde aktif taş oyunu sunan dinamik sistem.',
        moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'],
      },
      {
        id: 'sicilian-alapin',
        eco: 'B22',
        name: 'Sicilian Defense: Alapin Variation',
        turkishName: 'Alapin Varyantı (2. c3)',
        description: 'Beyazın d4 ile güçlü bir piyon merkezi kurmak için tercih ettiği sağlam yan yol.',
        moves: ['e4', 'c5', 'c3', 'd5', 'exd5', 'Qxd5', 'd4'],
      },
    ],
  },
  {
    id: 'danish-gambit',
    eco: 'C21',
    name: 'Danish Gambit',
    turkishName: 'Danimarka Gambiti (Danish Gambit)',
    side: 'white',
    description:
      'Beyazın d4 ve c3 ile piyon feda ederek iki fili açık çaprazlara yerleştirdiği agresif gambit açılışı.',
    moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Bc4', 'cxb2', 'Bxb2'],
    variants: [
      {
        id: 'danish-accepted',
        eco: 'C21',
        name: 'Danish Gambit Accepted',
        turkishName: 'Kabul Edilmiş Danimarka Gambiti',
        description: 'Siyah iki piyonu da alır; Beyaz b2 ve c4 fillerini ölümcül çaprazlara yerleştirir.',
        moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Bc4', 'cxb2', 'Bxb2'],
      },
      {
        id: 'danish-schlechter',
        eco: 'C21',
        name: 'Danish Gambit: Schlechter Defense',
        turkishName: 'Kabul Edilmemiş (Schlechter 3...d5)',
        description: 'Siyah ikinci piyonu almak yerine 3...d5 ile merkezi eşitleyip geri verir.',
        moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'd5', 'exd5', 'Qxd5', 'cxd4'],
      },
      {
        id: 'danish-sorensen',
        eco: 'C21',
        name: 'Danish Gambit: Sorensen Defense',
        turkishName: 'Sorensen Varyantı (4. Nxc3)',
        description: 'Beyaz tek piyon fedasıyla yetinip c3 piyonunu atla geri alır ve hızlı gelişir.',
        moves: ['e4', 'e5', 'd4', 'exd4', 'c3', 'dxc3', 'Nxc3'],
      },
    ],
  },
  {
    id: 'queens-gambit',
    eco: 'D30',
    name: "Queen's Gambit",
    turkishName: 'Vezir Gambiti (Queen\'s Gambit)',
    side: 'white',
    description:
      '1. d4 d5 sonrasında c4 ile merkez piyonuna baskı kurulan, stratejik derinliği yüksek klasik vezir piyonu açılışı.',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'],
    variants: [
      {
        id: 'qgd',
        eco: 'D30',
        name: "Queen's Gambit Declined",
        turkishName: 'Kabul Edilmemiş Vezir Gambiti (QGD)',
        description: 'Siyah 2...e6 ile d5 merkez piyonunu sağlam şekilde korur.',
        moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'],
      },
      {
        id: 'qga',
        eco: 'D20',
        name: "Queen's Gambit Accepted",
        turkishName: 'Kabul Edilmiş Vezir Gambiti (QGA)',
        description: 'Siyah c4 piyonunu alır ve açık taş oyunu ile c5 sürüşü arar.',
        moves: ['d4', 'd5', 'c4', 'dxc4', 'Nf3', 'Nf6', 'e3', 'e6', 'Bxc4'],
      },
      {
        id: 'slav',
        eco: 'D10',
        name: 'Slav Defense',
        turkishName: 'Slav Savunması (2...c6)',
        description: 'c8 filinin önünü kapatmadan d5 piyonunu c6 ile destekleyen kaya gibi savunma.',
        moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4'],
      },
    ],
  },
  {
    id: 'london-system',
    eco: 'D02',
    name: 'London System',
    turkishName: 'Londra Sistemi (London System)',
    side: 'white',
    description:
      'Bf4, e3 ve c3 piyon piramidiyle sağlam bir yapı kuran, öğrenmesi kolay ve her seviyede güvenilir bir sistem.',
    moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6'],
    variants: [
      {
        id: 'london-main',
        eco: 'D02',
        name: 'London System: Main Line',
        turkishName: 'Klasik Londra (d5\'e karşı)',
        description: 'e3-c3 piramidi ile d4 karesini koruyan standart Londra kurulumu.',
        moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6'],
      },
      {
        id: 'london-indian',
        eco: 'A45',
        name: 'London System vs Indian',
        turkishName: 'Hint Savunmasına Karşı Londra',
        description: '1...Nf6 2. Bf4 g6 yapısına karşı esnek ve güvenli gelişim şeması.',
        moves: ['d4', 'Nf6', 'Bf4', 'g6', 'e3', 'Bg7', 'Nf3', 'O-O'],
      },
    ],
  },
  {
    id: 'ruy-lopez',
    eco: 'C88',
    name: 'Ruy Lopez (Spanish Opening)',
    turkishName: 'İspanyol Açılışı (Ruy Lopez)',
    side: 'white',
    description:
      'Bb5 ile c6 atına baskı kurarak merkez e5 piyonunu hedef alan büyükustaların vazgeçilmez açılışı.',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
    variants: [
      {
        id: 'ruy-closed',
        eco: 'C88',
        name: 'Ruy Lopez: Closed',
        turkishName: 'Kapalı Ruy Lopez (Ana Devam)',
        description: '3...a6 sonrası filin a4-b3 hattında kaldığı klasik stratejik mücadele.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
      },
      {
        id: 'ruy-berlin',
        eco: 'C65',
        name: 'Ruy Lopez: Berlin Defense',
        turkishName: 'Berlin Savunması (3...Nf6)',
        description: 'Üst düzey turnuvalarda beraberliğe ve oyunsonu üstünlüğüne yönelik sağlam savunma.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4'],
      },
      {
        id: 'ruy-exchange',
        eco: 'C68',
        name: 'Ruy Lopez: Exchange Variation',
        turkishName: 'Değişim Varyantı (4. Bxc6)',
        description: 'Siyahın piyon yapısını bozup oyunsonu avantajı arayan doğrudan yaklaşım.',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6', 'dxc6'],
      },
    ],
  },
  {
    eco: 'C15',
    id: 'french-defense',
    name: 'French Defense',
    turkishName: 'Fransız Savunması (French Defense)',
    side: 'black',
    description:
      '1...e6 ve 2...d5 ile sağlam bir piyon zinciri kuran, Beyazın merkezine karşı güçlü karşı saldırı şansları sunan savunma.',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'],
    variants: [
      {
        id: 'french-winawer',
        eco: 'C15',
        name: 'French Defense: Winawer',
        turkishName: 'Winawer Varyantı (3...Bb4)',
        description: 'c3 atını açmaza alarak Beyazın merkezine baskı kuran keskin varyant.',
        moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'],
      },
      {
        id: 'french-advance',
        eco: 'C02',
        name: 'French Defense: Advance',
        turkishName: 'İlerleme Varyantı (3. e5)',
        description: 'Beyaz e5 ile alan kazanır; Siyah c5 ve Nc6 ile d4 piyon zincirine saldırır.',
        moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6'],
      },
      {
        id: 'french-rubinstein',
        eco: 'C10',
        name: 'French Defense: Rubinstein',
        turkishName: 'Rubinstein Varyantı (3...dxe4)',
        description: 'Siyah merkezi açarak sadeleşmeye ve sağlam gelişime gider.',
        moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4'],
      },
    ],
  },
  {
    id: 'caro-kann',
    eco: 'B12',
    name: 'Caro-Kann Defense',
    turkishName: 'Caro-Kann Savunması',
    side: 'black',
    description:
      '1...c6 ve 2...d5 ile beyaz kare filini içeride hapsetmeden sağlam bir piyon yapısı oluşturan güvenilir savunma.',
    moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5'],
    variants: [
      {
        id: 'caro-advance',
        eco: 'B12',
        name: 'Caro-Kann Defense: Advance',
        turkishName: 'İlerleme Varyantı (3. e5 Bf5)',
        description: 'Siyah c8 filini e6 sürmeden önce f5 karesinden oyuna sokar.',
        moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5'],
      },
      {
        id: 'caro-classical',
        eco: 'B18',
        name: 'Caro-Kann Defense: Classical',
        turkishName: 'Klasik Varyant (3. Nc3 dxe4)',
        description: 'Merkezde değişim sonrası Bf5 ile taş gelişimini tamamlayan klasik çizgi.',
        moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'],
      },
    ],
  },
  ...MORE_FEATURED_OPENINGS,
];

const ALL_OPENINGS: OpeningDefinition[] = [
  ...POPULAR_OPENINGS,
  ...JSON_OPENINGS,
  ...FEATURED_OPENINGS.flatMap((op) =>
    op.variants.map((v) => ({
      eco: v.eco,
      name: v.name,
      turkishName: `${op.turkishName}: ${v.turkishName}`,
      moves: v.moves,
    }))
  ),
];

/**
 * ECO Code descriptions dictionary for direct ECO lookups
 */
const ECO_DICTIONARY: Record<string, { name: string; turkishName: string }> = {
  B07: { name: 'Pirc Defense', turkishName: 'Pirc Savunması' },
  B90: { name: 'Sicilian Defense: Najdorf Variation', turkishName: 'Sicilya Savunması: Najdorf Varyantı' },
  B70: { name: 'Sicilian Defense: Dragon Variation', turkishName: 'Sicilya Savunması: Ejder Varyantı' },
  B20: { name: 'Sicilian Defense', turkishName: 'Sicilya Savunması' },
  C50: { name: 'Italian Game', turkishName: 'İtalyan Açılışı' },
  C53: { name: 'Italian Game: Giuoco Piano', turkishName: 'İtalyan Açılışı: Giuoco Piano' },
  C60: { name: 'Ruy Lopez', turkishName: 'İspanyol Açılışı (Ruy Lopez)' },
  C00: { name: 'French Defense', turkishName: 'Fransız Savunması' },
  B10: { name: 'Caro-Kann Defense', turkishName: 'Caro-Kann Savunması' },
  B01: { name: 'Scandinavian Defense', turkishName: 'İskandinav Savunması' },
  D00: { name: "Queen's Pawn Game", turkishName: 'Vezir Piyonu Açılışı' },
  D06: { name: "Queen's Gambit", turkishName: 'Vezir Gambiti' },
  D30: { name: "Queen's Gambit Declined", turkishName: 'Kabul Edilmemiş Vezir Gambiti' },
  D20: { name: "Queen's Gambit Accepted", turkishName: 'Kabul Edilmiş Vezir Gambiti' },
  D10: { name: 'Slav Defense', turkishName: 'Slav Savunması' },
  E60: { name: "King's Indian Defense", turkishName: 'Şah-Hint Savunması' },
  E20: { name: 'Nimzo-Indian Defense', turkishName: 'Nimzo-Hint Savunması' },
  A10: { name: 'English Opening', turkishName: 'İngiliz Açılışı' },
  A04: { name: 'Réti Opening', turkishName: 'Réti Açılışı' },
};

/**
 * Identifies the chess opening based on move sequence and optional PGN metadata.
 * Matches the longest matching sequence of moves.
 */
export function detectOpening(
  moves: string[],
  metadata?: GameMetadata | null
): OpeningInfo | null {
  // 1. Try to find longest matching prefix in POPULAR_OPENINGS
  let bestMatch: OpeningDefinition | null = null;
  let maxMatchedLength = 0;

  if (moves && moves.length > 0) {
    for (const def of ALL_OPENINGS) {
      if (def.moves.length === 0) continue;
      if (def.moves.length <= moves.length) {
        let matches = true;
        for (let i = 0; i < def.moves.length; i++) {
          if (moves[i] !== def.moves[i]) {
            matches = false;
            break;
          }
        }
        if (matches && def.moves.length > maxMatchedLength) {
          maxMatchedLength = def.moves.length;
          bestMatch = def;
        }
      }
    }
  }

  // 1b. Lichess chess-openings (position based, ~3,800 named lines). Use it when it reaches
  // deeper than the site's own list (own list keeps its Turkish names when it is as deep).
  const lichess = moves && moves.length > 0 ? detectLichessOpening(moves) : null;
  if (lichess && lichess.plies > maxMatchedLength) {
    return { eco: lichess.eco, name: lichess.name, turkishName: lichess.name };
  }

  if (bestMatch) {
    return {
      eco: bestMatch.eco,
      name: bestMatch.name,
      turkishName: bestMatch.turkishName,
      moves: bestMatch.moves,
    };
  }

  // 2. Fall back to metadata headers if available
  if (metadata?.eco) {
    const known = ECO_DICTIONARY[metadata.eco];
    const name = metadata.opening || known?.name || `ECO ${metadata.eco}`;
    const turkishName = known?.turkishName || name;

    return {
      eco: metadata.eco,
      name,
      turkishName,
    };
  }

  if (metadata?.opening) {
    return {
      eco: 'ECO',
      name: metadata.opening,
      turkishName: metadata.opening,
    };
  }

  return null;
}

/**
 * Checks whether the move at moveIndex is part of standard opening theory (Book move).
 */
export function isBookMove(playedSans: string[], moveIndex: number): boolean {
  if (moveIndex < 0 || moveIndex >= playedSans.length) return false;

  // Lichess chess-openings + popular continuations (position based => transpositions are book too)
  return isLichessBookMove(playedSans, moveIndex) || isCuratedBookMove(playedSans, moveIndex);
}

/**
 * True for moves on a NAMED line. Other book moves are only popular among strong players, so the
 * classifier accepts them as "Kitap" with a much smaller evaluation loss.
 */
export function isNamedTheoryMove(playedSans: string[], moveIndex: number): boolean {
  return isNamedBookPosition(playedSans, moveIndex) || isCuratedBookMove(playedSans, moveIndex);
}

function isCuratedBookMove(playedSans: string[], moveIndex: number): boolean {
  // 1. Check against the site's own curated ALL_OPENINGS database
  for (const def of ALL_OPENINGS) {
    if (def.moves.length > moveIndex) {
      let matches = true;
      for (let i = 0; i <= moveIndex; i++) {
        if (def.moves[i] !== playedSans[i]) {
          matches = false;
          break;
        }
      }
      if (matches) return true;
    }
  }

  // 2. Standard first plies theory fallback
  if (moveIndex === 0) {
    return ['e4', 'd4', 'c4', 'Nf3', 'g3', 'f4', 'b3', 'Nc3'].includes(playedSans[0]);
  }
  if (moveIndex === 1) {
    const w = playedSans[0];
    const b = playedSans[1];
    if (w === 'e4' && ['c5', 'e5', 'e6', 'c6', 'd6', 'd5', 'Nf6', 'g6', 'b6'].includes(b)) return true;
    if (w === 'd4' && ['d5', 'Nf6', 'e6', 'g6', 'c5', 'd6', 'f5'].includes(b)) return true;
    if (w === 'c4' && ['e5', 'c5', 'Nf6', 'e6', 'c6'].includes(b)) return true;
    if (w === 'Nf3' && ['d5', 'Nf6', 'c5', 'g6'].includes(b)) return true;
  }

  return false;
}

