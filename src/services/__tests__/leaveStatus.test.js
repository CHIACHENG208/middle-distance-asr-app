import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ result: { data: [], error: null } }));
vi.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  isSchemaMissingError: () => false,
  getAccessToken: async () => 'token',
  supabase: { from: () => ({ update: () => ({ eq: () => ({ select: async () => db.result }) }) }) },
}));
const { updateLeaveStatus } = await import('../leaveService');

const KEY = 'mdjh_leave_logs_v1';
const store = new Map();
const status = () => JSON.parse(store.get(KEY))[0].status;

describe('同意請假要真的存進資料庫才算', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) });
    vi.stubGlobal('navigator', { onLine: true });
    store.set(KEY, JSON.stringify([{ id: '1', athleteId: 'a', startDate: '2026-12-30', endDate: '2026-12-30', status: 'pending' }]));
  });
  it('存到了，畫面才改', async () => {
    db.result = { data: [{ id: '1' }], error: null };
    expect(await updateLeaveStatus('1', 'approved')).toBe(true);
    expect(status()).toBe('approved');
  });
  it('報錯、沒權限（改到 0 筆）、沒網路，都維持等同意', async () => {
    db.result = { data: null, error: { message: 'x' } };
    expect(await updateLeaveStatus('1', 'approved')).toBe(false);
    db.result = { data: [], error: null };
    expect(await updateLeaveStatus('1', 'approved')).toBe(false);
    vi.stubGlobal('navigator', { onLine: false });
    expect(await updateLeaveStatus('1', 'approved')).toBe(false);
    expect(status()).toBe('pending');
  });
});
