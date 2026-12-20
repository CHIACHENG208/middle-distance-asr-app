import { describe, expect, it } from 'vitest';
import { getCurrentWeekMacroPhase, buildSeasonMacrocycle } from '../../../engine/seasonEngine';
import { phaseForWeek } from '../../../engine/core/periodization/periodContext';
import { DEFAULT_SLOTS, normalizePeriodSettings } from '../../../engine/core/periodization/periodSettings';
import { draftWeek, hoursOfStart, weekTarget } from '../../../engine/core/periodization/weekPlanner';
import { fracOf } from '../../../engine/core/periodization/periodContext';
import {
  buildContinueProgressTemplate,
  buildDualPeakSeasonTemplate,
  detectAthletePeriodDivergence,
  detectStopPracticeDays,
  detectWeekMeets,
  filterCompetitionsForScope,
  resolveCustomBlockForWeek,
} from '../customPeriodBlocks';
import { buildLeaderboards } from '../../team-bests/teamBestsModel';
import { buildAnnualRecordsBoard } from '../../results/annualRecordsModel';

describe('v6.0 自訂週期區塊引擎、雙高峰銜接與 B 級賽避峰規則', () => {
  it('接續既有進度範本：過去已進行 6 週 GPP、剩餘 2 週時，本週精確定位為第 7/8 週且不重設為 W1', () => {
    const blocks = buildContinueProgressTemplate({
      currentWeekStart: '2026-12-21',
      currentPhase: 'GPP',
      completedWeeks: 6,
      remainingWeeks: 2,
      groupId: 'all',
    });

    const resolved = resolveCustomBlockForWeek('2026-12-21', blocks, 'sprint');
    expect(resolved).not.toBeNull();
    expect(resolved.code).toBe('GPP');
    expect(resolved.weekInPhase).toBe(7);
    expect(resolved.totalWeeks).toBe(8);
    expect(resolved.progressText).toBe('第 7/8 週');

    // 下下週（2027-01-04）應無縫接續進入 SPP 第 1 週
    const nextPhase = resolveCustomBlockForWeek('2027-01-04', blocks, 'sprint');
    expect(nextPhase.code).toBe('SPP');
    expect(nextPhase.weekInPhase).toBe(1);
  });

  it('組別專屬區塊覆寫全隊通用區塊，並正確持久化於 normalizePeriodSettings', () => {
    const settings = normalizePeriodSettings({
      phaseMode: 'custom',
      customBlocks: [
        {
          id: 'all-gpp',
          groupId: 'all',
          phase: 'GPP',
          label: '全隊基礎期',
          startDate: '2026-12-07',
          endDate: '2027-01-17',
          wavePattern: '3:1',
        },
        {
          id: 'jumps-spp',
          groupId: 'jumps',
          phase: 'SPP',
          label: '跳部提前專項期',
          startDate: '2026-12-21',
          endDate: '2027-01-24',
          wavePattern: '2:1',
        },
      ],
    });

    expect(settings.phaseMode).toBe('custom');
    expect(resolveCustomBlockForWeek('2026-12-21', settings.customBlocks, 'sprint').code).toBe('GPP');
    expect(resolveCustomBlockForWeek('2026-12-21', settings.customBlocks, 'jumps').code).toBe('SPP');
    expect(resolveCustomBlockForWeek('2026-12-21', settings.customBlocks, 'jumps').label).toBe('跳部提前專項期');
  });

  it('雙高峰銜接（Issurin 2010）：兩場 A 級目標賽間隔 <= 8 週時，賽後僅休 1 週且絕不退回 GPP', () => {
    const comps = [
      { id: 'b1', name: '116年春季盃', date: '2027-02-17', priority: 'B' },
      { id: 'b2', name: '116年青年盃', date: '2027-02-23', priority: 'B' },
      { id: 'a1', name: '115學年市中運', date: '2027-03-02', priority: 'A' },
      { id: 'a2', name: '116年全中運', date: '2027-04-18', priority: 'A' },
    ];

    // 2/22（B 級賽後、距離市中運 1 週）：不得被 B 級賽誤觸發 TRANS，應為市中運賽前減量 TAPER_2
    const preCity = getCurrentWeekMacroPhase('2027-02-22', comps);
    expect(preCity.code).toBe('TAPER_2');

    // 3/8（市中運後第 1 週，距全中運 6 週）：1 週過渡恢復 TRANS，且 phaseForWeek 維持 SPP 品質權重不退 GPP
    const postCityW1 = getCurrentWeekMacroPhase('2027-03-08', comps);
    expect(postCityW1.code).toBe('TRANS');
    expect(postCityW1.isDualPeakBridge).toBe(true);
    expect(phaseForWeek('2027-03-08', comps, []).phase).toBe('SPP');

    // 3/15（市中運後第 2 週）：立即進入 SPP 專項再銳化，不延長 TRANS 也不退回 GPP
    const postCityW2 = getCurrentWeekMacroPhase('2027-03-15', comps);
    expect(postCityW2.code).toBe('SPP');

    // 雙高峰範本產生器亦完全不包含兩賽之間的 GPP
    const dualBlocks = buildDualPeakSeasonTemplate({
      anchorWeekStart: '2027-01-04',
      competitions: comps,
    });
    const bridgeBlock = resolveCustomBlockForWeek('2027-03-15', dualBlocks, 'all');
    expect(bridgeBlock.code).not.toBe('GPP');
  });

  it('B 級賽微週期避峰與停練日連動：週三 B 級賽前 48–72 小時不排高強度衝突課，週四後照常訓練', () => {
    const comps = [
      { id: 'b1', name: '春季盃', date: '2027-02-17', priority: 'B' }, // 週三 (day=2)
      { id: 'a1', name: '市中運', date: '2027-03-02', priority: 'A' },
    ];
    const wm = detectWeekMeets('2027-02-15', comps);
    expect(wm.primaryAMeet).toBeNull();
    expect(wm.secondaryBMeets).toHaveLength(1);
    expect(wm.firstBMeet.dayIndex).toBe(2);
    expect(wm.firstBMeetAt).toBe(2 * 24 + 8);

    // 停練日偵測
    const stop = detectStopPracticeDays('2027-02-15', [
      { id: 'ev-1', type: 'stop_practice', title: '校慶補假停練', startDate: '2027-02-19', endDate: '2027-02-19' },
    ]);
    expect(stop.daySet.has(4)).toBe(true); // 週五停練

    // 將 B 級賽 raceAt 代入排課器：自動排出的整週課表零衝突，且週四／週六仍能正常排課
    const openSlots = DEFAULT_SLOTS.filter((s) => !wm.bMeetDaySet.has(s.day))
      .map((s) => ({ ...s, at: hoursOfStart(s.day, s.start) }))
      .sort((a, b) => a.at - b.at);
    const t = weekTarget({ profile: 's100', phase: 'SPP', weekInPhase: 2, slots: openSlots });
    const drafted = draftWeek({
      slots: openSlots,
      env: {
        profile: 's100',
        phase: 'SPP',
        weekInPhase: 2,
        target: t.target,
        light: t.light,
        wave: t.wave,
        frac: fracOf(2, { light: t.light }),
        keyCap: 4,
        fixed: [],
        recent: new Set(),
        raceAt: wm.firstBMeetAt,
        fill: 1,
      },
    });
    expect(drafted.issues).toEqual([]);
    // 確認週三之後（day > 2）仍有訓練課，不會像 A 級賽整週後面全空
    const postBMeetSessions = openSlots.filter((s, idx) => s.day > 2 && drafted.plan[idx]?.length > 0);
    expect(postBMeetSessions.length).toBeGreaterThan(0);

    // 甘特圖亦能套用自訂區塊顯示
    const blocks = buildContinueProgressTemplate({ currentWeekStart: '2027-02-15', currentPhase: 'SPP', completedWeeks: 3, remainingWeeks: 2 });
    const macro = buildSeasonMacrocycle('2027-02-15', comps, 8, {
      resolveCustomBlock: (wk) => resolveCustomBlockForWeek(wk, blocks, 'all'),
    });
    expect(macro.activePhase.name).toContain('第 4/5 週');
  });

  it('個別選手不同目標賽事與專屬週期覆寫：全中運組 vs 青年盃組各自獨立計算，並偵測分歧', () => {
    const comps = [
      { id: 'c-nyg', name: '116全中運', date: '2027-04-18', priority: 'A', athleteIds: ['ath-a'] },
      { id: 'c-youth', name: '116青年盃', date: '2027-02-23', priority: 'A', athleteIds: ['ath-b'] },
    ];
    const blocks = [
      { id: 'b-all', groupId: 'all', athleteIds: [], phase: 'GPP', label: '全隊基礎期', startDate: '2027-02-01', endDate: '2027-02-28', wavePattern: '3:1' },
      { id: 'b-ath-b', groupId: 'all', athleteIds: ['ath-b'], phase: 'TAPER', label: '青年盃減量', startDate: '2027-02-15', endDate: '2027-02-28', wavePattern: 'flat' },
    ];

    expect(filterCompetitionsForScope(comps, { athleteIds: ['ath-a'] }).map((c) => c.id)).toEqual(['c-nyg']);
    expect(filterCompetitionsForScope(comps, { athleteIds: ['ath-b'] }).map((c) => c.id)).toEqual(['c-youth']);

    expect(resolveCustomBlockForWeek('2027-02-15', blocks, { groupId: 'sprint', athleteIds: ['ath-a'] }).code).toBe('GPP');
    expect(resolveCustomBlockForWeek('2027-02-15', blocks, { groupId: 'sprint', athleteIds: ['ath-b'] }).code).toBe('TAPER');

    const div = detectAthletePeriodDivergence('2027-02-15', blocks, comps, [
      { id: 'ath-a', name: '甲生', groupId: 'sprint' },
      { id: 'ath-b', name: '乙生', groupId: 'sprint' },
    ]);
    expect(div.hasDivergence).toBe(true);
    expect(div.groups).toHaveLength(2);
  });

  it('接力 4 棒彙整：選手端全隊榜與教練端年度紀錄皆將 4 位隊員合併為 1 組完整顯示', () => {
    const relayRows = [
      { athleteKey: 'a1', maskedName: '陳小美', sex: 'female', groupId: 'sprint', event: '4x100m接力', mark: '50.05', markDate: '2026-11-10', isMe: false },
      { athleteKey: 'a2', maskedName: '林小芳', sex: 'female', groupId: 'sprint', event: '4x100m接力', mark: '50.05', markDate: '2026-11-10', isMe: true },
      { athleteKey: 'a3', maskedName: '李小華', sex: 'female', groupId: 'sprint', event: '4x100m接力', mark: '50.05', markDate: '2026-11-10', isMe: false },
      { athleteKey: 'a4', maskedName: '王小玲', sex: 'female', groupId: 'sprint', event: '4x100m接力', mark: '50.05', markDate: '2026-11-10', isMe: false },
    ];
    const boards = buildLeaderboards(relayRows);
    expect(boards).toHaveLength(1);
    expect(boards[0].isRelay).toBe(true);
    expect(boards[0].entries).toHaveLength(1);
    expect(boards[0].entries[0].relayMembers).toEqual(['陳小美', '林小芳', '李小華', '王小玲']);
    expect(boards[0].entries[0].isMe).toBe(true);

    // 教練端年度紀錄：即使由 notes 帶入接力隊員，也應直接輸出 4 人名單
    const coachBoard = buildAnnualRecordsBoard({
      sex: 'female',
      year: 'all',
      athletes: [{ id: 'a1', name: '陳小美', sex: 'female', groupId: 'sprint' }],
      results: [
        {
          id: 'r1',
          athlete_id: 'a1',
          event: '4x100m接力',
          mark_raw: '50.05',
          mark_value: 50.05,
          meet_date: '2026-11-10',
          meet_name: '中正盃',
          notes: '接力隊員：陳小美、林小芳、李小華、王小玲',
        },
      ],
    });
    const sec = coachBoard.sections.find((s) => s.event === '4x100m接力');
    expect(sec.isRelay).toBe(true);
    expect(sec.entries).toHaveLength(1);
    expect(sec.entries[0].relayMembers).toEqual(['陳小美', '林小芳', '李小華', '王小玲']);
  });
});
