// 回報的資料邏輯（純函式，不碰 React、不碰雲端）。
// 原則：沒有填的欄位就是 null / 空字串，絕不替選手代填任何數字。
import { HOOPER_ITEMS } from '../../engine/loadEngine';
import { calcMooreMaturityOffset } from '../../engine/core/youthSafety';
import { calcDailyPvl, calcSprintExternalLoad } from '../../engine/core/ewmaLoad';
import { PVL_PRESETS } from './checkinConfig';

const HOOPER_KEYS = HOOPER_ITEMS.map((item) => item.key);
const DAY_MS = 86400000;

/** 空白草稿。需要選擇的欄位一律是 null */
export function createDraft({ athlete, today }) {
  return {
    date: today,
    title: '',
    sessionPlanKey: '',
    completedReps: null,
    incompleteReason: null,
    durationMin: '',
    distanceKm: '',
    avgHr: '',
    cr10: null,
    hooper: Object.fromEntries(HOOPER_KEYS.map((key) => [key, null])),
    hasPain: null,
    redflags: {},
    painEntries: [],
    shoeName: '',
    sleepHours: '',
    hrvMs: '',
    rhrBpm: '',
    pvlSets: { low: 0, med: 0, dj: 0, tj: 0 },
    note: undefined, // 想跟教練說的；undefined＝沒動過
    sprintDist: { d60_79: '', d80_89: '', d90_94: '', d95Plus: '' },
  };
}

/** 今天已填練前問卷時，練後回報直接沿用那四題，不再重問；回報其他日期時不沿用 */
export function withPreAnswers(draft, todayCheck) {
  if (todayCheck?.timing !== 'pre' || todayCheck.date !== draft.date) return draft;
  return { ...draft, hooper: Object.fromEntries(HOOPER_KEYS.map((key) => [key, todayCheck[key]])) };
}

/** 練前問卷的必填檢查：四題與疼痛題 */
export function validatePreCheck(draft) {
  const errors = {};
  for (const key of HOOPER_KEYS) {
    if (draft.hooper[key] === null) errors[`hooper.${key}`] = '請選一個數字';
  }
  if (draft.hasPain === null) errors.hasPain = '請回答今天有沒有局部不適';
  return errors;
}

/** 練後的必填檢查。四題只在練前問，這裡沒有也能送出。回傳 { 欄位: 訊息 }；空物件代表可以送出 */
export function validateDraft(draft) {
  const errors = {};
  if (!(Number(draft.durationMin) > 0)) errors.durationMin = '請填實際訓練分鐘數';
  if (draft.cr10 === null) errors.cr10 = '請選今天整堂的疲累程度';
  if (draft.hasPain === null) errors.hasPain = '請回答今天有沒有局部不適';
  if (draft.hasPain === true && !draft.painSaved && draft.painEntries.length === 0) {
    errors.painEntries = '請至少記錄一個痛點，或改選「沒有不適」';
  }
  return errors;
}

/** 四題都填才有總分，否則回傳 null */
export function hooperTotalOf(draft) {
  const values = HOOPER_KEYS.map((key) => draft.hooper[key]);
  if (values.some((v) => v === null)) return null;
  return values.reduce((sum, v) => sum + v, 0);
}

/** sRPE = CR-10 × 分鐘；資料不全時回傳 null，不顯示假數字 */
export function sessionSrpe(draft) {
  if (draft.cr10 === null || !(Number(draft.durationMin) > 0)) return null;
  return Math.round(draft.cr10 * Number(draft.durationMin));
}

/** 鞋款選單：選手自己的鞋 + 公用類別，去除重複 */
export function buildShoeChoices(athlete, shoeOptions = []) {
  const personal = (athlete?.gear || []).map((g) => ({
    id: g.id,
    name: g.name,
    sub: `${g.distanceKm}/${g.maxKm} km`,
  }));
  const names = new Set(personal.map((p) => p.name));
  const shared = shoeOptions
    .filter((name) => !names.has(name))
    .map((name) => ({ id: '', name, sub: '公用類別' }));
  return [...personal, ...shared];
}

