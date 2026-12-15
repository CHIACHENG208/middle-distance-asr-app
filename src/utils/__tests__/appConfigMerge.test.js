import { describe, expect, it } from 'vitest';
import { mergeAppConfigPartial } from '../appConfigMerge';
import { normalizeAppConfig } from '../storage';

describe('S6：app_config 部分更新', () => {
  const prev = normalizeAppConfig({
    custom_labels: { nav_overview: '隊伍大廳', nav_weekly: '本週菜單' },
    thresholds: { readiness_alert: 55 },
  });

  it('「還原預設」傳入空物件時，custom_labels 真的清空', () => {
    const merged = normalizeAppConfig(mergeAppConfigPartial(prev, { custom_labels: {} }));
    expect(merged.custom_labels).toEqual({});
  });

  it('沒傳 custom_labels 時保留原本的自訂文字', () => {
    const merged = normalizeAppConfig(mergeAppConfigPartial(prev, { ui_mode: 'advanced' }));
    expect(merged.custom_labels).toEqual({ nav_overview: '隊伍大廳', nav_weekly: '本週菜單' });
    expect(merged.ui_mode).toBe('advanced');
  });

  it('物件型設定仍是淺層合併', () => {
    const merged = mergeAppConfigPartial(prev, { thresholds: { acwr_warning: 1.25 } });
    expect(merged.thresholds.readiness_alert).toBe(55);
    expect(merged.thresholds.acwr_warning).toBe(1.25);
  });
});
