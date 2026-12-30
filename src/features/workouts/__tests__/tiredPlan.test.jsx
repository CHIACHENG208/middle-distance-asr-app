import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { mergeBuiltinWorkouts } from '../../../domain/workouts/builtinWorkouts';
import { sessionPlanOf } from '../../../domain/workouts/planBlocks';
import { SKIPPED_TEXT, tiredBlocks, tiredPlanOf } from '../../../domain/workouts/tiredPlan';
import { JUMP_TIRED_PLANS } from '../../../data/jumpTiredPlans';
import { ownTiredVersion } from '../../../domain/workouts/tiredVersion';
import { formatV2WorkoutForLine } from '../../../domain/workouts/workoutFormatter';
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
  it.each(ALL.filter((w) => !JUMP_TIRED_PLANS[w.id]).map((w) => [w.id, w]))('%s 每一段的內容都和選手看到的一樣', (_, w) => {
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
    for (const id of ['p03']) {
      expect(tiredPlanOf(W(id)).allSkipped).toBe(true);
      expect(estimateWorkoutVolumeAndLoad(athlete, W(id), 'fatigued').durationMin).toBeLessThan(estimateWorkoutVolumeAndLoad(athlete, W(id), 'normal').durationMin / 2);
    }
  });
});

describe('J01–J16：照課表原本寫的減量建議', () => {
  const jumps = ALL.filter((w) => JUMP_TIRED_PLANS[w.id]);

  it('16 份都有，也都套用得到', () => {
    expect(jumps).toHaveLength(16);
    for (const w of jumps) expect(ownTiredVersion(w), w.id).toBeTruthy();
  });

  it.each(jumps.map((w) => [w.id, w]))('%s 選手、教練、LINE 的動作一樣', (_, w) => {
    const student = words(w, 'fatigued');
    const coach = calculateWorkoutPrescription(nobody, w, 'fatigued');
    const line = formatV2WorkoutForLine(normalizeWorkoutToV2(w), nobody, { fatigued: true });
    const own = ownTiredVersion(w);
    own.blocks.forEach((b, i) => {
      if (isSkippedWhenTired(b)) {
        expect(coach.segments[i].exercises).toEqual([b.skipText]);
        expect(student).toContain(b.skipText);
        expect(line).toContain('（今天先不做）');
        return;
      }
      const items = b.type === 'run' ? b.compoundText.split('；') : b.items.map((it) => it.name);
      for (const name of items) {
        expect(student).toContain(name.replace(/ +/g, ' '));
        expect(line).toContain(name);
        expect(coach.segments[i].exercises.join('｜')).toContain(name);
      }
    });
    if (own.tiredNote) expect([student.includes(own.tiredNote), line.includes(own.tiredNote)]).toEqual([true, true]);
    expect(coach.structureInfo.display).not.toMatch(/undefined|NaN/);
  });

  it('不會比原本多：每個動作的組數、次數都不超過原課表', () => {
    for (const w of jumps) {
      const before = normalizeWorkoutToV2(w).blocks;
      ownTiredVersion(w).blocks.forEach((b, i) => {
        if (isSkippedWhenTired(b) || !b.items) return;
        for (const it of b.items) {
          const src = (before[i]?.items || before.flatMap((x) => x.items || [])).find((x) => x.name === it.name);
          if (!src) continue;
          expect(it.sets, `${w.id} ${it.name}`).toBeLessThanOrEqual(src.sets);
          expect(Number(it.repsValue ?? it.reps ?? it.value ?? 0), `${w.id} ${it.name}`).toBeLessThanOrEqual(Number(src.repsValue ?? src.reps ?? src.value ?? 0));
        }
      });
    }
  });

  it('幾個關鍵的量', () => {
    const j = (id) => words(W(id), 'fatigued');
    expect(j('j02')).toContain('1/4 蹲 3×4下');
    expect(j('j07')).toContain('慢速腿後收：2 組（離心 8 秒 ＋ 向心 8 秒 × 3 下）');
    expect(j('j09')).toContain('每站 20 秒，做 3 圈');
    expect(j('j14')).toContain('5×800m');
    // 少 1 組、次數乘 0.8（使用者 2026-12-30 決定）
    expect(j('j05')).toContain('跨步跳 2×5 下');
    expect(j('j06')).toContain('橋式腿後控制 3×6下');
    expect(j('j06')).toContain('橋式腿後控制 2×10、');
    expect(j('j11')).toContain('單腳藥球支撐 2×20 下');
    expect(j('j12')).not.toContain('Pogo jump');
  });

  it('J01 的上肢不取消，放在最後的輔助訓練，做 2 組', () => {
    const own = ownTiredVersion(W('j01'));
    expect(own.tiredNote).toBe('');
    expect(own.blocks).toHaveLength(3);
    expect(own.blocks[2]).toMatchObject({ title: '輔助訓練', items: [{ name: '單手臥推', sets: 2, repsValue: 2, measureMode: 'per_side', refLift: 'benchPress' }, {}] });
    expect(words(W('j01'), 'fatigued')).toContain('三頭肌 2×5、站姿啞鈴划船 2×8、側平舉 2×8');
    expect(own.blocks.slice(0, 2).flatMap((b) => b.items).some((it) => it.name === '單手臥推')).toBe(false);
  });

  it('J14 的慢跑是 800m、操場 4 圈；雲端存的舊寫法讀出來也一樣，教練改過的不動', () => {
    const w = ALL_DEFAULT_WORKOUTS.concat(ALL).find((x) => x.id === 'j14');
    const stored = (line) => mergeBuiltinWorkouts([{ ...w, segments: w.segments.map((s, i) => (i ? { ...s, exercises: [line, ...s.exercises.slice(1)] } : s)) }]).find((x) => x.id === 'j14');
    const old = stored('慢跑 2 圈、休 4 分 × 5');
    expect(words(old, 'normal')).toContain('慢跑 800m（操場 4 圈）、休 4 分 × 5');
    expect(ownTiredVersion(old)).toBeTruthy();
    expect(words(old, 'fatigued')).not.toContain('2 圈');
    const edited = stored('慢跑 3 圈、休 4 分 × 5');
    expect(edited.segments[1].exercises[0]).toBe('慢跑 3 圈、休 4 分 × 5');
    expect(ownTiredVersion(edited)).toBeNull();
  });

  it('教練改過動作就不套用，照一般減量，免得減錯', () => {
    const w = W('j03');
    const segments = w.segments.map((s, i) => (i ? s : { ...s, exercises: ['深蹲：4×8', ...s.exercises.slice(1)] }));
    expect(ownTiredVersion({ ...w, segments })).toBeNull();
    const v2 = normalizeWorkoutToV2(w);
    expect(ownTiredVersion(v2)).toBeTruthy();
    const edited = { ...v2, blocks: v2.blocks.map((b, i) => (i ? b : { ...b, items: b.items.slice(1) })) };
    expect(ownTiredVersion(edited)).toBeNull();
    expect(words(edited, 'fatigued')).not.toContain('今天比較累，這段先不做');
  });

  it('一般日子的內容不變', () => {
    expect(words(W('j03'), 'normal')).toContain('Nordic');
  });
});
