import { describe, it, expect } from 'vitest';
import { buildCoachNav } from '../coachNav';
import { readLayoutSettings } from '../layoutSettings';

describe('側欄導覽', () => {
  const nav = buildCoachNav({ labels: { nav_overview: '今日戰情' }, teamAlertCount: 3, currentHasAlert: true });
  const items = nav.flatMap((s) => s.items);
  const byTo = (to) => items.find((i) => i.to === to);

  it('5 個分組、14 個頁面（含賽季行事曆與出賽名單），路由不變', () => {
    expect(nav).toHaveLength(5);
    expect(items).toHaveLength(14);
    expect(byTo('/coach/calendar')?.label).toBe('賽季行事曆');
    expect(byTo('/coach/raceday')?.label).toBe('出賽名單');
  });
  it('舊的 custom_labels（nav_overview）仍然生效', () => {
    expect(byTo('/coach/overview').label).toBe('今日戰情');
  });
  it('全隊留意人數與目前選手警戒各自顯示在對應頁面', () => {
    expect(byTo('/coach/overview').badge).toBe(3);
    expect(byTo('/coach/monitor').badge).toBe('!');
  });
  it('其他頁面沒有徽章', () => {
    const others = items.filter((i) => !['/coach/overview', '/coach/monitor'].includes(i.to));
    expect(others.every((i) => i.badge === null)).toBe(true);
  });
});

describe('防護員', () => {
  it('看不到回報追蹤和日誌，其他頁面照舊', () => {
    const to = (o) => buildCoachNav(o).flatMap((s) => s.items).map((i) => i.to);
    expect(to({ isPhysio: true })).toEqual(to({}).filter((x) => !['/coach/tracking', '/coach/journal'].includes(x)));
  });
});

describe('總管專屬頁面', () => {
  it('「選手端文字」只出現在總管的側欄', () => {
    const normal = buildCoachNav({}).flatMap((s) => s.items).map((i) => i.to);
    const admin = buildCoachNav({ isSuperAdmin: true }).flatMap((s) => s.items).map((i) => i.to);
    expect(normal).not.toContain('/coach/athlete-copy');
    expect(admin).toContain('/coach/athlete-copy');
  });
});

describe('版面設定', () => {
  it('預設：展開側欄', () => {
    const ls = readLayoutSettings({});
    expect(ls.sidebarWidthCls).toBe('w-64');
    expect(ls.isCollapsed).toBe(false);
  });
  it('只留圖示、間距', () => {
    const ls = readLayoutSettings({ coach_ui_layout: { sidebarMode: 'collapsed', tableDensity: 'comfortable' } });
    expect([ls.isCollapsed, ls.sidebarWidthCls, ls.mainPadCls]).toEqual([true, 'w-16', 'p-5 lg:p-7']);
  });
});
