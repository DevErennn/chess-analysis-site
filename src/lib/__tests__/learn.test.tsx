import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { LEARN_LEVELS, LEARN_MODULES } from '../../data/curriculum';
import { LearnView } from '../../components/learn/LearnView';
import { LessonPlayer } from '../../components/learn/LessonPlayer';
import { resolveHistoryView } from '../appView';
import {
  checkLessonMove,
  lessonChess,
  movesFrom,
  nextLesson,
  parseLearnProgress,
  percentDone,
  splitMarks,
  type LearnModule,
  type LessonStep,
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
          expect(checkLessonMove(step, a.slice(0, 2), a.slice(2, 4)).kind, `${name} ${a}`).toBe('correct');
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
