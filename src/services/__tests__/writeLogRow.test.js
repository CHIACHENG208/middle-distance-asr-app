import { describe, expect, it, vi } from 'vitest';
import { writeLogRow } from '../supabaseClient';

const fake = () => {
  const tail = { select: () => ({ single: () => 'ok' }) };
  const table = { upsert: vi.fn(() => tail), insert: vi.fn(() => tail) };
  return { client: { from: () => table }, table };
};

describe('回報寫進訓練紀錄', () => {
  it('補進手錶紀錄要覆寫原本那筆，不能新增（會撞編號，整份回報遺失）', () => {
    for (const id of ['intervals-i123', 'daily-x-2026-12-24']) {
      const { client, table } = fake();
      writeLogRow(client, { external_id: id, cr10: 6 });
      expect(table.upsert).toHaveBeenCalledWith(expect.objectContaining({ cr10: 6 }), { onConflict: 'external_id' });
      expect(table.insert).not.toHaveBeenCalled();
    }
  });
  it('沒有編號的才新增', () => {
    const { client, table } = fake();
    writeLogRow(client, { cr10: 6 });
    expect(table.insert).toHaveBeenCalled();
  });
});
