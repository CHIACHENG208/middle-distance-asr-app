import { describe, expect, it } from 'vitest';
import { toSprintView } from '../disciplines/sprint';
import { summarizeAthleteTechMarks } from '../../features/workouts/workoutFormatter';
import { buildTracksidePaceRows, formatTracksideSheetForLine } from '../../components/common/TracksidePaceSheetModal';

describe('#5 短跑顯示秒數與速度', () => {
  it('≤300m 區段改顯示 m/s，長距離維持原樣', () => {
    const rx = { vLo: 8.1, vHi: 8.4, repTarget: '7.14–7.41' };
    expect(toSprintView(rx, { unitType: 'dist', unitVal: 60 }).speedMsText).toBe('8.10–8.40 m/s');
    expect(toSprintView(rx, { unitType: 'dist', unitVal: 1000 }).sprintView).toBeUndefined();
    expect(toSprintView({ vLo: null }, { unitType: 'dist', unitVal: 60 }).sprintView).toBeUndefined();
  });
});

describe('#13 技術步點帶入場邊總表', () => {
  const athlete = {
    id: 'a', name: '測試', specialtyMetrics: { techMarks: { longJump: { fullDistance: 32.5, markDistanceFromStart: 20.1 } } },
  };
  it('彙整步點文字', () => {
    expect(summarizeAthleteTechMarks(athlete)).toContain('跳遠 18 步全長 32.50m');
  });
  it('場邊總表與 LINE 文字含步點', () => {
    const workout = { id: 'w', name: '技術課', structure: { standardText: '6 × 全程助跑' }, segments: [] };
    const rows = buildTracksidePaceRows([athlete], workout);
    expect(rows[0].techMarks).toContain('MARK 20.10m');
    expect(formatTracksideSheetForLine(workout, rows)).toContain('步點：');
  });
});
