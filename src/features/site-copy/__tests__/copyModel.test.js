import { describe, it, expect } from 'vitest';
import { COPY_REGISTRY } from '../registry';
import { hasOverLimitField, migrateLegacyLabels, resolveCopy, sanitizeOverrides } from '../copyModel';

describe('site-copy 守門規則', () => {
  it('同意書與法規文字不可進入 COPY_REGISTRY', () => {
    const forbidden = Object.keys(COPY_REGISTRY).filter(
      (k) => k.startsWith('legal.') || k.startsWith('consent.')
    );
    expect(forbidden).toEqual([]);
  });
});

describe('sanitizeOverrides 與遷移', () => {
  it('過濾未登錄 key、空白、與預設相同及超長文字', () => {
    expect(
      sanitizeOverrides({
        'coach.nav.overview': '  點名  ',
        'coach.nav.workouts': '課表庫',
        'athlete.nav.today': '超過六個字的標題會撐爆分頁',
        'unknown.key': '非法',
      })
    ).toEqual({ 'coach.nav.overview': '點名' });
  });

  it('遷移舊 custom_labels', () => {
    expect(migrateLegacyLabels({ nav_overview: '今日點名', nav_weekly: '每週菜單' })).toEqual({
      'coach.nav.overview': '今日點名',
      'coach.nav.weekly': '每週菜單',
    });
  });

  it('resolveCopy 支援插值與超長偵測', () => {
    expect(resolveCopy('coach.today.attentionHdr', {}, { count: 4 })).toBe('需要留意（4 人）');
    expect(hasOverLimitField({ 'athlete.nav.today': '1234567' })).toBe(true);
  });
});
