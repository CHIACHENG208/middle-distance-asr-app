import { describe, expect, it } from 'vitest';
import { computeHooperIndex } from '../loadEngine';

describe('v4.2 試驗版：Hooper 缺值不計分（B1）', () => {
  it('完全沒填：hasData=false、總分為 null、狀態 pending', () => {
    const h = computeHooperIndex({}, []);
    expect(h.hasData).toBe(false);
    expect(h.total).toBeNull();
    expect(h.status).toBe('pending');
  });

  it('沒填痠痛時，不再當成 1 分（最好），而是依已填題目換算', () => {
    const h = computeHooperIndex({ sleep: 4, fatigue: 4, stress: 4 }, []);
    expect(h.doms).toBeNull();
    expect(h.complete).toBe(false);
    expect(h.total).toBe(16); // 平均 4 × 4 題
    expect(h.status).toBe('red');
  });

  it('四題都填：照實加總', () => {
    const h = computeHooperIndex({ sleep: 2, fatigue: 2, stress: 1, doms: 2 }, []);
    expect(h.complete).toBe(true);
    expect(h.total).toBe(7);
    expect(h.status).toBe('green');
  });
});
