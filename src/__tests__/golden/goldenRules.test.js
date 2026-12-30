/**
 * 黃金測試（六）：分界剛好落在哪一邊、課表怎麼排序、減量每一種組數怎麼減。
 * 這些是其他黃金測試的虛構選手碰不到的數字。說明與更新方式同 goldenWorkouts.test.js。
 */
import { describe, expect, it } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { formatV2WorkoutForLine } from '../../domain/workouts/workoutFormatter';
import { mergeBuiltinWorkouts } from '../../domain/workouts/builtinWorkouts';
import { techDoseText } from '../../domain/workouts/jumpSession';
import { suppDose } from '../../domain/workouts/supp';
import { estimateWorkoutVolumeAndLoad } from '../../engine/analyticsEngine';
import { orchestrateReadiness } from '../../engine/core/readinessOrchestrator';
import { computeReadinessScore, normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { buildStructureText, filterWorkouts } from '../../engine/paceCalculator';
import { diagnoseProfile } from '../../engine/physiology';
import { RAW_ATHLETES, SHORT_NAMES } from './goldenAthletes';
import { groupedLines, linesOf, matchGolden } from './goldenFormat';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const builtin = mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS);

describe('分界、排序和減量規則', () => {
  it('速度型、均衡型、耐力型的分界（SRR）', async () => {
    // mas 用 1 的倍數，mss 直接寫成比值，才不會因為小數誤差落到另一邊
    const lines = [1.4, 1.47, 1.4799, 1.48, 1.5, 1.57, 1.5799, 1.58, 1.7].flatMap((ratio) =>
      ['800m', '1500m'].map((event) => {
        const { srr, autoProfile, autoLabel, warnings } = diagnoseProfile(1, ratio, event);
        return `${ratio}·${event} = ${JSON.stringify({ srr, autoProfile, autoLabel, 警告數: warnings.length })}`;
      }));
    expect(diagnoseProfile(1, 1.48).autoProfile).toBe('hybrid');
    expect(diagnoseProfile(1, 1.58).autoProfile).toBe('speed');
    await matchGolden(lines, 'rules-srr.txt');
  });

  it('課表庫的篩選和排序', async () => {
    const cases = {
      一般: {}, 良好: { readiness: 'good' }, 偏疲勞: { readiness: 'fatigued' },
      '偏疲勞，只看速度': { readiness: 'fatigued', goals: ['speed'] },
      '良好，只看專項期': { readiness: 'good', phases: ['SPP'] },
      只看擴充: { onlyExtended: true },
    };
    const lines = Object.entries(cases).map(([name, options]) => `${name} = ${filterWorkouts(builtin, options).map((w) => w.code).join(' ')}`);
    // 沒有編號、風險不認得的課也要有固定位置
    const odd = [{ id: 'a', code: 'Z' }, { id: 'b', fatigueRisk: 'recovery' }, { id: 'c', code: 'A', fatigueRisk: '不認得' }, { id: 'd', code: 'M', fatigueRisk: 'high_cns' }];
    ['normal', 'good', 'fatigued'].forEach((readiness) => lines.push(`欄位不全·${readiness} = ${filterWorkouts(odd, { readiness }).map((w) => w.id).join(' ')}`));
    await matchGolden(lines, 'rules-filter-workouts.txt');
  });

  it('今天練不練的三層判斷', async () => {
    const cases = {
      沒有資料: {}, '59 分': { baseReadinessScore: 59 }, '60 分': { baseReadinessScore: 60 },
      'CMJ 降 2.9%': { cmjDropPct: 2.9 }, 'CMJ 降 3%': { cmjDropPct: 3 }, 'CMJ 降 5%': { cmjDropPct: 5 }, 'CMJ 降 5.1%': { cmjDropPct: 5.1 },
      'RJT 降 9%，沒超過誤差': { rjtDropPct: 9 }, 'RJT 降 9%，超過誤差': { rjtDropPct: 9, rjtMdcExceeded: true },
      '跟腱隔天 4 分': { redflags: { achilles24hPain: 4 } }, '跟腱隔天 6 分': { redflags: { achilles24hPain: 6 } },
      '小腿骨痛，85 分': { baseReadinessScore: 85, redflags: { tibiaFocalPain: true } },
      跳躍負荷過高: { threeTrackEwma: { pvl: { status: 'red' } } },
      長高很快: { growth: { prevHeightCm: 150, currHeightCm: 153, daysBetween: 91, sex: 'male' } },
      '59 分又長高很快': { baseReadinessScore: 59, growth: { prevHeightCm: 150, currHeightCm: 153, daysBetween: 91, sex: 'female' } },
    };
    expect(orchestrateReadiness(cases['CMJ 降 3%']).recommendedVolumeMultiplier).toBe(0.75);
    expect(orchestrateReadiness(cases['59 分']).recommendedVolumeMultiplier).toBe(0.7);
    await matchGolden(Object.entries(cases).flatMap(([name, input]) => linesOf(orchestrateReadiness(input), name)), 'rules-readiness.txt');
  });

  it('準備度扣分的每一條分界', async () => {
    const pmc = { buildingPhase: false, loadUnreadable: false, acwr: 1, tsb: 0 };
    const cases = {
      都正常: { pmc },
      'ACWR 1.3': { pmc: { ...pmc, acwr: 1.3 } }, 'ACWR 1.31': { pmc: { ...pmc, acwr: 1.31 } }, 'ACWR 1.5': { pmc: { ...pmc, acwr: 1.5 } }, 'ACWR 1.51': { pmc: { ...pmc, acwr: 1.51 } },
      'ACWR 1.9，還在建立期': { pmc: { ...pmc, acwr: 1.9, buildingPhase: true } }, 'ACWR 1.9，回報太少': { pmc: { ...pmc, acwr: 1.9, loadUnreadable: true } },
      'TSB -15': { pmc: { ...pmc, tsb: -15 } }, 'TSB -16': { pmc: { ...pmc, tsb: -16 } }, 'TSB -26': { pmc: { ...pmc, tsb: -26 } },
      '早上心率 +3': { hrv: { rhrDelta: 3 } }, '早上心率 +5': { hrv: { rhrDelta: 5 } },
      'HRV 低一點': { hrv: { hrvStatus: 'low', rolling7d: 58, swcLow: 60, halfWidth: 5 } }, 'HRV 低很多': { hrv: { hrvStatus: 'low', rolling7d: 30, swcLow: 60, halfWidth: 5 } },
      '痠痛 3': { subjective: { doms: 3 } }, '痠痛 4': { subjective: { doms: 4 } },
      '睡 6.4': { sleepHours: 6.4 }, '睡 6.5': { sleepHours: 6.5 }, '睡 5.4': { sleepHours: 5.4 },
      受傷: { injuryStatus: [{ part: '膝', level: 'pain' }] },
      '好幾條一起': { pmc: { ...pmc, acwr: 1.6, tsb: -30 }, subjective: { doms: 4 }, sleepHours: 5 },
    };
    await matchGolden(Object.entries(cases).flatMap(([name, input]) => linesOf(computeReadinessScore(input), name)), 'rules-readiness-score.txt');
  });

  it('偏疲勞減量：每一種組數和趟數', async () => {
    const block = (more) => ({ id: 'b', type: 'run', title: '虛構主課', fatigueRule: 'reduce', unit: 'dist', distanceM: 200, sets: 1, reps: 1, repRestSec: 60, setRestSec: 120, intensityMode: 'MSS', lowPct: 90, highPct: 95, ...more });
    const wrap = (blocks) => ({ id: 'x', code: 'X', name: '虛構課', schemaVersion: 2, blocks });
    const lineOf = (blocks) => formatV2WorkoutForLine(wrap(blocks), null, { fatigued: true }).split('\n').slice(4).join(' ／ ');
    const doses = range(8).flatMap((sets) => range(12).map((reps) => [sets, reps]));
    const lines = [
      ...doses.map(([sets, reps]) => {
        const { adjustedSets, adjustedReps, reductionLabel } = buildStructureText({ structure: { sets, reps, unitDesc: '200m' } }, 'fatigued');
        return `組數文字 ${sets}×${reps} = ${adjustedSets}×${adjustedReps} ${reductionLabel}`;
      }),
      ...[8, 12, 13, 14, 20, 25, 45].map((continuousMins) => `連續跑 ${continuousMins} 分 = ${buildStructureText({ structure: { sets: 1, reps: 1, continuousMins } }, 'fatigued').display}`),
      ...doses.filter(([, reps]) => reps <= 6).map(([sets, reps]) => `跑步 ${sets}×${reps} = ${lineOf([block({ sets, reps })])}`),
      ...[60, 480, 720, 1000, 1500].map((durationSec) => `跑步計時 ${durationSec} 秒 = ${lineOf([block({ unit: 'time', durationSec })])}`),
      ...[1000, 1999, 2000, 3000, 5050].map((distanceM) => `跑步單趟 ${distanceM}m = ${lineOf([block({ distanceM })])}`),
      ...['reduce', 'keep', 'skip_on_red', undefined].map((fatigueRule) => `規則 ${fatigueRule} = ${lineOf([block({ reps: 6, fatigueRule })])}`),
      ...range(8).map((sets) => `重量 ${sets} 組 = ${lineOf([{ id: 's', type: 'strength', title: '虛構重量', fatigueRule: 'reduce', items: [{ id: 'i', name: '虛構蹲', sets, repsValue: 5, measureMode: 'reps', loadMode: 'fixed' }] }])}`),
      ...range(6).flatMap((sets) => [1, 4, 6].map((reps) => `技術 ${sets}×${reps} = ${techDoseText({ sets, reps, unit: 'reps' }, true)}`)),
      ...range(6).map((sets) => `補強 ${sets} 組 = ${JSON.stringify(suppDose({ sets, reps: 10, unit: 'reps' }, true))}`),
    ];
    await matchGolden(lines, 'rules-fatigue-reduction.txt');
  });

  it('舊格式課表（沒有區塊）的估算', async () => {
    const athletes = RAW_ATHLETES.map(normalizeAthleteTelemetry);
    const states = [['一般', 'normal'], ['良好', 'good'], ['疲勞', 'fatigued']];
    const lines = ALL_DEFAULT_WORKOUTS.flatMap(({ blocks, schemaVersion, ...old }) => groupedLines(athletes.flatMap((athlete, i) => states.map(([state, readiness]) => {
      const { prescription, ...estimate } = estimateWorkoutVolumeAndLoad(athlete, old, readiness);
      return { athlete: SHORT_NAMES[i], state, value: { 估算: estimate } };
    }))).map((l) => `${old.id} ${l}`));
    await matchGolden(lines, 'rules-old-workouts.txt');
  });
});
