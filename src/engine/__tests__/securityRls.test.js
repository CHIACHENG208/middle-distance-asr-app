import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, hmacDerive } from '../../../netlify/functions/_lib/cryptoBox.mjs';
import { assertCanAccessAthlete, verifyCaller } from '../../../netlify/functions/_lib/verifyCaller.mjs';
import { isStrongCoachPassword } from '../../../netlify/functions/auth-coach.mjs';
import { handler as manageCoachesHandler } from '../../../netlify/functions/manage-coaches.mjs';
import { handler as athleteSecretsHandler } from '../../../netlify/functions/athlete-secrets.mjs';
import { handler as athleteLifecycleHandler } from '../../../netlify/functions/athlete-lifecycle.mjs';
import syncGarminHandler from '../../../netlify/functions/sync-garmin.mjs';
import recalcPmcHandler from '../../../netlify/functions/recalc-pmc.mjs';
import { appAthleteToDb, dbAthleteToApp, maskDisplayName } from '../../services/supabaseClient';
import { LEGAL_POLICY_VERSION, NON_MEDICAL_NOTICE } from '../../constants/legalTexts';

const ROOT_DIR = path.resolve(import.meta.dirname, '../../..');

function listAllSourceFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'node_modules') {
        out.push(...listAllSourceFiles(full));
      }
    } else if (/\.(js|jsx|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('MDJH v4.0 資安與法規合規完整驗收測試 (T-01 ~ T-12)', () => {
  it('1. AES-256-GCM cryptoBox 加解密完整性、篡改 authTag 攔截與 HMAC 衍生 (T-07)', () => {
    process.env.SECRETS_ENCRYPTION_KEY_V1 = 'a'.repeat(64);
    process.env.COACH_AUTH_PEPPER = 'b'.repeat(64);

    const rawApiKey = 'icu_live_secret_token_987654321';
    const box = encryptSecret(rawApiKey, 1);
    expect(box.cipher_text).not.toContain(rawApiKey);
    expect(box.iv_b64.length).toBeGreaterThan(8);
    expect(box.auth_tag_b64.length).toBeGreaterThan(8);

    const plain = decryptSecret(box);
    expect(plain).toBe(rawApiKey);

    // 任意竄改密文或 AuthTag 必須拋出驗證例外，絕不回傳損毀明文
    expect(() =>
      decryptSecret({
        ...box,
        auth_tag_b64: Buffer.from('0000000000000000').toString('base64'),
      })
    ).toThrow();

    const derived1 = hmacDerive('COACH_AUTH_PEPPER', 'coach:uuid-1');
    const derived2 = hmacDerive('COACH_AUTH_PEPPER', 'coach:uuid-2');
    expect(derived1).toHaveLength(64);
    expect(derived1).not.toBe(derived2);
  });

  it('2. 教練強密碼規範：拒絕 <10 碼、預設 mdjh、與帳號同名或純數字 (T-02)', () => {
    expect(isStrongCoachPassword('mdjh', 'mdjh')).toBe(false);
    expect(isStrongCoachPassword('mdjh123456', 'mdjh123456')).toBe(false);
    expect(isStrongCoachPassword('Short123', 'coach_a')).toBe(false);
    expect(isStrongCoachPassword('123456789012', 'coach_a')).toBe(false);
    expect(isStrongCoachPassword('abcdefghijkl', 'coach_a')).toBe(false);
    expect(isStrongCoachPassword('MdTrack2026!', 'mdjh')).toBe(true);
  });

  it('3. 所有敏感後端 API 未帶 Bearer JWT 呼叫時一律攔截回傳 HTTP 401 (T-08)', async () => {
    const unauthV1Event = {
      httpMethod: 'POST',
      headers: {},
      body: JSON.stringify({ action: 'list', athleteId: '11111111-1111-4111-8111-111111111111' }),
    };

    const r1 = await manageCoachesHandler(unauthV1Event);
    const r2 = await athleteSecretsHandler(unauthV1Event);
    const r3 = await athleteLifecycleHandler(unauthV1Event);
    expect(r1.statusCode).toBe(401);
    expect(r2.statusCode).toBe(401);
    expect(r3.statusCode).toBe(401);

    const makeUnauthReq = () =>
      new Request('https://chiachengtrainingplan.netlify.app/api/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ athleteId: '11111111-1111-4111-8111-111111111111' }),
      });

    const r4 = await syncGarminHandler(makeUnauthReq());
    const r5 = await recalcPmcHandler(makeUnauthReq());
    expect(r4.status).toBe(401);
    expect(r5.status).toBe(401);

    const callerRes = await verifyCaller({ headers: {} });
    expect(callerRes.ok).toBe(false);
    expect(callerRes.status).toBe(401);
  });

  it('4. 角色與組別存取邊界：總管全通、分組教練跨組拒絕、防護員禁改機密、選手僅限本人 (T-03 / T-04 / T-06)', async () => {
    const fakeDb = {
      from: () => ({
        select: () => ({
          eq: (_col, id) => ({
            maybeSingle: async () => ({
              data: { id, group_id: id === 'ath-jump' ? 'jumps' : 'distance' },
            }),
          }),
        }),
      }),
    };

    const superAdmin = {
      ok: true,
      kind: 'staff',
      coach: { role: 'super_admin', allowed_group_ids: null },
      adminDb: fakeDb,
    };
    const jumpCoach = {
      ok: true,
      kind: 'staff',
      coach: { role: 'coach', allowed_group_ids: ['jumps'] },
      adminDb: fakeDb,
    };
    const physio = {
      ok: true,
      kind: 'staff',
      coach: { role: 'physio', allowed_group_ids: null },
      adminDb: fakeDb,
    };
    const athleteA = {
      ok: true,
      kind: 'athlete',
      athlete: { id: 'ath-a' },
      adminDb: fakeDb,
    };

    expect(await assertCanAccessAthlete(superAdmin, 'ath-dist')).toBe(true);
    expect(await assertCanAccessAthlete(jumpCoach, 'ath-jump')).toBe(true);
    expect(await assertCanAccessAthlete(jumpCoach, 'ath-dist')).toBe(false);
    expect(await assertCanAccessAthlete(physio, 'ath-jump', { allowPhysio: true })).toBe(true);
    expect(await assertCanAccessAthlete(physio, 'ath-jump', { allowPhysio: false })).toBe(false);
    expect(await assertCanAccessAthlete(athleteA, 'ath-a')).toBe(true);
    expect(await assertCanAccessAthlete(athleteA, 'ath-b')).toBe(false);
  });

  it('5. 選手資料模型絕不回吐或寫入 telemetry.intervalsApiKey 明文，且登入名單遮罩正確 (T-01 / T-07)', () => {
    expect(maskDisplayName('王小明')).toBe('王○明');
    expect(maskDisplayName('林安')).toBe('林○');

    const appModel = dbAthleteToApp(
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: '王小明',
        group_id: 'distance',
        has_garmin_key: true,
        wearable_sync_enabled: true,
        telemetry: { intervalsApiKey: 'legacy_leaked_key' },
      },
      []
    );
    expect(appModel.intervalsApiKey).toBe('');
    expect(appModel.hasGarminKey).toBe(true);
    expect(appModel.wearableSyncEnabled).toBe(true);

    const dbPayload = appAthleteToDb({
      ...appModel,
      intervalsApiKey: 'should_never_be_saved_to_telemetry',
    });
    expect(dbPayload.telemetry.intervalsApiKey).toBeUndefined();
  });

  it('6. 全站程式碼法規與資安靜態掃描：零醫療診斷違規字眼、零前端 VITE_ 機密洩漏、SQL RLS 鎖死完備 (T-10 / T-12)', () => {
    expect(LEGAL_POLICY_VERSION).toBe('2026.12-v1');
    expect(NON_MEDICAL_NOTICE).toContain('非醫療診斷');

    const srcFiles = listAllSourceFiles(path.join(ROOT_DIR, 'src'));
    const bannedMedicalOrBypass = [
      '疲勞性骨折',
      "Sever's",
      'OSD',
      '診斷結果',
      '復健處方',
      '醫療建議',
      '病歷紀錄',
      'FALLBACK_CRED_DIGEST',
      'VITE_SUPABASE_SERVICE_ROLE',
      'VITE_SECRETS_ENCRYPTION_KEY',
      'VITE_COACH_AUTH_PEPPER',
      'VITE_ATHLETE_AUTH_PEPPER',
    ];

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const term of bannedMedicalOrBypass) {
        expect(content.includes(term), `${path.basename(file)} 包含禁用詞：${term}`).toBe(false);
      }
    }

    const sqlStep1 = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase/migration_v4_01_security_core.sql'),
      'utf8'
    );
    const sqlStep2 = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase/migration_v4_02_rls_lockdown.sql'),
      'utf8'
    );
    expect(sqlStep1).toContain('prevent_audit_log_mutation');
    expect(sqlStep1).toContain('get_login_roster');
    expect(sqlStep2).toContain('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon');
    expect(sqlStep2).toContain('FORCE ROW LEVEL SECURITY');
    expect(sqlStep2).toContain('has_valid_consent');
  });
});
