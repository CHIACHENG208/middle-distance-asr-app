import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { jsonRes, recordRateFailure } from '../../../netlify/functions/_lib/verifyCaller.mjs';
import { computeAthleteServerSnapshot } from '../../../netlify/functions/_engine/snapshotEngine.mjs';

const FUNCTIONS_DIR = path.resolve(process.cwd(), 'netlify/functions');

describe('v6.1 後端安全強化：v2 統一格式、原子速率限制、零原始錯誤與黑箱快照引擎', () => {
  it('1. 所有頂層 Netlify Functions 皆統一為 v2 Web Standard export default（無殘留 v1 handler）', () => {
    const files = fs
      .readdirSync(FUNCTIONS_DIR)
      .filter((f) => f.endsWith('.mjs'));
    expect(files.length).toBeGreaterThanOrEqual(10);
    for (const file of files) {
      const src = fs.readFileSync(path.join(FUNCTIONS_DIR, file), 'utf8');
      expect(src, `${file} 不得殘留 v1 export async function handler`).not.toMatch(
        /export\s+async\s+function\s+handler\b/
      );
      expect(src, `${file} 應使用 v2 export default`).toMatch(/export\s+default\s+/);
    }
  });

  it('2. jsonRes 回傳 Web Standard Response 並附帶 Cache-Control: no-store', async () => {
    const res = jsonRes(200, { ok: true });
    expect(res).toBeInstanceOf(Response);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ ok: true });
  });

  it('3. recordRateFailure 優先呼叫原子 SQL RPC record_auth_rate_failure', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ fail_count: 5, locked_until: '2026-12-20T12:15:00.000Z' }],
      error: null,
    });
    const fakeDb = { rpc };
    const result = await recordRateFailure(fakeDb, 'ath:test-1', 5, 15);
    expect(rpc).toHaveBeenCalledWith('record_auth_rate_failure', {
      p_bucket_key: 'ath:test-1',
      p_max_fails: 5,
      p_lock_minutes: 15,
    });
    expect(result.failCount).toBe(5);
    expect(result.lockedUntil).toBe('2026-12-20T12:15:00.000Z');
  });

  it('4. auth-coach.mjs 與 auth-athlete.mjs 不再於正常登入分支無條件呼叫 updateUserById，且不外洩 queryErr.message', () => {
    const coachSrc = fs.readFileSync(path.join(FUNCTIONS_DIR, 'auth-coach.mjs'), 'utf8');
    const athSrc = fs.readFileSync(path.join(FUNCTIONS_DIR, 'auth-athlete.mjs'), 'utf8');
    expect(coachSrc).not.toContain('${queryErr.message');
    // updateUserById 只在 signInWithPassword 失敗後才呼叫（索引應大於第一次 signInWithPassword）
    expect(coachSrc.indexOf('signInWithPassword')).toBeLessThan(coachSrc.indexOf('updateUserById'));
    expect(athSrc.indexOf('signInWithPassword')).toBeLessThan(athSrc.indexOf('updateUserById'));
  });

  it('5. 後端黑箱快照引擎 computeAthleteServerSnapshot 正確輸出 PMC 與風險標記', () => {
    const snap = computeAthleteServerSnapshot({
      athlete: { id: 'a1', sex: 'male', age: 15, telemetry: {} },
      logs: [
        { log_date: '2026-12-18', duration_min: 60, cr10: 7 },
        { log_date: '2026-12-19', duration_min: 75, cr10: 8 },
      ],
      asOfDate: '2026-12-20',
    });
    expect(snap.engineVersion).toBe('v6.1-server');
    expect(snap.snapshotDate).toBe('2026-12-20');
    expect(snap.metrics.ctl).toBeGreaterThan(0);
    expect(snap.metrics.atl).toBeGreaterThan(0);
    expect(Array.isArray(snap.metrics.riskFlags)).toBe(true);
  });
});
