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
