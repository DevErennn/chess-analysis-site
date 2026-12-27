import type { LearnLevel, LearnModule } from '../lib/learn';
import { basicEndgames } from './lessons/basicEndgames';
import { basicMates } from './lessons/basicMates';
import { basicTactics } from './lessons/basicTactics';
import { boardAndPieces } from './lessons/boardAndPieces';
import { calculation } from './lessons/calculation';
import { checkAndDraw } from './lessons/checkAndDraw';
import { classicGames } from './lessons/classicGames';
import { dynamicStatic } from './lessons/dynamicStatic';
import { openingPrinciples } from './lessons/openingPrinciples';
import { openingTheory } from './lessons/openingTheory';
import { pawnStructures } from './lessons/pawnStructures';
import { plansAndTrades } from './lessons/plansAndTrades';
import { positionalPlay } from './lessons/positionalPlay';
import { prophylaxis } from './lessons/prophylaxis';
import { repertoire } from './lessons/repertoire';
import { rookEndgames } from './lessons/rookEndgames';
import { complexEndgames } from './lessons/complexEndgames';
import { gameAnalysis } from './lessons/gameAnalysis';
import { opponentPrep } from './lessons/opponentPrep';
import { novelties } from './lessons/novelties';
import { tournament } from './lessons/tournament';
import { specialRules } from './lessons/specialRules';
import { msg } from '../i18n';

export const LEARN_LEVELS: LearnLevel[] = [
  {
    id: 1,
    title: msg('Temeller'),
    focus: msg('Kuralları öğren, ilk matını yap.'),
    modules: [
      boardAndPieces,
      checkAndDraw,
      specialRules,
      basicMates,
    ],
  },
  {
    id: 2,
    title: msg('Prensipler ve Taktikler'),
    focus: msg('Açılışı sağlam kur, taktikle taş kazan.'),
    modules: [
      openingPrinciples,
      basicTactics,
      basicEndgames,
    ],
  },
  {
    id: 3,
    title: msg('Strateji'),
    focus: msg('Konumu oku, plan kur.'),
    modules: [
      pawnStructures,
      positionalPlay,
      repertoire,
      rookEndgames,
    ],
  },
  {
    id: 4,
    title: msg('Planlama ve Hesaplama'),
    focus: msg('Uzun vadeli düşün, disiplinli hesapla.'),
    modules: [
      plansAndTrades,
      calculation,
      prophylaxis,
      dynamicStatic,
      classicGames,
    ],
  },
  {
    id: 5,
    title: msg('Derinleşme'),
    focus: msg('Teoriyi derinleştir, hata payını azalt.'),
    modules: [
      openingTheory,
      complexEndgames,
      gameAnalysis,
    ],
  },
  {
    id: 6,
    title: msg('Turnuva Oyuncusu'),
    focus: msg('Rakibe hazırlan, turnuvayı yönet.'),
    modules: [
      opponentPrep,
      novelties,
      tournament,
    ],
  },
];

export const LEARN_MODULES: LearnModule[] = LEARN_LEVELS.flatMap((l) => l.modules);