/** 專項外部負荷：跳躍 PVL 與短跑距離。沒填的項目為 0，代表沒做 */
export function computeExternalLoad({ athlete, draft }) {
  const maturityEval = calcMooreMaturityOffset({
    ageYears: athlete?.age,
    heightCm: athlete?.heightCm,
    sex: athlete?.sex,
  });
  const pvlItems = PVL_PRESETS.map((p) => ({
    sets: Number(draft.pvlSets[p.id]) || 0,
    contacts: p.defaultContacts,
    weightFactor: p.wf,
  })).filter((item) => item.sets > 0);
  const pvlEval = calcDailyPvl(pvlItems, {
    maturityStage: maturityEval.stage || 'circa',
    capMultiplier: maturityEval.plyoCapMultiplier || 1.0,
  });

  const sd = draft.sprintDist;
  const d95 = Number(sd.d95Plus) || 0;
  const todayTs = new Date(`${draft.date}T12:00:00`).getTime();
  const logs = Array.isArray(athlete?.trainingLog) ? athlete.trainingLog : [];
  const lastHard = logs
    .filter((l) => Number(l.sprintHssd90) > 0 || Number(l.sprintSel) >= 120)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];

  let daysSinceLast95 = 0;
  let maxVSessionsLast48h = d95 > 0 ? 1 : 0;
  if (lastHard?.date) {
    const lastTs = new Date(`${lastHard.date}T12:00:00`).getTime();
    daysSinceLast95 = Math.max(0, Math.round((todayTs - lastTs) / DAY_MS));
    if (daysSinceLast95 <= 2 && d95 > 0) maxVSessionsLast48h += 1;
  }
  const sprintLoadEval = calcSprintExternalLoad({
    d60_79: Number(sd.d60_79) || 0,
    d80_89: Number(sd.d80_89) || 0,
    d90_94: Number(sd.d90_94) || 0,
    d95Plus: d95,
    daysSinceLast95,
    maxVSessionsLast48h,
  });

  return { maturityEval, pvlEval, sprintLoadEval };
}

/** 組成送給 submitAthleteCheckin 的 payload */
export function buildPayload({ draft, groupId, shoeChoices, external }) {
  const noPain = draft.hasPain !== true;
  const shoe = shoeChoices.find((s) => s.name === draft.shoeName);
  const { pvlEval, sprintLoadEval } = external;
  return {
    date: draft.date,
    title: draft.title.trim(),
    distanceKm: Number(draft.distanceKm) || 0,
    durationMin: Number(draft.durationMin) || 0,
    avgHr: Number(draft.avgHr) > 50 ? Number(draft.avgHr) : 0,
    cr10: draft.cr10,
    doms: draft.hooper.doms,
    hooperSleep: draft.hooper.sleep,
    hooperFatigue: draft.hooper.fatigue,
    hooperStress: draft.hooper.stress,
    // 沒有不適時清空紅旗與部位標記，避免昨天的勾選延續到今天
    redflags: noPain ? {} : draft.redflags,
    hasPain: draft.hasPain,
    // 痛點另由 athlete_pain_logs 寫入；這裡不再送部位等級（選手無權寫入 athletes 列）
    plyoPvl: groupId === 'jumps' && pvlEval.dailyPvl > 0 ? pvlEval.dailyPvl : undefined,
    sprintHssd90: groupId === 'sprint' && sprintLoadEval.hssd90 > 0 ? sprintLoadEval.hssd90 : undefined,
    sprintSel: groupId === 'sprint' && sprintLoadEval.sel > 0 ? sprintLoadEval.sel : undefined,
    shoeId: shoe?.id || undefined,
    shoeName: draft.shoeName || undefined,
    hrvMs: Number(draft.hrvMs) > 10 ? Number(draft.hrvMs) : undefined,
    rhrBpm: Number(draft.rhrBpm) > 30 ? Number(draft.rhrBpm) : undefined,
    sleepHours: Number(draft.sleepHours) > 0 ? Number(draft.sleepHours) : undefined,
  };
}
