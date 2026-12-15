import { describe, it, expect } from 'vitest';
import { buildRosterRows, summarizeRoster, isAttentionRow, attentionReason } from '../rosterModel';
import { createPainEntry } from '../../../../features/pain/painModel';

const mk = (id, readiness = 80) => ({
  athlete: { id, name: id, classSeat: id, groupId: 'distance', grade: '國一', mainEvent: '1500m', trainingLog: [], specialtyMetrics: {} },
  mas: { mas: 4, asr: 6 },
  phys: { readinessEval: { readinessScore: readiness, hasRed: false, isAlert: false, suggestedReadiness: 'normal', verdictStatus: 'normal' }, pmc: { acwr: 1, ctl: 30, atl: 30, tsb: 0 } },
});
const pain = (over) =>
  createPainEntry({ siteCode: 'achilles', side: 'left', painTypes: ['ache'], nrs: 3, timing: 'after', ...over });

describe('痛點進入「需要留意」', () => {
  const snaps = [mk('A'), mk('B')];
  const painByAthlete = new Map([['B', [pain({ nrs: 8 })]]]);
  const options = { today: '2026-12-14', weekStart: '2026-12-14', workouts: [], getSheet: () => null, competitionResults: [], standards: {}, painByAthlete };

  it('嚴重痛點讓該選手列入留意，且原因顯示在名單上', () => {
    const rows = buildRosterRows(snaps, options);
    const b = rows.find((r) => r.athlete.id === 'B');
    expect(b.attention).toBe(true);
    expect(b.reason).toBe('痛感 7 分以上');
    expect(b.painEntries).toHaveLength(1);
    expect(rows.find((r) => r.athlete.id === 'A').attention).toBe(false);
  });

  it('KPI 留意人數與名單一致（都把痛點算進去）', () => {
    const sum = summarizeRoster(snaps, '2026-12-14', painByAthlete);
    const rows = buildRosterRows(snaps, options);
    expect(sum.alertCount).toBe(rows.filter((r) => r.attention).length);
    expect(sum.alertCount).toBe(1);
  });

  it('沒有痛點時 KPI 與原本行為相同', () => {
    expect(summarizeRoster(snaps, '2026-12-14').alertCount).toBe(0);
  });

  it('輕微痛點不列入', () => {
    expect(isAttentionRow(snaps[0], [pain({ nrs: 2 })])).toBe(false);
    expect(attentionReason(snaps[0], [pain({ nrs: 2 })])).toBeNull();
  });
});
