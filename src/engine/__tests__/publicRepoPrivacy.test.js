import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';

// 程式碼是公開的：不能放任何真的學生資料
describe('公開的程式碼不放學生資料', () => {
  it('示範選手只用 demo- 代號，沒有座號、生日、備註', () => {
    for (const a of DEFAULT_ATHLETES) {
      expect(a.id).toMatch(/^demo-\d+$/);
      expect(a.classSeat || a.birthDate || '').toBe('');
      expect(a.notes).toBe('示範資料');
      for (const pb of a.personalBests) expect(pb.id).toMatch(/^pb-demo\d+-/);
    }
  });

  it('建資料庫的 SQL 不寫入選手', () => {
    const sql = readFileSync(new URL('../../../supabase/schema.sql', import.meta.url), 'utf-8');
    expect(sql).not.toMatch(/INSERT INTO\s+(public\.)?athletes/i);
  });
});
