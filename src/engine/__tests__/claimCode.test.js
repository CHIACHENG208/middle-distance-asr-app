import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const state = { pins: [], tokens: [], audits: [], failures: [], locked: false, caller: null, access: () => true, insertError: null };

function table(name) {
  const rows = { athlete_pins: state.pins, athlete_claim_tokens: state.tokens, athletes: [{ id: A, account_status: 'active', deleted_at: null, auth_user_id: null }] }[name] || [];
  const q = {
    _id: null,
    select: () => q, update: () => q, eq: (_c, v) => { q._id = v; return q; },
    maybeSingle: async () => ({ data: rows.find((r) => (r.athlete_id || r.id) === q._id) || null, error: null }),
    insert: async (row) => { if (!state.insertError) state.pins.push(row); return { error: state.insertError }; },
    upsert: async (list) => { state.tokens.push(...list); return { error: null }; },
    then: (resolve) => resolve({ data: rows, error: null }),
  };
  return q;
}
const adminDb = { from: table, auth: { admin: {} } };

vi.mock('../../../netlify/functions/_lib/verifyCaller.mjs', async (orig) => ({
  ...(await orig()),
  getAdminDb: () => adminDb,
  checkRateLimit: async () => (state.locked ? { locked: true, allowed: false, ok: false } : { locked: false, allowed: true, ok: true }),
  recordRateFailure: async (_db, key) => { state.failures.push(key); },
  clearRateLimit: async () => {},
  writeAuditLog: async (_db, _e, x) => { state.audits.push(x.eventType); },
  verifyCaller: async () => state.caller,
  assertCanAccessAthlete: async (_c, id) => state.access(id),
}));

const { handler: auth } = await import('../../../netlify/functions/auth-athlete.mjs');
const { handler: codes } = await import('../../../netlify/functions/athlete-claim-codes.mjs');
const { hashClaimCode, normalizeClaimCode } = await import('../../../netlify/functions/_lib/claimCode.mjs');
const front = await import('../../pages/coach/settings/claimCodeModel.js');

const post = async (fn, body) => { const r = await fn({ httpMethod: 'POST', headers: {}, body: JSON.stringify(body) }); return { status: r.statusCode, body: JSON.parse(r.body) }; };
const claim = (claimCode, newPin = '2468') => post(auth, { action: 'claim_and_set_pin', athleteId: A, claimCode, newPin });
const later = () => new Date(Date.now() + 1e9).toISOString();

beforeEach(() => {
  vi.stubEnv('ATHLETE_AUTH_PEPPER', 'test-pepper-test-pepper-test-pepper-1234');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test');
  vi.stubEnv('SUPABASE_URL', 'http://localhost');
  Object.assign(state, { pins: [], tokens: [], audits: [], failures: [], locked: false, insertError: null, access: () => true,
    caller: { ok: true, kind: 'staff', userId: 'u', coach: { id: 'c', username: 'coach', role: 'super_admin', permissions: {} }, adminDb } });
});
afterEach(() => vi.unstubAllEnvs());

