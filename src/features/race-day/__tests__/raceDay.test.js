import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/supabaseClient', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));
import {
  QUALIFYING_STANDARDS_115,
  QUALIFYING_STANDARDS_META,
  buildDefaultQualifyingStandards115,
  buildQualifyingStandardRows115,
} from '../../../data/qualifyingStandards115';
import { DEFAULT_APP_CONFIG, normalizeAppConfig } from '../../../utils/storage';
import {
  DEFAULT_CHECKIN_MINS,
  applyWarmupTemplate,
  buildGearChecklist,
  detectRaceConflicts,
  formatHHMM,
  formatOfficialLeaveList,
  formatParentSummary,
  inferEventCategory,
  parseHHMM,
  resolveEffectiveTimes,
  shiftHHMM,
  shiftMeetEntryTimes,
  sortWarmupItems,
} from '../raceDayModel';
import {
  buildAthleteRosterRows,
  filterRosterRows,
  findPrelimCandidates,
  toggleAthleteInList,
} from '../raceRosterModel';
import {
  buildRaceTemplateWorkbook,
  detectSheetType,
  expandMergedSheet,
  matchTokensToAthletes,
  parseRaceExcelBuffers,
} from '../excelNoticeParser';
import {
  deleteRaceMeet,
  fetchRaceMeets,
  fetchRacePlans,
  loadWarmupTemplate,
  saveAthleteRacePlan,
  saveRaceMeet,
  saveWarmupTemplate,
} from '../raceDayService';

const SAMPLE_ATHLETES = [
  { id: 'ath-1', name: '王品諺', classSeat: '801-01', groupId: 'distance', mainEvent: '1500m' },
  { id: 'ath-2', name: '林宥辰', classSeat: '802-05', groupId: 'sprint', mainEvent: '100m' },
  { id: 'ath-3', name: '陳采薇', classSeat: '901-12', groupId: 'jumps', mainEvent: '跳遠' },
  { id: 'ath-4', name: '張宇軒', classSeat: '701-08', groupId: 'distance', mainEvent: '800m' },
];

describe('v4.5 115 全中錦參賽標準與預設設定串接', () => {
  it('包含完整國男／國女標準、器材規格與全能規則備註', () => {
    expect(QUALIFYING_STANDARDS_META.year).toBe('115');
    expect(QUALIFYING_STANDARDS_115.male['110mH'].spec).toBe('0.914m');
    expect(QUALIFYING_STANDARDS_115.female['100mH'].spec).toBe('0.762m');
    expect(QUALIFYING_STANDARDS_115.male['3000mW'].value).toBeNull();
    expect(QUALIFYING_STANDARDS_115.female['鉛球(3K)'].value).toBe(10.4);

    const flat = buildDefaultQualifyingStandards115();
    expect(flat.meta.meetName).toBe('115年全中錦');
    expect(flat.male['1500m']).toBe(275);
    expect(flat.male['3000mW']).toBeUndefined();
    expect(flat.female['跳遠']).toBe(4.85);

    const rows = buildQualifyingStandardRows115();
    expect(rows.length).toBeGreaterThanOrEqual(40);
    expect(DEFAULT_APP_CONFIG.qualifying_standards.some((r) => r.id === 'std115-b-1500m')).toBe(true);
    expect(DEFAULT_APP_CONFIG.qualifying_standards_115.meta.year).toBe('115');

    const norm = normalizeAppConfig({});
    expect(norm.qualifying_standards.some((r) => r.id === 'std115-g-100m')).toBe(true);
    expect(norm.qualifying_standards_115.female['100m']).toBe(13.22);
  });
});

