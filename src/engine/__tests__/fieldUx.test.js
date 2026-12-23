import { describe, expect, it } from 'vitest';
import { clockText, extraPerLap, lapPlan, normalizeTrackLength } from '../core/trackLaps';
import { pacedRestSec, restMultiple, submaxFactor } from '../core/restModel';
import { FATIGUE_KINDS, fatigueOf, overlapOf } from '../core/fatigueModel';
import { unifyLoadRatio } from '../core/loadUnification';
import { computeFullAthleteAnalytics } from '../metricsEngine';
import { athleteDay, backPlan, leaveText, meetDays, setCell, tripsOf } from '../../features/race-day/meetDayModel';
import { parseQuickEntry } from '../../features/workouts/quickEntry';
import { FIELD_WORKOUT_SPECS } from '../../data/fieldWorkouts';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';

describe('A1: trackLaps (200m/300m/400m 每圈過線)', () => {
  it('normalizes track length and formats stopwatch clock text', () => {
    expect(normalizeTrackLength(200)).toBe(200);
    expect(normalizeTrackLength(400)).toBe(400);
    expect(normalizeTrackLength(250)).toBe(200);
    expect(clockText(41.34)).toBe('41.3');
    expect(clockText(83)).toBe('1:23');
  });

  it('computes 200m track crossings for 600m and 300m (first crossing at 100m)', () => {
    // 3000m 10:20 => 4.8387 m/s => ~41.3s/200m
    const v = 3000 / 620;
    const plan600 = lapPlan({ vLo: v, vHi: v, distanceM: 600, trackM: 200 });
    expect(plan600.laps).toBe(3);
    expect(plan600.crossings.map((c) => c.atM)).toEqual([200, 400, 600]);
    expect(plan600.crossings[0].text).toBe('41.3');
    expect(plan600.crossings[2].text).toBe('2:04');

    const plan300 = lapPlan({ vLo: v, vHi: v, distanceM: 300, trackM: 200 });
    expect(plan300.crossings.map((c) => c.atM)).toEqual([100, 300]);
  });

  it('computes outer lane extra distance per lap', () => {
    expect(extraPerLap(1)).toBe(0);
    expect(extraPerLap(2, 1.22)).toBeGreaterThan(6.5);
    expect(extraPerLap(2, 1.22)).toBeLessThan(7.5);
  });
});

describe('A2: restModel (連續配速休息模型)', () => {
  it('interpolates smoothly without sudden jumps across 400-7000m', () => {
    expect(restMultiple(400)).toBe(7);
    expect(restMultiple(800)).toBe(2);
    expect(restMultiple(1500)).toBe(1);
    expect(restMultiple(3000)).toBe(1);
    expect(restMultiple(7000)).toBe(0.5);
    expect(restMultiple(1000)).toBeGreaterThan(1);
    expect(restMultiple(1000)).toBeLessThan(2);
  });

  it('scales paced rest and submax sprint rest cleanly', () => {
    const r = pacedRestSec({ workSec: 60, raceM: 800, rel: 0.9 });
    expect(r).toBeCloseTo(120, 0);
    expect(submaxFactor(0.98)).toBe(1);
    expect(submaxFactor(0.88)).toBeCloseTo(0.4, 2);
  });
});

describe('A3: fatigueModel (四種疲勞與重的課統一判讀)', () => {
  it('marks VO2max and Lactate workouts as heavy and identifies overlap', () => {
    expect(FATIGUE_KINDS).toHaveLength(4);
    const vo2 = fatigueOf({ id: 't-vo2', fatigueRisk: 'high_metabolic', blocks: [] });
    const lac = fatigueOf({ id: 't-lac', fatigueRisk: 'high_lactate', blocks: [] });
    const easy = fatigueOf({ id: 't-easy', fatigueRisk: 'recovery', blocks: [] });
    expect(vo2.heavy).toBe(true);
    expect(lac.heavy).toBe(true);
    expect(easy.heavy).toBe(false);
    expect(overlapOf(vo2, lac).map((k) => k.id)).toContain('cardio');
  });
});

