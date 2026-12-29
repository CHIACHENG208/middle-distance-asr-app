import { describe, it, expect } from 'vitest';
import {
  createDraft,
  validateDraft,
  buildPayload,
  buildShoeChoices,
  sessionSrpe,
  hooperTotalOf,
} from '../checkinModel';

const athlete = {
  groupId: 'distance',
  injuryStatus: [{ part: '左小腿', level: 'normal' }],
  gear: [{ id: 'g1', name: 'Pegasus', distanceKm: 120, maxKm: 800 }],
};

describe('回報草稿：不替選手代填任何數字', () => {
  const d = createDraft({ athlete, today: '2026-12-14' });

  it('CR-10、Hooper、不適都是未選（null）', () => {
    expect(d.cr10).toBeNull();
    expect(d.hasPain).toBeNull();
    expect(Object.values(d.hooper).every((v) => v === null)).toBe(true);
  });
  it('時長、跑量、心率、睡眠、HRV 皆為空', () => {
    expect([d.durationMin, d.distanceKm, d.avgHr, d.sleepHours, d.hrvMs]).toEqual(['', '', '', '', '']);
  });
  it('鞋款不預選，紅旗不延續', () => {
    expect(d.shoeName).toBe('');
    expect(Object.keys(d.redflags)).toHaveLength(0);
  });
});

describe('必填檢查', () => {
  const d = createDraft({ athlete, today: '2026-12-14' });
  const filled = { ...d, durationMin: '60', cr10: 6, hooper: { sleep: 2, fatigue: 3, doms: 2, stress: 2 }, hasPain: false };

  it('練後只有三項必填，四題只在練前問', () => {
    expect(Object.keys(validateDraft(d)).sort()).toEqual(['cr10', 'durationMin', 'hasPain']);
    expect(validateDraft({ ...filled, hooper: d.hooper })).toEqual({});
  });
  it('改以前那筆：之前存過痛點的，不用再填一次', () => {
    expect(validateDraft({ ...filled, hasPain: true, painSaved: true, painEntries: [] })).toEqual({});
  });
  it('有不適但沒有記錄任何痛點時，不能送出', () => {
    const e = validateDraft({ ...filled, hasPain: true, painEntries: [] });
    expect(e.painEntries).toBeTruthy();
  });
  it('有不適且已記錄痛點時，通過檢查', () => {
    expect(validateDraft({ ...filled, hasPain: true, painEntries: [{ uid: 'x' }] })).toEqual({});
  });
  it('填完必填後可送出', () => {
    expect(Object.keys(validateDraft(filled))).toHaveLength(0);
  });
  it('sRPE = CR-10 × 分鐘', () => {
    expect(sessionSrpe(filled)).toBe(360);
  });
  it('Hooper 未填完時總分為 null，不補 2', () => {
    expect(hooperTotalOf(d)).toBeNull();
    expect(hooperTotalOf(filled)).toBe(9);
  });
});

describe('送出的 payload', () => {
  const choices = buildShoeChoices(athlete, ['Nike Pegasus', 'Pegasus']);
  const base = {
    ...createDraft({ athlete, today: '2026-12-14' }),
    durationMin: '60',
    cr10: 6,
    hooper: { sleep: 2, fatigue: 3, doms: 2, stress: 2 },
  };
  const external = { pvlEval: { dailyPvl: 0 }, sprintLoadEval: { hssd90: 0, sel: 0 } };

  it('沒有不適時紅旗清空，且不再送出部位等級（痛點另由痛點表寫入）', () => {
    const p = buildPayload({
      draft: { ...base, hasPain: false, redflags: { nightPain: true }, painEntries: [] },
      groupId: 'distance',
      shoeChoices: choices,
      external,
    });
    expect(p.redflags).toEqual({});
    expect(p).not.toHaveProperty('injuryStatus');
  });
  it('未填跑量送 0，不會把 8 km 加進鞋款', () => {
    const p = buildPayload({ draft: { ...base, hasPain: false }, groupId: 'distance', shoeChoices: choices, external });
    expect(p.distanceKm).toBe(0);
  });
  it('未填 HRV / 睡眠送 undefined，不覆寫舊值', () => {
    const p = buildPayload({ draft: { ...base, hasPain: false }, groupId: 'distance', shoeChoices: choices, external });
    expect(p.hrvMs).toBeUndefined();
    expect(p.sleepHours).toBeUndefined();
  });
  it('未選鞋款時 shoeId / shoeName 為 undefined', () => {
    const p = buildPayload({ draft: { ...base, hasPain: false }, groupId: 'distance', shoeChoices: choices, external });
    expect(p.shoeId).toBeUndefined();
    expect(p.shoeName).toBeUndefined();
  });
});