describe('v4.5 raceDayModel 純函式', () => {
  it('時間換算、類別推斷與檢錄自動／手動微調', () => {
    expect(parseHHMM('09:30')).toBe(570);
    expect(parseHHMM('25:00')).toBeNull();
    expect(formatHHMM(570)).toBe('09:30');
    expect(shiftHHMM('10:00', -25)).toBe('09:35');
    expect(inferEventCategory('跳遠')).toBe('field');
    expect(inferEventCategory('4x100m接力')).toBe('relay');
    expect(inferEventCategory('全能運動')).toBe('combined');
    expect(inferEventCategory('1500m')).toBe('track');

    const fieldEntry = {
      id: 'e1',
      eventName: '跳遠',
      timeSlots: [{ label: '起賽', time: '13:30' }],
    };
    const autoTimes = resolveEffectiveTimes(fieldEntry, null, DEFAULT_CHECKIN_MINS);
    expect(autoTimes.leadMins).toBe(45);
    expect(autoTimes.autoCheckinTime).toBe('12:45');
    expect(autoTimes.checkinTime).toBe('12:45');
    expect(autoTimes.checkinManual).toBe(false);

    const overrideEntry = { ...fieldEntry, checkinBeforeMin: 35 };
    const plan = { custom_race_time: '13:45', custom_checkin_time: '13:05' };
    const customTimes = resolveEffectiveTimes(overrideEntry, plan, DEFAULT_CHECKIN_MINS);
    expect(customTimes.raceTime).toBe('13:45');
    expect(customTimes.raceTimeManual).toBe(true);
    expect(customTimes.autoCheckinTime).toBe('13:10');
    expect(customTimes.checkinTime).toBe('13:05');
    expect(customTimes.checkinManual).toBe(true);
  });

  it('大會延誤一鍵順延與同日撞場 (<90分) 偵測', () => {
    const entries = [
      { id: 'e1', date: '2026-04-18', eventName: '100m', timeSlots: [{ label: '第1組', time: '10:30' }] },
      { id: 'e2', date: '2026-04-19', eventName: '200m', timeSlots: [{ label: '第1組', time: '09:00' }] },
    ];
    const shifted = shiftMeetEntryTimes(entries, { date: '2026-04-18', deltaMins: 15 });
    expect(shifted[0].timeSlots[0].time).toBe('10:45');
    expect(shifted[0].delayMins).toBe(15);
    expect(shifted[1].timeSlots[0].time).toBe('09:00');

    const conflicts = detectRaceConflicts([
      { entry: { date: '2026-04-18', eventName: '100m' }, times: { raceTime: '10:00' } },
      { entry: { date: '2026-04-18', eventName: '跳遠' }, times: { raceTime: '11:10' } },
      { entry: { date: '2026-04-18', eventName: '4x100m' }, times: { raceTime: '14:00' } },
    ]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ first: '100m', second: '跳遠', gapMins: 70 });
  });

  it('熱身排序、慣用熱身範本換算、裝備清單與家長／公假文字', () => {
    const sorted = sortWarmupItems([
      { id: '1', time: '', text: '收操' },
      { id: '2', time: '09:00', text: '漸速跑' },
      { id: '3', time: '08:30', text: '慢跑' },
    ]);
    expect(sorted.map((x) => x.id)).toEqual(['3', '2', '1']);

    const applied = applyWarmupTemplate(
      [
        { beforeCheckinMin: 40, text: '慢跑 12 分' },
        { beforeCheckinMin: 15, text: '換釘鞋＋漸速跑' },
      ],
      '09:05'
    );
    expect(applied.map((x) => x.time)).toEqual(['08:25', '08:50']);

    const gear = buildGearChecklist(
      [{ uniform: '深藍短袖隊服' }],
      ['請帶比賽服、號碼布、別針、學生證、健保卡與釘鞋']
    );
    expect(gear).toContain('隊服：深藍短袖隊服');
    expect(gear).toContain('釘鞋');

    const summary = formatParentSummary(
      { name: '115年全中錦' },
      SAMPLE_ATHLETES[0],
      {
        assemblies: [{ dateLabel: '4/18', time: '07:00', location: '明德大門口', uniform: '深藍短袖隊服' }],
        entries: [
          {
            entry: { date: '2026-04-18', eventName: '1500m', round: '預賽' },
            times: { raceTime: '09:30', checkinTime: '09:05' },
          },
        ],
        notices: ['請帶號碼布與釘鞋'],
      }
    );
    expect(summary).toContain('【115年全中錦】王品諺');
    expect(summary).toContain('起賽 09:30（檢錄 09:05）');

    const leaveText = formatOfficialLeaveList(
      { name: '115年全中錦' },
      '2026-04-18',
      [
        { athlete: SAMPLE_ATHLETES[0], entries: [{ entry: { date: '2026-04-18' } }] },
        { athlete: SAMPLE_ATHLETES[1], entries: [] },
      ]
    );
    expect(leaveText).toContain('公假人數：1 人（其餘 1 人無賽程，正常上課）');
    expect(leaveText).toContain('801-01 王品諺');
  });
});

describe('v4.5 raceRosterModel 出賽名單與預賽晉級候選人', () => {
  it('建立出賽矩陣、篩選有出賽／無賽程、找預賽候選人與切換名單', () => {
    const meet = {
      id: 'meet-1',
      name: '115全中錦',
      entries: [
        {
          id: 'e-pre',
          date: '2026-04-18',
          eventName: '1500m',
          round: '預賽',
          timeSlots: [{ label: '起賽', time: '09:30' }],
          athleteIds: ['ath-1', 'ath-4'],
        },
        {
          id: 'e-fin',
          date: '2026-04-19',
          eventName: '1500m',
          round: '決賽',
          timeSlots: [{ label: '起賽', time: '10:00' }],
          athleteIds: [],
        },
      ],
      assemblies: [{ id: 'a1', athleteIds: ['ath-1', 'ath-4'] }],
    };

    const rows = buildAthleteRosterRows(meet, SAMPLE_ATHLETES, []);
    expect(filterRosterRows(rows, { mode: 'competing' })).toHaveLength(2);
    expect(filterRosterRows(rows, { mode: 'idle' })).toHaveLength(2);
    expect(filterRosterRows(rows, { query: '1500m' })).toHaveLength(2);

    const prelimIds = findPrelimCandidates(meet.entries, meet.entries[1]);
    expect(prelimIds).toEqual(['ath-1', 'ath-4']);

    const toggled = toggleAthleteInList(meet.entries, 'e-fin', 'ath-1');
    expect(toggled[1].athleteIds).toEqual(['ath-1']);
    const toggledBack = toggleAthleteInList(toggled, 'e-fin', 'ath-1');
    expect(toggledBack[1].athleteIds).toEqual([]);
  });
});

