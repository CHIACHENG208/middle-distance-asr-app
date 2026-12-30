import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { mergeBuiltinWorkouts } from '../../../domain/workouts/builtinWorkouts';
import { sessionPlanOf } from '../../../domain/workouts/planBlocks';
import { SKIPPED_TEXT, tiredBlocks, tiredPlanOf } from '../../../domain/workouts/tiredPlan';
import { normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import { estimateWorkoutVolumeAndLoad } from '../../../engine/analyticsEngine';
import { isSkippedWhenTired, oldWorkoutDose } from '../../../engine/core/fatigueReduction';
import { stepsOf } from '../../../engine/core/runSteps';
import { calculateWorkoutPrescription } from '../../../engine/paceCalculator';
import V2BlockCardList from '../components/V2BlockCardList';

const ALL = mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS);
const W = (id) => ALL.find((w) => w.id === id);
const nobody = { id: '', name: '' };
const words = (workout, readiness) => renderToStaticMarkup(<V2BlockCardList workout={workout} athlete={nobody} readiness={readiness} />)
  .replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const display = (id) => calculateWorkoutPrescription(nobody, W(id), 'fatigued').structureInfo;

describe('偏疲勞減量：教練端和選手端一樣', () => {
  // 一段一段比：把教練端用的減量內容當成一般課表畫出來，要和選手端減量日的畫面一字不差
  it.each(ALL.map((w) => [w.id, w]))('%s 每一段的內容都和選手看到的一樣', (_, w) => {
    for (const block of normalizeWorkoutToV2(w).blocks) {
      const one = { ...w, schemaVersion: 2, restNote: '', blocks: [block] };
      const student = words(one, 'fatigued');
      if (isSkippedWhenTired(block)) {
        expect(tiredBlocks([block])).toEqual([]);
        expect(student).toContain(SKIPPED_TEXT.split('，')[1]);
      } else {
        expect(words({ ...one, blocks: tiredBlocks([block]) }, 'normal')).toBe(student);
      }
    }
    const info = display(w.id);
    expect(info.display).toBeTruthy();
    expect(info.display).not.toMatch(/多區塊|undefined|NaN/);
  });

  it('恢復課也會減，文字和選手端相同', () => {
    expect(display('fd05')).toMatchObject({ isAdjusted: true, display: '13 分 30 秒（原 18 分）' });
    expect(display('w14').display).toBe('19 分 ＋ 4×100m 漸速');
    expect(display('w22').display).toBe('11 分 30 秒 ＋ 2×100m 漸速 ＋ 150m');
  });

  it('會略過的段落要寫出來；不減的課照原本的寫', () => {
    expect(display('w21').display).toBe('3×20m ＋ 跨步跳先不做');
    expect(display('p03')).toMatchObject({ display: '跳躍先不做', isAdjusted: true });
    expect(display('wu-speed')).toMatchObject({ isAdjusted: false, reductionLabel: '這份不減量', display: W('wu-speed').structure.standardText });
  });

  it('動作清單寫減量後的組數，略過的那段不列動作', () => {
    const segments = calculateWorkoutPrescription(nobody, W('h12'), 'fatigued').segments;
    expect(segments[0].exercises).toEqual([SKIPPED_TEXT]);
    expect(segments[1].exercises[0]).toContain('登階 2×6');
    expect(W('h12').segments[1].exercises[0]).toContain('登階 3×6');
  });

  it('預定趟數跟著選手看到的減', () => {
    const reps = (id) => sessionPlanOf({ id: 's', blocks: [{ id: 'b', category: 'main', mode: 'workout', workoutId: id, readiness: 'fatigued' }] }, new Map(ALL.map((w) => [w.id, w]))).plannedReps;
    expect([reps('w14'), reps('w08')]).toEqual([4, 3]);
  });

  it('舊課表估跑量的份量，和選手看到的分鐘、趟數相同', () => {
    const steps = (id) => tiredBlocks(normalizeWorkoutToV2(W(id)).blocks).map(stepsOf);
    expect(oldWorkoutDose('w14', true).easySec).toBe(steps('w14')[0][0].durationSec);
    expect(oldWorkoutDose('w15', true)).toEqual({ easyMin: steps('w15')[0][0].durationSec / 60, reps300: steps('w15')[1][0].reps, reps200: steps('w15')[1][1].reps });
    expect(oldWorkoutDose('w16', true).reps).toBe(steps('w16')[0][0].reps);
    expect(oldWorkoutDose('w17', true).minutes).toBe((2 * steps('w17')[0].reduce((sum, s) => sum + s.reps * s.durationSec, 0)) / 60);
    expect(oldWorkoutDose('w22', true)).toEqual({ easyMin: steps('w22')[0][0].durationSec / 60, reps100: steps('w22')[1][0].reps, reps150: steps('w22')[2][0].reps });
  });

  it('整份先不做時，不估跳躍的時間和負荷', () => {
    const athlete = { id: 'a', name: '測試甲', groupId: 'jumps' };
    for (const id of ['p03', 'j11']) {
      expect(tiredPlanOf(W(id)).allSkipped).toBe(true);
      expect(estimateWorkoutVolumeAndLoad(athlete, W(id), 'fatigued').durationMin).toBeLessThan(estimateWorkoutVolumeAndLoad(athlete, W(id), 'normal').durationMin / 2);
    }
  });
});
