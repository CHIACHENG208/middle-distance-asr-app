// 痛點紀錄的資料邏輯（純函式）。
// 注意：下面的門檻是「訓練調整提醒」用的經驗值，不是醫療判斷，需由教練與專業人員審核後才能定案。
import { DAILY_ACTIONS } from '../../engine/core/dailyAction';
import { randomUuid } from '../../utils/randomUuid';
import { BONE_CHECK_SITES, MAX_PAIN_ENTRIES, PAIN_SIDES, PAIN_TIMINGS, PAIN_TYPES, findSiteLabel } from './painCatalog';

const SIDE_IDS = PAIN_SIDES.map((s) => s.id);
const TIMING_IDS = PAIN_TIMINGS.map((t) => t.id);
const TYPE_IDS = PAIN_TYPES.map((t) => t.id);
const SHARP_OR_NUMB = ['sharp', 'numb', 'burning'];

/** 建立一筆痛點草稿（尚未送出） */
export function createPainEntry({ siteCode, siteLabel, side = 'unknown', painTypes = [], nrs = null, timing = 'during' }) {
  return {
    uid: `pain-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    id: randomUuid(), // 資料庫也用這個編號，重送同一筆不會變成兩筆
    siteCode,
    // 自訂部位不自動補名稱，空白交給驗證擋下（避免把「沒輸入」悄悄變成「其他」）
    siteLabel: (siteCode === 'custom' ? siteLabel || '' : siteLabel || findSiteLabel(siteCode) || '').trim(),
    side,
    painTypes: [...painTypes],
    nrs,
    timing,
  };
}

/** 單筆驗證，回傳 { 欄位: 訊息 }；空物件代表可以加入 */
export function validatePainEntry(entry) {
  const errors = {};
  if (!entry.siteCode) errors.siteCode = '請選擇痛的部位';
  if (!entry.siteLabel) errors.siteLabel = '請輸入部位名稱';
  if (entry.siteLabel && entry.siteLabel.length > 40) errors.siteLabel = '部位名稱最多 40 字';
  if (!SIDE_IDS.includes(entry.side)) errors.side = '請選左、右或雙側';
  if (!Array.isArray(entry.painTypes) || entry.painTypes.length === 0) {
    errors.painTypes = '請至少選一種痛的感覺';
  } else if (entry.painTypes.some((t) => !TYPE_IDS.includes(t))) {
    errors.painTypes = '痛的感覺選項不正確';
  }
  if (!Number.isInteger(entry.nrs) || entry.nrs < 0 || entry.nrs > 10) errors.nrs = '請選 0 到 10 的程度';
  if (!TIMING_IDS.includes(entry.timing)) errors.timing = '請選出現的時機';
  return errors;
}

/** 加入清單；超過上限或驗證失敗時回傳 error，不修改原清單 */
export function addPainEntry(list, entry) {
  if (list.length >= MAX_PAIN_ENTRIES) {
    return { list, error: `一天最多記錄 ${MAX_PAIN_ENTRIES} 個痛點` };
  }
  const errors = validatePainEntry(entry);
  if (Object.keys(errors).length > 0) {
    return { list, error: Object.values(errors)[0], errors };
  }
  return { list: [...list, entry] };
}

/**
 * 教練需要留意的理由（任一成立即列入「需要留意」）。
 * - 痛感 7 分以上
 * - 中等以上且為刺痛、麻或灼熱
 * - 中等以上且為夜間痛、或隔天早上仍痛（24 小時法則）
 */
export function coachAttentionReasons(entries = []) {
  const reasons = new Set();
  for (const e of entries) {
    if (e.nrs >= 7) reasons.add('痛感 7 分以上');
    if (e.nrs >= 4 && e.painTypes.some((t) => SHARP_OR_NUMB.includes(t))) {
      reasons.add('刺痛或麻感（中等以上）');
    }
    if (e.nrs >= 4 && e.timing === 'night') reasons.add('夜間痛（中等以上）');
    if (e.nrs >= 4 && e.timing === 'morning') reasons.add('隔天早上仍痛（中等以上）');
  }
  return [...reasons];
}

/** 痛在骨骼壓力傷害可能發生的部位（1 分以上就算） */
export function boneCheckEntries(entries = []) {
  return entries.filter((e) => e.nrs >= 1 && BONE_CHECK_SITES.has(e.siteCode));
}

/**
 * 把今天的痛點併進「今日建議」，只會變得更保守，不會放寬。
 * - 骨骼相關部位，任何分數 → 先暫停跑跳，由教練或防護員確認
 * - 其他部位 4 分以上 → 改替代課表
 * - 其他部位 1–3 分 → 照課表，留意狀況
 */
export function applyPainToAction(action, entries = []) {
  const hurting = entries.filter((e) => e.nrs >= 1);
  if (!action || hurting.length === 0) return action;
  const bone = boneCheckEntries(hurting);
  const worst = [...(bone.length ? bone : hurting)].sort((a, b) => b.nrs - a.nrs)[0];
  const key = bone.length ? 'confirm' : worst.nrs >= 4 ? 'modify' : 'watch';
  const reason = `${worst.siteLabel}痛 ${worst.nrs} 分`;
  const next = DAILY_ACTIONS[key];
  if ((DAILY_ACTIONS[action.action]?.rank ?? 0) >= next.rank) {
    return { ...action, reasons: [...new Set([...action.reasons, reason])] };
  }
  return { ...action, action: key, label: next.label, tone: next.tone, reasons: [reason], note: '' };
}

/**
 * 同部位趨勢：最近三天內（含今天）痛感上升 2 分以上。
 * history: [{ date: 'YYYY-MM-DD', siteCode, siteLabel, nrs }]，依任意順序傳入即可。
 */
export function worseningAlerts(history = []) {
  const bySite = new Map();
  for (const h of history) {
    const key = h.siteCode;
    if (!bySite.has(key)) bySite.set(key, []);
    bySite.get(key).push(h);
  }
  const alerts = [];
  for (const [siteCode, rows] of bySite) {
    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const latest = sorted[sorted.length - 1];
    const cutoff = addDays(latest.date, -2);
    const window = sorted.filter((r) => r.date >= cutoff);
    if (window.length < 2) continue;
    const first = window[0].nrs;
    if (latest.nrs - first >= 2) {
      alerts.push({
        siteCode,
        siteLabel: latest.siteLabel,
        reason: `${latest.siteLabel} 三天內痛感由 ${first} 分升到 ${latest.nrs} 分`,
      });
    }
  }
  return alerts;
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 一天的摘要，給列表標題用 */
export function summarizePainDay(entries = []) {
  if (entries.length === 0) return { count: 0, maxNrs: 0, sites: [] };
  return {
    count: entries.length,
    maxNrs: Math.max(...entries.map((e) => e.nrs)),
    sites: [...new Set(entries.map((e) => e.siteLabel))],
  };
}