describe('首次開通要核對開通碼', () => {
  it('沒帶、沒設定、過期、輸入錯都不能設 PIN', async () => {
    expect((await claim(undefined)).status).toBe(400);
    const none = await claim('TEST0001');
    expect(none.status).toBe(403);
    expect(none.body.error).toContain('找教練設定');
    state.tokens = [{ athlete_id: A, token_hash: hashClaimCode(A, 'TEST0001'), expires_at: '2020-01-01' }];
    expect((await claim('TEST0001')).status).toBe(403);
    state.tokens[0].expires_at = later();
    expect((await claim('TEST0002')).status).toBe(401);
    expect(state.failures).toHaveLength(2);
    expect(state.audits).toContain('ATHLETE_CLAIM_FAIL');
    expect(state.pins).toHaveLength(0);
  });

  it('輸入對（全形、小寫、空白也可以）才存 PIN；已有 PIN 不能蓋掉', async () => {
    state.tokens = [{ athlete_id: A, token_hash: hashClaimCode(A, 'TEST0001'), expires_at: later() }];
    await claim('ｔest 0001').catch(() => null); // 後面建立登入階段需要真的 Supabase，這裡只看 PIN 有沒有寫入
    expect(state.pins).toHaveLength(1);
    expect(state.pins[0].pin_hash).not.toContain('2468');
    expect((await claim('TEST0001', '9999')).status).toBe(409);
    expect(state.pins).toHaveLength(1);
  });

  it('兩人同時開通，後到的不能蓋掉', async () => {
    state.tokens = [{ athlete_id: A, token_hash: hashClaimCode(A, 'TEST0001'), expires_at: later() }];
    state.insertError = { code: '23505' };
    expect((await claim('TEST0001')).status).toBe(409);
  });

  it('同一個學號給不同人，雜湊不同', () => {
    expect(hashClaimCode(A, 'TEST0001')).not.toBe(hashClaimCode(B, 'TEST0001'));
  });
});

describe('教練設定開通碼', () => {
  it('只存雜湊，狀態不回傳開通碼', async () => {
    expect((await post(codes, { action: 'set', items: [{ athleteId: A, code: 'test0001' }] })).status).toBe(200);
    expect(JSON.stringify(state.tokens)).not.toMatch(/test0001/i);
    expect(state.tokens[0].token_hash).toBe(hashClaimCode(A, 'TEST0001'));
    expect((await post(codes, { action: 'status' })).body).toEqual({ ready: [A] });
  });

  it('沒有權限、不是自己管的選手、格式錯、同一人兩次都擋', async () => {
    const items = [{ athleteId: A, code: 'TEST0001' }];
    state.access = () => false;
    expect((await post(codes, { action: 'set', items })).status).toBe(403);
    state.access = () => true;
    expect((await post(codes, { action: 'set', items: [{ athleteId: A, code: '1' }] })).status).toBe(400);
    expect((await post(codes, { action: 'set', items: [...items, ...items] })).status).toBe(400);
    state.caller = { ...state.caller, coach: { ...state.caller.coach, role: 'coach', permissions: {} } };
    expect((await post(codes, { action: 'set', items })).status).toBe(403);
    state.caller = { ...state.caller, kind: 'athlete' };
    expect((await post(codes, { action: 'status' })).status).toBe(403);
    expect(state.tokens).toHaveLength(0);
  });
});

describe('貼上名單', () => {
  const roster = [{ id: 'a', name: '甲一' }, { id: 'b', name: '乙二' }, { id: 'c', name: '同名' }, { id: 'd', name: '同名' }, { id: 'e', name: '戊五' }];
  it('姓名、學號前後都可以，多的欄位略過', () => {
    const r = front.parseClaimLines('甲一\tTEST0001\n701 5 TEST0002，乙二\n', roster);
    expect(r.problems).toEqual([]);
    expect(r.items).toEqual([{ athleteId: 'a', name: '甲一', code: 'TEST0001' }, { athleteId: 'b', name: '乙二', code: 'TEST0002' }]);
  });
  it('找不到、同名、沒學號、重複都列出來，不會默默存', () => {
    const r = front.parseClaimLines('丁四 TEST0001\n同名 TEST0002\n甲一\n乙二 TEST0009\n戊五 TEST0009', roster);
    expect(r.items).toEqual([]);
    expect(r.problems.map((p) => p.line)).toEqual([1, 2, 3, 4, 5]);
  });
  it('前後端格式一致，產生的碼可用', () => {
    for (const x of ['ａbc１２', ' 12-34 ', '123', 'a'.repeat(21), '學號12', '']) expect(front.normalizeClaimCode(x)).toBe(normalizeClaimCode(x));
    expect(normalizeClaimCode(front.randomClaimCode())).toHaveLength(8);
  });
});
