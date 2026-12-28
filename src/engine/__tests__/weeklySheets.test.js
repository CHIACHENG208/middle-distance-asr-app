import { describe, expect, it } from 'vitest';
import {
  applySheetAssignments,
  buildPersonalPlan,
  buildJumpWeeklyTemplate,
  compute1RmTargetsForAthlete,
  createWeeklySheet,
  detectAssignmentConflicts,
  findPreviousWeekSheetForAthletes,
  formatWeekRangeLabel,
  getAssignedHistoryForAthlete,
  getAssignedSheetForAthleteWeek,
  getAthleteIdsForSheet,
  getSharedSheet,
  getWeekStartMonday,
  shiftWeekStart,
  splitAthleteToPersonalSheet,
} from '../../utils/weeklySheetsEngine';

describe('v3.0 任意多選對象週課表引擎（課表本體 ＋ 選手週次指派關聯）', () => {
  it('1. 週一基準日期換算與前後週切換精確無誤', () => {
    // 2026-12-07 為週一，2026-12-13 為週日 -> 皆歸屬 2026-12-07
    expect(getWeekStartMonday('2026-12-07')).toBe('2026-12-07');
    expect(getWeekStartMonday('2026-12-09')).toBe('2026-12-07');
    expect(getWeekStartMonday('2026-12-13')).toBe('2026-12-07');
    expect(shiftWeekStart('2026-12-07', -1)).toBe('2026-11-30');
    expect(shiftWeekStart('2026-12-07', 1)).toBe('2026-12-14');

    const { rangeText } = formatWeekRangeLabel('2026-12-07', new Date(2026, 11, 8));
    expect(rangeText).toContain('12/7');
    expect(rangeText).toContain('12/13');
  });

  it('2. 嚴格鎖死 (athlete_id, week_start) 唯一指派並正確偵測覆蓋衝突', () => {
    const week = '2026-12-07';
    const sheetA = createWeeklySheet({ weekStart: week, title: '基礎有氧週' });
    const sheetB = createWeeklySheet({ weekStart: week, title: '專項強化週' });
    const sheets = [sheetA, sheetB];

    // 先將 林承翰(a1)、陳柏宇(a2) 指派至 sheetA
    let assigns = applySheetAssignments([], week, sheetA.id, ['a1', 'a2']);
    expect(getAthleteIdsForSheet(assigns, sheetA.id, week)).toEqual(['a1', 'a2']);

    // 欲將 a1 與 a3 指派至 sheetB -> 應偵測到 a1 衝突（目前歸屬《基礎有氧週》）
    const conflicts = detectAssignmentConflicts(assigns, sheets, week, sheetB.id, ['a1', 'a3']);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].athleteId).toBe('a1');
    expect(conflicts[0].currentSheetTitle).toBe('基礎有氧週');

    // 確認覆蓋發布後，a1 唯一歸屬 sheetB，sheetA 僅剩 a2，同一週絕不重複
    assigns = applySheetAssignments(assigns, week, sheetB.id, ['a1', 'a3']);
    expect(getAthleteIdsForSheet(assigns, sheetA.id, week)).toEqual(['a2']);
    expect(getAthleteIdsForSheet(assigns, sheetB.id, week)).toEqual(['a1', 'a3']);
    expect(assigns.filter((a) => a.athleteId === 'a1' && a.weekStart === week)).toHaveLength(1);
  });

  it('3. 週中「單人拆出微調」深拷貝獨立課表，完全不影響同組其餘選手', () => {
    const week = '2026-12-07';
    const groupSheet = createWeeklySheet({
      weekStart: week,
      title: '男A專項週',
      payload: buildJumpWeeklyTemplate(),
    });
    const assigns = applySheetAssignments([], week, groupSheet.id, ['a1', 'a2', 'a3']);

    const { sheets: nextSheets, assignments: nextAssigns, newSheet } =
      splitAthleteToPersonalSheet([groupSheet], assigns, {
        sourceSheet: groupSheet,
        athlete: { id: 'a2', name: '陳柏宇', groupId: 'distance' },
        weekStart: week,
      });

    expect(nextSheets).toHaveLength(2);
    expect(newSheet.id).not.toBe(groupSheet.id);
    expect(newSheet.title).toContain('陳柏宇');
    expect(getAthleteIdsForSheet(nextAssigns, groupSheet.id, week)).toEqual(['a1', 'a3']);
    expect(getAthleteIdsForSheet(nextAssigns, newSheet.id, week)).toEqual(['a2']);

    // 修改拆出後的個人課表，絕不影響原本共用課表內容
    newSheet.payload.days[2].sessionCount = 0;
    expect(groupSheet.payload.days[2].sessionCount).toBe(1);
  });

  it('3b.「只改他」先給一份複本，沒有發布前整組那份和指派都不變', () => {
    const week = '2026-12-07';
    const group = createWeeklySheet({ weekStart: week, title: '男A專項週', payload: buildJumpWeeklyTemplate() });
    const assigns = applySheetAssignments([], week, group.id, ['a1', 'a2', 'a3']);
    expect(getSharedSheet([group], assigns, 'a2', week)).toEqual({ sheet: group, count: 3 });
    expect(getSharedSheet([group], assigns, 'a9', week)).toEqual({ sheet: null, count: 0 });

    const before = JSON.stringify(group);
    const plan = buildPersonalPlan(group, { id: 'a2', name: '選手乙' });
    expect(plan.title).toBe('男A專項週（選手乙微調）');
    plan.days[2].sessions.length = 0;
    expect(JSON.stringify(group)).toBe(before);
    // 再改一次不會一直疊名字
    expect(buildPersonalPlan({ ...group, title: plan.title }, { name: '選手乙' }).title).toBe(plan.title);

    expect(buildPersonalPlan(group, [{ name: '選手乙' }, { name: '選手丙' }]).title).toBe('男A專項週（選手乙、選手丙微調）');
    expect(buildPersonalPlan(group, [{ name: '選手乙' }, { name: '選手丙' }, { name: '選手丁' }]).title).toBe('男A專項週（選手乙等 3 人微調）');

    // 發布之後只有他換過去
    const mine = createWeeklySheet({ weekStart: week, title: plan.title, payload: plan });
    const next = applySheetAssignments(assigns, week, mine.id, ['a2']);
    expect(getSharedSheet([group, mine], next, 'a1', week).count).toBe(2);
    expect(getSharedSheet([group, mine], next, 'a2', week).sheet.id).toBe(mine.id);
  });

  it('4. 一鍵複製上週課表、選手端未指派回傳 null、分析歷週完全隔離跨組污染與 1RM 公斤換算', () => {
    const wPrev = '2026-11-30';
    const wCur = '2026-12-07';

    const distPrev = createWeeklySheet({ weekStart: wPrev, title: '長跑第1週', groupId: 'distance' });
    const jumpCur = createWeeklySheet({
      weekStart: wCur,
      title: '跳部爆發週',
      groupId: 'jumps',
      payload: buildJumpWeeklyTemplate(),
    });
    const sheets = [distPrev, jumpCur];

    let assigns = applySheetAssignments([], wPrev, distPrev.id, ['a1', 'a2']);
    assigns = applySheetAssignments(assigns, wCur, jumpCur.id, ['j1']);

    // 查詢 a1/a2 在 wCur 的上週課表 -> 精準找到 distPrev
    const foundPrev = findPreviousWeekSheetForAthletes(sheets, assigns, wCur, ['a1', 'a2']);
    expect(foundPrev?.id).toBe(distPrev.id);

    // 選手端獨立查詢：a1 在 wCur 尚未被指派 -> 回傳 null；j1 精準拿到跳部爆發週
    expect(getAssignedSheetForAthleteWeek(sheets, assigns, 'a1', wCur)).toBeNull();
    expect(getAssignedSheetForAthleteWeek(sheets, assigns, 'j1', wCur)?.title).toBe('跳部爆發週');

    // 訓練分析隔離：j1 的歷週序列絕不含長跑第1週
    const j1Hist = getAssignedHistoryForAthlete(sheets, assigns, 'j1');
    expect(j1Hist).toHaveLength(1);
    expect(j1Hist[0].sheetId).toBe(jumpCur.id);

    // 1RM 公斤數自動換算
    const targets = compute1RmTargetsForAthlete(
      { specialtyMetrics: { rmClean: 60, rmSquat: 100 } },
      { mode: 'RM', lowPct: 0.8, highPct: 0.85 }
    );
    expect(targets).toHaveLength(2);
    expect(targets[0].targetText).toBe('48–51 kg');
    expect(targets[1].targetText).toBe('80–85 kg');
  });
});
