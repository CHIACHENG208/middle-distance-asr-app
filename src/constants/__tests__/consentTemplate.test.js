import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { buildConsentUpdate, needsResign, nextConsentVersion, resolveConsentTemplate } from '../legalTexts';
import { normalizeAppConfig } from '../../utils/storage';
import { readConsentTemplate } from '../../../netlify/functions/consent-template.mjs';

const NOW = '2027-01-05T03:00:00.000Z';

describe('同意書後台修訂', () => {
  it('標題、條款、告知事項都能改，條款裡的版本號跟著換', () => {
    const draft = { title: '新標題', nonMedicalNotice: '聲明', items: ['看過 {版本} 版'], sections: [{ title: '一', content: '內容' }], footerNote: '附註' };
    const next = buildConsentUpdate(null, draft, { by: '教練', now: NOW });
    const shown = resolveConsentTemplate(normalizeAppConfig({ consent_template: next }));
    expect(shown).toEqual({ ...draft, version: '2027.01-v2', items: ['看過 2027.01-v2 版'] });
  });
  it('舊版整份留著，連改兩次兩版都查得到', () => {
    const one = buildConsentUpdate(null, { title: 'A', items: ['a'], sections: [{ title: 's', content: 'c' }] }, { now: NOW });
    const two = buildConsentUpdate(one, { title: 'B', items: ['b'], sections: [] }, { minor: true, now: NOW });
    expect(two.version).toBe('2027.01-v2.1');
    expect(two.history.map((h) => h.version)).toEqual(['2027.01-v2', '2026.12-v1']);
    expect(two.history[0].items).toEqual(['a']);
    expect(two.history[1].sections).toHaveLength(6);
  });
  it('只改錯字不用重簽，內容有變要', () => {
    expect(nextConsentVersion('2026.12-v1', { minor: true })).toBe('2026.12-v1.1');
    expect(needsResign('2026.12-v1', '2026.12-v1.1')).toBe(false);
    expect(needsResign('2026.12-v1.1', '2027.01-v2')).toBe(true);
  });
  it('公開給家長的不含歷史版本和修改人', async () => {
    const value = buildConsentUpdate(null, { title: 'A', items: ['a'], sections: [] }, { by: '教練', now: NOW });
    const q = { select: () => q, eq: () => q, maybeSingle: vi.fn().mockResolvedValue({ data: { value }, error: null }) };
    const out = await readConsentTemplate({ from: () => q });
    expect(out.version).toBe('2027.01-v2');
    expect(out).not.toHaveProperty('history');
    expect(out).not.toHaveProperty('savedBy');
  });
  it('線上簽署寫入的類別要是資料庫收的那一種', () => {
    const fn = readFileSync(new URL('../../../netlify/functions/consent-sign.mjs', import.meta.url), 'utf8');
    const sql = readFileSync(new URL('../../../supabase/migration_v4_01_security_core.sql', import.meta.url), 'utf8');
    const channel = /consent_channel: '([^']+)'/.exec(fn)[1];
    expect(sql).toMatch(new RegExp(`CHECK \\(consent_channel IN \\([^)]*'${channel}'`));
  });
});
