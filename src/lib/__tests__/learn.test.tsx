import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { LEARN_LEVELS, LEARN_MODULES } from '../../data/curriculum';
import { LearnView } from '../../components/learn/LearnView';
import { LessonPlayer } from '../../components/learn/LessonPlayer';
import { resolveHistoryView } from '../appView';
import {
  checkLessonMove,
  chooseDefence,
  lessonChess,
  movesFrom,
  nextLesson,
  parseLearnProgress,
  percentDone,
  splitMarks,
  type LearnModule,
  type LessonStep,
  type MateStep,
  type MoveStep,
} from '../learn';

const lessons = LEARN_MODULES.flatMap((m) => m.lessons);
const steps = lessons.flatMap((l) => l.steps.map((step, i) => ({ step, name: `${l.id}#${i + 1}` })));
const SQUARE = /^[a-h][1-8]$/;
const hasMarks = (s: LessonStep) =>
  Boolean(s.reach) || [...Object.values(s.arrows ?? {}), ...Object.values(s.squares ?? {})].some((v) => splitMarks(v).length > 0);

describe('ders içeriği', () => {
  it('altı seviye vardır, modül ve ders kimlikleri benzersizdir', () => {
    expect(LEARN_LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const ids of [LEARN_MODULES.map((m) => m.id), lessons.map((l) => l.id)]) {
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('her ders anlatımla başlar, ortasında soru vardır ve anlatımlar işaretlidir', () => {
    for (const l of lessons) {
      expect(l.steps[0].kind, l.id).toBe('explain');
      expect(l.steps.slice(1, -1).some((s) => s.kind !== 'explain'), l.id).toBe(true);
      expect(l.steps.some((s) => s.arrows), l.id).toBe(true);
    }
    for (const { step, name } of steps) if (step.kind === 'explain') expect(hasMarks(step), name).toBe(true);
  });

  it('metinler en fazla üç cümledir', () => {
    for (const { step, name } of steps) {
      expect(step.text.split(/[.!?]”?(?=\s+[^\sa-z]|$)/).filter((s) => s.trim()).length, name).toBeLessThanOrEqual(3);
    }
    for (const l of lessons) expect(l.benefit.length, l.id).toBeLessThanOrEqual(100);
  });

  it('konumlar, işaretler ve cevaplar geçerlidir', () => {
    for (const { step, name } of steps) {
      expect(() => lessonChess(step.fen), name).not.toThrow();
      for (const v of Object.values(step.squares ?? {})) for (const s of splitMarks(v)) expect(s, name).toMatch(SQUARE);
      for (const v of Object.values(step.arrows ?? {})) for (const a of splitMarks(v)) expect(a, name).toMatch(/^([a-h][1-8]){2}$/);
      if (step.reach) expect(movesFrom(step.fen, step.reach).length, name).toBeGreaterThan(0);
      if (step.kind === 'squares') for (const s of step.answers) expect(s, name).toMatch(SQUARE);
      if (step.kind === 'move') {
        expect(step.answers.length, name).toBeGreaterThan(0);
        for (const a of step.answers) {
          expect(checkLessonMove(step, a.slice(0, 2), a.slice(2, 4), a[4]).kind, `${name} ${a}`).toBe('correct');
        }
        const chess = lessonChess(step.fen);
        chess.move(step.answers[0]);
        for (const { reply, answers } of step.then ?? []) {
          expect(() => chess.move(reply), name).not.toThrow();
          for (const a of answers) expect(chess.moves({ verbose: true }).map((m) => m.lan), name).toContain(a);
          chess.move(answers[0]);
        }
      }
    }
  });

  it('“kazanç” dersindeki mat örneği gerçekten mattır', () => {
    const chess = lessonChess('6k1/5ppp/8/8/8/8/q4PPP/3R2K1 w - - 0 1');
    chess.move('Rd8');
    expect(chess.isCheckmate()).toBe(true);
  });
});

describe('şah, mat ve beraberlik modülü', () => {
  const stepOf = (id: string, no: number) => lessons.find((l) => l.id === id)!.steps[no - 1];
  const after = (id: string, no: number, answer = 0) => {
    const chess = lessonChess(stepOf(id, no).fen);
    chess.move((stepOf(id, no) as MoveStep).answers[answer]);
    return chess;
  };
  const checkers = (chess: ReturnType<typeof lessonChess>) => {
    const king = chess.findPiece({ type: 'k', color: chess.turn() })[0];
    return chess.attackers(king, chess.turn() === 'w' ? 'b' : 'w').length;
  };

  it('mat soruları mattır ve başka mat hamlesi yoktur', () => {
    for (const [id, no] of [['double-check', 5], ['checkmate', 2], ['checkmate', 4], ['checkmate', 5], ['stalemate', 2]] as const) {
      const step = stepOf(id, no) as MoveStep;
      const mates = lessonChess(step.fen).moves({ verbose: true }).filter((m) => m.san.endsWith('#')).map((m) => m.lan);
      expect(mates, `${id}#${no}`).toEqual(step.answers);
    }
    for (const no of [1, 3]) expect(lessonChess(stepOf('checkmate', no).fen).isCheckmate()).toBe(true);
  });

  it('şah ve çifte şah örnekleri doğrudur', () => {
    for (const a of [0, 1]) {
      expect(checkers(after('check', 2, a))).toBe(1);
      expect(checkers(after('double-check', 3, a))).toBe(2);
    }
    expect(checkers(lessonChess(stepOf('double-check', 2).fen))).toBe(2);
    for (const no of [3, 4, 5]) expect(lessonChess(stepOf('check', no).fen).isCheck()).toBe(true);
  });

  it('pat ve beraberlik örnekleri doğrudur', () => {
    expect(lessonChess(stepOf('stalemate', 1).fen).isStalemate()).toBe(true);
    expect(lessonChess(stepOf('stalemate', 3).fen).isStalemate()).toBe(false);
    const trap = lessonChess(stepOf('stalemate', 2).fen);
    trap.move('Qg6');
    expect(trap.isStalemate()).toBe(true);
    const blockade = after('stalemate', 4);
    blockade.move('Ke3');
    expect(blockade.isStalemate()).toBe(true);
    expect(lessonChess(stepOf('draws', 1).fen).isInsufficientMaterial()).toBe(true);
    expect(after('draws', 2).isInsufficientMaterial()).toBe(true);
  });

  it('sürekli şahta siyahın her cevabı zorunludur', () => {
    const chess = after('draws', 5);
    for (const [reply, check] of [['Kh7', 'Qh5+'], ['Kg8', 'Qe8+'], ['Kh7', 'Qh5+']]) {
      expect(chess.moves()).toEqual([reply]);
      chess.move(reply);
      expect(chess.move(check).san).toBe(check);
    }
  });
});

describe('özel kurallar modülü', () => {
  const stepOf = (id: string, no: number) => lessons.find((l) => l.id === id)!.steps[no - 1];
  const sans = (id: string, no: number) => lessonChess(stepOf(id, no).fen).moves();
  const after = (id: string, no: number, move: string) => {
    const chess = lessonChess(stepOf(id, no).fen);
    chess.move(move);
    return chess;
  };

  it('rok örnekleri kurallara uyar', () => {
    for (const no of [1, 3, 4]) {
      expect(sans('castling-rules', no), String(no)).toContain('O-O-O');
      expect(sans('castling-rules', no).includes('O-O'), String(no)).toBe(no === 4);
    }
    expect(sans('castling-rules', 2)).not.toContain('O-O');
    // Fil a3'e gelince siyah rok yapamaz; başka bir fil hamlesinden sonra yapabilir.
    expect(after('castling-rules', 5, 'Ba3').moves()).not.toContain('O-O');
    expect(after('castling-rules', 5, 'Bc1').moves()).toContain('O-O');
  });

  it('geçerken alma yalnızca son oynanan piyona yapılır', () => {
    expect(sans('en-passant', 4).filter((m) => m.includes('x'))).toEqual(['exf6']);
    expect(after('en-passant', 3, 'bxc6').get('c5')).toBeUndefined();
  });

  it('terfide taş seçimi önemlidir', () => {
    const fork = stepOf('promotion', 4) as MoveStep;
    expect(checkLessonMove(fork, 'e7', 'e8', 'n').kind).toBe('correct');
    expect(checkLessonMove(fork, 'e7', 'e8', 'q').kind).toBe('wrong');
    expect(after('promotion', 4, 'e8=N').isCheck()).toBe(true);
    for (const m of ['a8=Q', 'a8=R']) expect(after('promotion', 2, m).isCheckmate()).toBe(true);
    expect(after('promotion', 5, 'c8=Q').isStalemate()).toBe(true);
    const rook = after('promotion', 5, 'c8=R');
    expect(rook.moves()).toEqual(['Ka6']);
    rook.move('Ka6');
    rook.move('Ra8');
    expect(rook.isCheckmate()).toBe(true);
  });
});

describe('temel matlar modülü', () => {
  const stepOf = (id: string, no: number) => lessons.find((l) => l.id === id)!.steps[no - 1];

  it('merdiven sorusu adım adım matla biter', () => {
    const step = stepOf('ladder-mate', 2) as MoveStep;
    const chess = lessonChess(step.fen);
    chess.move(step.answers[0]);
    for (const { reply, answers } of step.then!) {
      expect(chess.isCheck()).toBe(true);
      chess.move(reply);
      chess.move(answers[0]);
    }
    expect(chess.isCheckmate()).toBe(true);
  });

  it('tek hamlelik mat ve pat örnekleri doğrudur', () => {
    for (const no of [2, 4]) {
      const step = stepOf('edge-mates', no) as MoveStep;
      const mates = lessonChess(step.fen).moves({ verbose: true }).filter((m) => m.san.endsWith('#')).map((m) => m.lan);
      expect(mates).toEqual(step.answers);
    }
    expect(lessonChess(stepOf('edge-mates', 1).fen).isCheckmate()).toBe(true);
    expect(lessonChess(stepOf('queen-mate', 3).fen).isStalemate()).toBe(true);
    const step = stepOf('queen-mate', 4) as MoveStep;
    for (const a of step.answers) {
      const chess = lessonChess(step.fen);
      chess.move(a);
      expect(chess.moves(), a).toEqual(['Kh8']);
      chess.move('Kh8');
      expect(chess.move('Qg7').san, a).toBe('Qg7#');
    }
  });

  it('mat pratikleri hamle sınırı içinde kazanılabilir', () => {
    const solutions: Record<string, string> = {
      'ladder-mate': 'a1a5 h1h4 a5a3 h4d4 a3e3',
      'edge-mates': 'a1a5 b2b6 a5a7 b6b8',
      'rook-mate': 'a1a7 e5d6 a7c7 c7c5 c5f5 f5f8',
      'queen-mate': 'g1f2 a1a5 f2f3 a5b4 f3e2 e2d3 b4d2',
    };
    const practices = lessons.flatMap((l) => l.steps.filter((s): s is MateStep => s.kind === 'mate').map((step) => ({ id: l.id, step })));
    expect(practices.map((x) => x.id).sort()).toEqual(Object.keys(solutions).sort());
    for (const { id, step } of practices) {
      const moves = solutions[id].split(' ');
      expect(moves.length).toBeLessThanOrEqual(step.maxMoves);
      const chess = lessonChess(step.fen);
      for (const m of moves) {
        chess.move(m);
        const reply = chooseDefence(chess.fen());
        if (reply) chess.move(reply.san);
      }
      expect(chess.isCheckmate(), id).toBe(true);
    }
  });

  it('kaçan şah korumasız taşı alır', () => {
    expect(chooseDefence('8/8/3k4/4Q3/8/8/1R6/6K1 b - - 0 1')?.san).toBe('Kxe5');
  });
});

describe('temel taktikler modülü', () => {
  const stepOf = (id: string, no: number) => lessons.find((l) => l.id === id)!.steps[no - 1];
  const play = (fen: string, moves: string) => {
    const chess = lessonChess(fen);
    for (const m of moves.split(' ')) chess.move(m);
    return chess;
  };

  it('anlatımda söylenen matlar doğrudur', () => {
    expect(play(stepOf('deflection', 1).fen, 'Qa5 Qxa5 Re8').isCheckmate()).toBe(true);
    expect(play(stepOf('deflection', 3).fen, 'Rxc5 Rxc5 Re8').isCheckmate()).toBe(true);
    expect(play(stepOf('remove-defender', 3).fen, 'Bxf6 gxf6 Qxh7').isCheckmate()).toBe(true);
    for (const [id, no] of [['deflection', 4], ['remove-defender', 4]] as const) {
      const step = stepOf(id, no) as MoveStep;
      const line = [step.answers[0], ...step.then!.flatMap((t) => [t.reply, t.answers[0]])].join(' ');
      expect(play(step.fen, line).isCheckmate(), id).toBe(true);
    }
  });

  it('kazanıldığı söylenen taş, siyahın her cevabından sonra karşılıksız alınabilir', () => {
    const cases: Array<[id: string, no: number, move: string | null, target: string]> = [
      ['fork', 1, null, 'a8'],
      ['fork', 2, 'b5c7', 'a8'],
      ['fork', 5, 'd1d5', 'a8'],
      ['skewer', 1, null, 'e8'],
      ['skewer', 2, 'a1a7', 'g7'],
      ['skewer', 3, null, 'h8'],
      ['skewer', 4, 'f1g2', 'a8'],
    ];
    for (const [id, no, move, target] of cases) {
      const chess = lessonChess(stepOf(id, no).fen);
      if (move) chess.move(move);
      expect(chess.isCheck(), id).toBe(true);
      for (const reply of chess.moves({ verbose: true })) {
        const next = lessonChess(reply.after);
        const capture = next.moves({ verbose: true }).find((m) => m.to === target && m.captured);
        expect(capture, `${id}#${no} ${reply.san}`).toBeDefined();
        const recapture = lessonChess(capture!.after).moves({ verbose: true }).some((m) => m.to === target);
        expect(recapture, `${id}#${no} ${reply.san} geri alış`).toBe(false);
      }
    }
  });

  it('açarak saldırıda siyah veziri her cevapta kaybeder', () => {
    const chess = lessonChess(stepOf('discovered-attack', 1).fen);
    chess.move('Bb5+');
    for (const reply of chess.moves({ verbose: true })) {
      const captures = lessonChess(reply.after).moves({ verbose: true });
      expect(captures.some((m) => m.captured === 'q'), reply.san).toBe(true);
    }
  });
});

describe('basit oyun sonları modülü', () => {
  const stepOf = (id: string, no: number) => lessons.find((l) => l.id === id)!.steps[no - 1];

  it('opozisyonla kurtarış gerçekten patla biter', () => {
    const chess = lessonChess(stepOf('opposition', 5).fen);
    for (const m of ['Kd8', 'e7+', 'Ke8', 'Ke6']) chess.move(m);
    expect(chess.isStalemate()).toBe(true);
  });

  it('anlatımdaki kale matı ve omuzlama doğrudur', () => {
    const mate = lessonChess(stepOf('rook-mate', 3).fen);
    expect(mate.move('Ra1').san).toBe('Ra1#');
    const blocked = movesFrom(stepOf('shouldering', 1).fen, 'c6').map((m) => m.to);
    for (const s of ['d5', 'd6']) expect(blocked).not.toContain(s);
  });
});

describe('hamle denetimi', () => {
  const step = lessons.find((l) => l.id === 'king')!.steps[4] as MoveStep;
  it('doğru, yanlış ve kural dışı hamleyi ayırır', () => {
    expect(checkLessonMove(step, 'e2', 'd1').kind).toBe('correct');
    expect(checkLessonMove(step, 'e2', 'f1').kind).toBe('wrong');
    expect(checkLessonMove(step, 'e2', 'd3').kind).toBe('illegal');
  });
});

describe('ilerleme', () => {
  const lesson = (id: string) => ({ id, title: id, benefit: '', steps: [] });
  const mods: LearnModule[] = [
    { id: 'a', title: '', summary: '', lessons: [lesson('1'), lesson('2')] },
    { id: 'b', title: '', summary: '', lessons: [] },
  ];

  it('yüzde modüllerin ortalamasıdır, hazırlanan modüller de sayılır', () => {
    expect(percentDone(mods, new Set())).toBe(0);
    expect(percentDone(mods, new Set(['1']))).toBe(25);
    expect(percentDone([mods[0]], new Set(['1', '2']))).toBe(100);
    expect(percentDone(mods, new Set(['1', '2']))).toBe(50);
  });

  it('sıradaki ders bulunur, hepsi bitince null döner', () => {
    expect(nextLesson(mods, new Set(['1']))?.id).toBe('2');
    expect(nextLesson(mods, new Set(['1', '2']))).toBeNull();
  });

  it('bozuk kayıt ekranı çökertmez', () => {
    for (const raw of [null, '{bozuk', 'null', '5', '{"done":3}']) expect(parseLearnProgress(raw).size).toBe(0);
    expect([...parseLearnProgress('{"done":["board",4]}')]).toEqual(['board']);
  });
});

describe('ders ekranları', () => {
  it('çizilir ve tarayıcı geçmişinden açılabilir', () => {
    expect(renderToString(<LearnView onBack={() => {}} />)).toContain('Tahta ve Taşlar');
    const noop = () => {};
    const html = renderToString(
      <LessonPlayer lesson={lessons[0]} moduleTitle="M" modulePercent={0} totalPercent={0} hasNext onComplete={noop} onNext={noop} onExit={noop} />
    );
    expect(html).toContain('Kazancın:');
    expect(resolveHistoryView('learn', false)).toBe('learn');
  });
});
