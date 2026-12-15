import { describe, expect, it } from 'vitest';
import {
  DISCIPLINE_THEMES,
  METRIC_CATEGORIES,
  METRICS_CATALOG,
} from '../../data/metricsCatalog';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { computeFullAthleteAnalytics } from '../metricsEngine';

describe('Phase 4：全田徑分色指標手冊 (50 項指標與 6 大項目色系)', () => {
  it('1. 完整涵蓋 6 大項目色彩主題與 44+ 項新舊指標無重複 ID', () => {
    expect(Object.keys(DISCIPLINE_THEMES).sort()).toEqual([
      'common',
      'distance',
      'jumps',
      'safety',
      'sprint',
      'strength',
    ]);
    expect(METRICS_CATALOG.length).toBeGreaterThanOrEqual(48);

    const ids = new Set(METRICS_CATALOG.map((m) => m.id));
    expect(ids.size).toBe(METRICS_CATALOG.length);

    for (const disc of Object.keys(DISCIPLINE_THEMES)) {
      expect(METRICS_CATALOG.filter((m) => m.discipline === disc).length).toBeGreaterThan(0);
    }

    const totalCatCount = METRIC_CATEGORIES.reduce((s, c) => s + c.count, 0);
    expect(totalCatCount).toBe(METRICS_CATALOG.length);
  });

  it('2. 全數新指標即時計算不拋錯且附帶器材標籤', () => {
    const full = computeFullAthleteAnalytics(DEFAULT_ATHLETES[0]);
    for (const m of METRICS_CATALOG) {
      expect(m.equipment).toBeTruthy();
      expect(DISCIPLINE_THEMES[m.discipline]).toBeDefined();
      const live = m.getLive(full);
      expect(live.value).toBeTruthy();
      expect(['green', 'amber', 'red', 'pending']).toContain(live.status);
    }
  });
});
