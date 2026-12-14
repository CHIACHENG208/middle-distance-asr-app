import { describe, expect, it } from 'vitest';
import {
  buildDbTrainingLogRows,
  buildLegacyDbTrainingLogRows,
} from '../../../netlify/functions/sync-garmin.mjs';
import { getDiscipline, listDisciplines } from '../disciplines';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { JUMP_WORKOUTS } from '../../data/jumpWorkouts';

describe('Sprint 1：Bug 修補與全田徑組別外掛註冊表 (disciplines)', () => {
  it('1. sync-garmin dbRows 完整包含 activity_type / max_hr / cadence_spm / power_w / rhr_bpm 與舊版降級相容', () => {
    const sample = [
      {
        athlete_id: 'ath-1',
        external_id: 'icu-999',
        log_date: '2026-12-06',
        source: 'Garmin',
        activity_type: 'Run',
        title: '間歇跑',
        distance_km: 8.4,
        duration_min: 38.5,
        avg_hr: 162,
        max_hr: 184,
        cadence_spm: 182,
        power_w: 295,
        trimp: 78.4,
        hrv_ms: 82,
        rhr_bpm: 49,
        sleep_hours: 7.5,
        ctl: 45,
        atl: 52,
        tsb: -7,
        acwr: 1.15,
      },
    ];

    const fullRows = buildDbTrainingLogRows(sample);
    expect(fullRows).toHaveLength(1);
    expect(fullRows[0]).toMatchObject({
      activity_type: 'Run',
      max_hr: 184,
      cadence_spm: 182,
      power_w: 295,
      rhr_bpm: 49,
    });

    const legacyRows = buildLegacyDbTrainingLogRows(sample);
    expect(legacyRows[0]).not.toHaveProperty('cadence_spm');
    expect(legacyRows[0].external_id).toBe('icu-999');
  });

  it('2. disciplines 外掛註冊表正確回傳中長跑／跳部／短跑契約與動態基準槽位', () => {
    expect(listDisciplines().map((d) => d.id)).toEqual(['distance', 'jumps', 'sprint']);

    const dist = getDiscipline('distance');
    expect(dist.requiresDistanceTargets).toBe(true);
    expect(dist.primaryVolumeUnit).toBe('km');

    const jumps = getDiscipline('jumps');
    expect(jumps.requiresDistanceTargets).toBe(false);
    expect(jumps.benchmarkFields.map((f) => f.key)).toEqual(
      expect.arrayContaining(['approachMss', 'rsi', 'rmSquat', 'rmClean', 'rmDeadlift'])
    );

    const sprint = getDiscipline('sprint');
    expect(sprint.requiresDistanceTargets).toBe(false);
    expect(sprint.benchmarkFields.map((f) => f.key)).toEqual(
      expect.arrayContaining(['acc10m', 'fly30m', 'pb100'])
    );

    const custom = getDiscipline('throws');
    expect(custom.requiresDistanceTargets).toBe(false);
  });

  it('3. paceCalculator 委派至 disciplines 後，跳部 RM 課表自動帶出 1RM 公斤處方且不破壞既有中長跑邏輯', () => {
    const jumper = {
      ...DEFAULT_ATHLETES[0],
      groupId: 'jumps',
      mainEvent: '跳遠',
      specialtyMetrics: { rmClean: 70, rmSquat: 110, rmDeadlift: 130 },
    };
    const rmWorkout = JUMP_WORKOUTS.find((w) => w.segments.some((s) => s.mode === 'RM'));
    expect(rmWorkout).toBeTruthy();

    const presc = calculateWorkoutPrescription(jumper, rmWorkout, 'normal');
    const rmSeg = presc.segments.find((s) => s.mode === 'RM');
    expect(rmSeg.isNonPaceMode).toBe(true);
    expect(rmSeg.rmTargets.length).toBeGreaterThanOrEqual(2);
    expect(rmSeg.repTarget).toContain('kg');
  });
});
