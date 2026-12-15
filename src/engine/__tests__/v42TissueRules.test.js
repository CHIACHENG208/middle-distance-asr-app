import { describe, expect, it } from 'vitest';
import { planTissueAdjustments, workoutLoadTags } from '../core/tissueRules';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { normalizeExamWeeks } from '../../utils/storage';

const sprint = { id: 's', name: '起跑器 6×30m 極速', goal: 'speed', fatigueRisk: 'high_cns', structure: { sets: 1, reps: 6, unitDesc: '30m', standardText: '6 × 30m' }, segments: [] };
const tempo = { id: 't', name: '節奏跑 5×1000m', goal: 'aerobic', fatigueRisk: 'medium', structure: { sets: 1, reps: 5, unitDesc: '1000m', standardText: '5 × 1000m' }, segments: [] };

describe('#11 依部位調整（取代一律 ×0.75）', () => {
  it('腿後肌緊繃：極速課被擋、節奏跑保留但封頂速度', () => {
    const ctx = { injuryStatus: [{ part: '膕繩肌 (腿後)', level: 'tight' }] };
    expect(workoutLoadTags(sprint).has('max_sprint')).toBe(true);
    const s = planTissueAdjustments(sprint, ctx);
    expect(s.workoutBlocked).toBe(true);
    const t = planTissueAdjustments(tempo, ctx);
    expect(t.workoutBlocked).toBe(false);
    expect(t.speedCapPctMss).toBe(85);
    expect(t.volumeMultiplier).toBe(0.9);
  });

  it('脛骨疼痛：停跑，給水中跑或腳踏車替代課表', () => {
    const r = planTissueAdjustments(tempo, { injuryStatus: [{ part: '脛骨內側 / 小腿', level: 'pain' }] });
    expect(r.workoutBlocked).toBe(true);
    expect(r.substitute).toMatch(/水中跑|腳踏車/);
  });

  it('正常狀態不調整', () => {
    expect(planTissueAdjustments(tempo, { injuryStatus: [{ part: '阿基里斯腱', level: 'normal' }] }).hasAdjustment).toBe(false);
  });

  it('RTP 第 2 階段：只允許慢跑，極速課被擋', () => {
    const r = planTissueAdjustments(sprint, { rtpStage: 2 });
    expect(r.workoutBlocked).toBe(true);
    expect(r.rtp.stage).toBe(2);
  });

  it('D2 考試週：總量下修 30%', () => {
    const r = planTissueAdjustments(tempo, { examWeeks: [{ start: '2026-12-14', end: '2026-12-18', label: '第二次段考' }], todayKey: '2026-12-15' });
    expect(r.volumeMultiplier).toBe(0.7);
    expect(r.adjustments[0].label).toContain('第二次段考');
  });

  it('處方整合：腿後肌疼痛時節奏跑減半並附說明', () => {
    const rx = calculateWorkoutPrescription({ injuryStatus: [{ part: '膕繩肌 (腿後)', level: 'pain' }] }, tempo, 'normal', { todayKey: '2026-12-15' });
    expect(rx.structureInfo.isAdjusted).toBe(true);
    expect(rx.fatigueWarning).toMatch(/腿後肌/);
  });

  it('考試週設定會過濾無效日期', () => {
    expect(normalizeExamWeeks([{ start: '2026-12-20', end: '2026-12-18' }, { start: '2026-12-14', end: '2026-12-18' }])).toHaveLength(1);
  });
});