describe('v4.5 excelNoticeParser（合併儲存格、三段人名配對、雙模式與範本）', () => {
  it('展開 !merges 並正確辨識工作表類型', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['日期', '項目', '賽別', '起賽時間', '出賽選手'],
      ['2026-04-18', '1500m', '預賽', '09:30', '王品諺'],
      ['', '800m', '預賽', '11:00', '品諺'],
    ]);
    ws['!merges'] = [{ s: { r: 1, c: 0 }, e: { r: 2, c: 0 } }];
    const expanded = expandMergedSheet(ws);
    expect(expanded[2][0]).toBe('2026-04-18');
    expect(detectSheetType(expanded, '賽程表')).toBe('schedule');
  });

  it('三段人名配對：全名、兩字簡稱、組別／主項反查與未配對提示', () => {
    const res = matchTokensToAthletes('王品諺、宥辰、跳部、神祕客', SAMPLE_ATHLETES);
    expect(res.matchedIds).toEqual(expect.arrayContaining(['ath-1', 'ath-2', 'ath-3']));
    expect(res.unmatchedTokens).toEqual(['神祕客']);
  });

  it('支援單檔雙分頁（直接解析內建範本）與雙檔分開上傳', () => {
    const tplWb = buildRaceTemplateWorkbook();
    expect(tplWb.SheetNames).toEqual(['賽程表', '集合通知單']);
    const buf = XLSX.write(tplWb, { type: 'array', bookType: 'xlsx' });

    const parsedSingle = parseRaceExcelBuffers(
      [{ name: '115全中錦通知.xlsx', buffer: buf }],
      SAMPLE_ATHLETES
    );
    expect(parsedSingle.meetName).toBe('115全中錦通知');
    expect(parsedSingle.startDate).toBe('2026-04-18');
    expect(parsedSingle.entries).toHaveLength(3);
    expect(parsedSingle.entries[1].timeSlots).toHaveLength(3);
    expect(parsedSingle.assemblies).toHaveLength(2);
    expect(parsedSingle.notices.length).toBeGreaterThanOrEqual(2);

    // 雙檔分開上傳
    const wb1 = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb1, tplWb.Sheets['賽程表'], '賽程表');
    const wb2 = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb2, tplWb.Sheets['集合通知單'], '集合通知單');
    const parsedDual = parseRaceExcelBuffers(
      [
        { name: '賽程表.xlsx', buffer: XLSX.write(wb1, { type: 'array', bookType: 'xlsx' }) },
        { name: '集合通知單.xlsx', buffer: XLSX.write(wb2, { type: 'array', bookType: 'xlsx' }) },
      ],
      SAMPLE_ATHLETES
    );
    expect(parsedDual.entries).toHaveLength(3);
    expect(parsedDual.assemblies).toHaveLength(2);
  });
});

describe('v4.5 raceDayService 離線快取與 SQL RLS 稽核', () => {
  beforeEach(() => {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };
  });

  it('無 Supabase 時透過 localStorage 完整讀寫賽會、計畫與慣用熱身範本', async () => {
    await saveRaceMeet({ id: 'm-1', name: '115全中錦', start_date: '2026-04-18' });
    const meets = await fetchRaceMeets();
    expect(meets).toHaveLength(1);
    expect(meets[0].name).toBe('115全中錦');

    await saveAthleteRacePlan({
      meet_id: 'm-1',
      entry_id: 'e-1',
      athlete_id: 'ath-1',
      custom_race_time: '09:45',
      coach_note: '起跑前多補水',
    });
    const plans = await fetchRacePlans('m-1');
    expect(plans).toHaveLength(1);
    expect(plans[0].id).toBe('m-1::e-1::ath-1');
    expect(plans[0].coach_note).toBe('起跑前多補水');

    saveWarmupTemplate('ath-1', [{ beforeCheckinMin: 35, text: '慢跑 10 分' }]);
    expect(loadWarmupTemplate('ath-1')).toEqual([{ beforeCheckinMin: 35, text: '慢跑 10 分' }]);

    await deleteRaceMeet('m-1');
    expect(await fetchRaceMeets()).toHaveLength(0);
  });

  it('migration_v4_05_race_day.sql 強制 FORCE RLS 並保留 super_admin／can_edit_plans 完整編輯權', () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase/migration_v4_05_race_day.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    expect(sql).toContain('ALTER TABLE public.race_meets FORCE ROW LEVEL SECURITY');
    expect(sql).toContain('ALTER TABLE public.athlete_race_plans FORCE ROW LEVEL SECURITY');
    expect(sql).toContain("is_coach_not_physio() AND staff_has_perm('can_edit_plans')");
    expect(sql).toContain('is_coach_not_physio() AND can_staff_access_athlete(athlete_id)');
    expect(sql).toContain('is_self_athlete(athlete_id)');
  });
});
