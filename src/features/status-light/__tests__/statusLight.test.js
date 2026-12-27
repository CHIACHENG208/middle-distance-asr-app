import { describe, expect, it } from 'vitest';
import { buildLights, countLights, lightOf } from '../statusLight';

const today = '2026-12-28';
const snap = (id, { hasPin = true, action = 'normal' } = {}) => ({
  athlete: { id, name: id, hasPin },
  phys: { dailyAction: { action, label: action, reasons: [] }, readinessEval: {} },
});
const leave = (athleteId, leaveType, startDate = today, endDate = today) => ({ athleteId, leaveType, startDate, endDate, status: 'approved' });

describe('選手名單的燈號', () => {
  it('帳號啟用過是綠燈，不管最近有沒有回報；沒啟用是空心', () => {
    expect(lightOf(snap('a', { action: 'checkin' })).light).toBe('on');
    expect(lightOf(snap('a', { hasPin: false, action: 'checkin' })).light).toBe('off');
  });
  it('要留意是黃燈；只是「照課表，留意狀況」不算，和首頁同一個標準', () => {
    expect(lightOf(snap('a', { action: 'modify' })).light).toBe('care');
    expect(lightOf(snap('a', { action: 'reduce', hasPin: false })).light).toBe('care');
    expect(lightOf(snap('a', { action: 'watch' })).light).toBe('on');
  });
  it('停止跑跳，或今天請傷假、病假，是紅燈；公假不是', () => {
    const lights = buildLights([snap('refer', { action: 'refer' }), snap('bone', { action: 'confirm' }), snap('hurt'), snap('sick'), snap('away'), snap('back')], {
      today,
      leaves: [leave('hurt', 'injury'), leave('sick', 'sick'), leave('away', 'official'), leave('back', 'sick', '2026-12-20', '2026-12-26')],
    });
    expect(Object.fromEntries([...lights].map(([id, l]) => [id, l.light]))).toEqual({ refer: 'stop', bone: 'stop', hurt: 'stop', sick: 'stop', away: 'on', back: 'care' });
    expect(countLights(lights)).toEqual({ stop: 4, care: 1, on: 1, off: 0 });
  });
});