describe('Garmin 遙測修復回歸', () => {
  it('uses HR/TRIMP in auto mode when sRPE is absent, while keeping srpe mode strict', () => {
    const pmc = { acwr: 1.12, daysOfData: 30, buildingPhase: false, hrSessions: 12, ctl: 40, weekTrimp: 220, prevWeekTrimp: 195 };
    const ewma = { daysCount: 30, srpe: { ratio: 0, chronic: 0, weekSum: 0, prevWeekSum: 0, weeklyRampPct: 0, weeklyRampAlert: false, monotony: 0, monotonyAlert: false } };
    const cov = { sessions: 12, withRpe: 0, ratio: 0 };

    const srpeOnly = unifyLoadRatio(pmc, ewma, {}, cov, { loadMode: 'srpe' });
    expect(srpeOnly.loadUnreadable).toBe(true);

    const autoHr = unifyLoadRatio(pmc, ewma, {}, cov, { loadMode: 'auto' });
    expect(autoHr.loadUnreadable).toBe(false);
    expect(autoHr.acwr).toBeCloseTo(1.12, 2);
    expect(autoHr.weekLoad).toBe(220);
  });

  it('caps extreme cross-training non-run TRIMP and filters low-cadence intervals out of EF', () => {
    const ath = {
      id: 'g-test',
      name: '手錶測試',
      groupId: 'distance',
      hrv: { mean60: 70, sd60: 10, todayRmssd: 68, history: [] },
      sleep: { hours: 7.5 },
      subjective: {},
      biomechanics: {},
      trainingLog: [
        { id: '1', date: '2026-12-20', source: 'Garmin', activityType: 'Ride', durationMin: 300, distanceKm: 114, avgHr: 155, trimp: 489 },
        { id: '2', date: '2026-12-21', source: 'Garmin', activityType: 'Run', durationMin: 30, distanceKm: 4.5, avgHr: 150, cadenceSpm: 138, trimp: 42 },
      ],
    };
    const res = computeFullAthleteAnalytics(ath, { loadMode: 'auto' });
    const rideRow = res.pmc.history.find((h) => h.date === '2026-12-20');
    const runRow = res.pmc.history.find((h) => h.date === '2026-12-21');
    expect(rideRow.effectiveLoad).toBeLessThanOrEqual(180);
    // Low-cadence (< 152 spm) run & Ride should not pollute aerobic sessionEf
    expect(rideRow.sessionEf).toBeNull();
    expect(runRow.sessionEf).toBeNull();
  });
});

describe('E: meetDayModel (多日比賽總表與車次倒推)', () => {
  const meet = {
    id: 'm1',
    name: '市中運',
    start_date: '2027-03-02',
    end_date: '2027-03-05',
    entries: [
      { id: 'e1', date: '2027-03-02', eventName: '100m 預賽', raceTime: '09:30', athleteIds: ['a1'] },
      { id: 'e2', date: '2027-03-02', eventName: '1500m 決賽', raceTime: '14:20', athleteIds: ['a2'] },
    ],
    day_plan: { timing: { checkinMin: 45, warmupMin: 50, arriveMin: 20, travelMin: 40, boardMin: 10, delayMin: 0 } },
  };
  const athletes = [
    { id: 'a1', name: '選手甲', classSeat: '801-01' },
    { id: 'a2', name: '選手乙', classSeat: '802-02' },
  ];

  it('expands meet days and computes back-calculated trip times', () => {
    expect(meetDays(meet)).toEqual(['2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05']);
    const bp = backPlan('09:30', meet.day_plan.timing);
    expect(bp).toEqual({ gather: '06:45', arrive: '07:35', warmup: '07:55', checkin: '08:45', race: '09:30' });
    const trips = tripsOf(meet, '2027-03-02', athletes);
    expect(trips).toHaveLength(2);
    expect(trips[0].gather).toBe('06:45');
    expect(trips[1].gather).toBe('11:35');
  });

  it('updates half-day cell with chaperone and formats leave text', () => {
    const nextPlan = setCell(meet.day_plan, '2027-03-03', 'a1', 'am', { kind: 'school_train', note: '晨練', chaperone: '陳教練' });
    const updated = { ...meet, day_plan: nextPlan };
    expect(athleteDay(updated, 'a1', '2027-03-03').am.chaperone).toBe('陳教練');
    const txt = leaveText(updated, '2027-03-02', athletes);
    expect(txt).toContain('選手甲');
    expect(txt).toContain('選手乙');
  });
});

describe('F: quickEntry 與 34 份實務課表', () => {
  it('parses 1-line workout strings accurately', () => {
    const q1 = parseQuickEntry('5x600 3000配速');
    expect(q1.block.reps).toBe(5);
    expect(q1.block.distanceM).toBe(600);
    expect(q1.block.intensityMode).toBe('PB_3000m');

    const q2 = parseQuickEntry('2x4x200 800配速');
    expect(q2.block.sets).toBe(2);
    expect(q2.block.reps).toBe(4);
    expect(q2.block.distanceM).toBe(200);

    const q3 = parseQuickEntry('200-400-600-400-200 1500配速');
    expect(q3.block.runMode).toBe('compound');
    expect(q3.block.steps).toHaveLength(5);
  });

  it('includes all 34 new field presets without touching existing J01-J16', () => {
    expect(FIELD_WORKOUT_SPECS).toHaveLength(34);
    const merged = mergeBuiltinWorkouts([]);
    expect(merged.some((w) => w.id === 'j01')).toBe(true);
    expect(merged.some((w) => w.id === 'fm06')).toBe(true);
    expect(merged.some((w) => w.id === 'fd01')).toBe(true);
  });
});
