import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeWeeklyPlan } from '../../data/defaultWeeklyPlan';
import { buildSheetPayloadFromTemplate, generateUuid, getAthleteIdsForSheet } from '../../utils/weeklySheetsEngine';

// 還沒發布的草稿留在這台裝置，換頁、換課表都不會不見。只存選手代號，不存姓名
const KEY = 'mdjh_weekly_drafts_v1';
const MAX_DRAFTS = 12;
const readDrafts = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
const writeDrafts = (drafts) => {
  try {
    const keep = Object.entries(drafts).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_DRAFTS);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch {
    /* 空間不足或無痕模式：草稿只留在畫面上 */
  }
};
const signOf = (sheet) => {
  const text = `${sheet?.title}|${JSON.stringify(sheet?.payload?.days || [])}`;
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
  return h;
};
const keyOf = (weekStart, sheetId) => `${weekStart}|${sheetId || 'new'}`;
export const blankPlan = () => ({ ...buildSheetPayloadFromTemplate('clean_empty'), title: '' });
export const planIsEmpty = (plan) => !(plan?.days || []).some((d) => d.sessions?.length);

/** 目前正在編輯哪一份、內容、選手、復原；未發布的修改自動留存 */
export function usePlanDraft({ weekStart, sheets, assignments }) {
  const weekSheets = useMemo(() => sheets.filter((s) => s.weekStart === weekStart), [sheets, weekStart]);
  const [state, setState] = useState(() => load(weekStart, weekSheets, assignments));
  const past = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const lastPush = useRef(0);

  const open = (next) => {
    past.current = [];
    setCanUndo(false);
    setState(next);
  };

  // 換週次就換到那一週
  const week = useRef(weekStart);
  useEffect(() => {
    if (week.current === weekStart) return;
    week.current = weekStart;
    open(load(weekStart, weekSheets, assignments));
  });

  // 雲端資料晚到或被別人更新：沒有未發布修改時才跟著換
  useEffect(() => {
    setState((cur) => {
      if (cur.dirty || cur.weekStart !== weekStart) return cur;
      if (!cur.sheetId) return weekSheets.length && !cur.started ? load(weekStart, weekSheets, assignments) : cur;
      const sheet = weekSheets.find((s) => s.id === cur.sheetId);
      return sheet ? fromSheet(sheet, assignments) : cur;
    });
  }, [weekSheets, assignments, weekStart]);

  useEffect(() => {
    const drafts = readDrafts();
    const key = keyOf(state.weekStart, state.sheetId);
    if (state.dirty) writeDrafts({ ...drafts, [key]: { plan: state.plan, athleteIds: state.athleteIds, newId: state.newId, sign: state.sign, edited: state.edited, at: Date.now() } });
    else if (drafts[key]) {
      delete drafts[key];
      writeDrafts(drafts);
    }
  }, [state]);

  const setPlan = (plan) => {
    const now = Date.now();
    // 連續打字合併成一步
    if (now - lastPush.current > 600) {
      past.current = [...past.current.slice(-29), state.plan];
      setCanUndo(true);
    }
    lastPush.current = now;
    setState((cur) => ({ ...cur, plan, dirty: true, edited: true, started: true }));
  };
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    setCanUndo(past.current.length > 0);
    lastPush.current = 0;
    setState((cur) => settle({ ...cur, plan: prev, edited: prev !== cur.base?.plan }));
  };

  return {
    ...state, weekSheets, canUndo, undo, setPlan,
    isNew: !state.sheetId,
    setAthleteIds: (athleteIds) => setState((cur) => settle({ ...cur, athleteIds, started: true })),
    openSheet: (sheet) => open(restore(fromSheet(sheet, assignments))),
    /** 勾選的人是給新課表用的：目前這份的名單還原，改過的內容留著 */
    releaseAthletes: () => {
      const drafts = readDrafts();
      const key = keyOf(state.weekStart, state.sheetId);
      if (state.edited && drafts[key]) drafts[key].athleteIds = getAthleteIdsForSheet(assignments, state.sheetId, weekStart);
      else delete drafts[key];
      writeDrafts(drafts);
    },
    /** 回到還沒發布的新課表；沒有的話開一份空的 */
    openNew: (athleteIds = []) => open((({ ...s }) => (athleteIds.length ? { ...s, athleteIds } : s))(restore({ ...emptyState(weekStart), started: true }))),
    resetNew: (athleteIds = []) => open({ ...emptyState(weekStart, athleteIds), started: true }),
    /** 帶著內容開一份新的（只改一個人）；發布前只留在這台裝置，原本那份不動 */
    openCopy: (plan, athleteIds) => open({ ...emptyState(weekStart, athleteIds), plan: normalizeWeeklyPlan(plan), dirty: true, edited: true, started: true }),
    /** 還沒發布的新課表是給誰的；沒有就是 null */
    newDraftIds: () => (state.sheetId ? readDrafts()[keyOf(weekStart, null)]?.athleteIds : state.dirty ? state.athleteIds : null) || null,
    discard: () => {
      const sheet = weekSheets.find((s) => s.id === state.sheetId);
      open(sheet ? fromSheet(sheet, assignments) : { ...emptyState(weekStart, state.athleteIds), started: true });
    },
    markSaved: (sheet, athleteIds) => {
      const drafts = readDrafts();
      delete drafts[keyOf(state.weekStart, state.sheetId)];
      writeDrafts(drafts);
      open(withBase({ ...fromSheet(sheet, []), athleteIds }));
    },
    draftOf: (sheetId) => (sheetId === state.sheetId ? state.dirty : Boolean(readDrafts()[keyOf(weekStart, sheetId)])),
  };
}

const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));
/** 改回原樣就不算有修改 */
const settle = (s) => ({ ...s, dirty: !(s.base && s.plan === s.base.plan && sameIds(s.athleteIds, s.base.athleteIds)) });
const withBase = (s) => ({ ...s, base: { plan: s.plan, athleteIds: s.athleteIds } });
// newId：新課表一開始就定好編號。沒存成功再按一次會寫到同一份，也不會寫到別份
const emptyState = (weekStart, athleteIds = []) => ({ weekStart, sheetId: null, newId: generateUuid(), plan: blankPlan(), athleteIds, dirty: false, started: false, sign: 0, base: null });
const fromSheet = (sheet, assignments) => withBase({
  weekStart: sheet.weekStart, sheetId: sheet.id, plan: normalizeWeeklyPlan({ ...sheet.payload, title: sheet.title || sheet.payload?.title || '' }),
  athleteIds: getAthleteIdsForSheet(assignments, sheet.id, sheet.weekStart), dirty: false, started: true, sign: signOf(sheet),
});
function restore(base) {
  const saved = readDrafts()[keyOf(base.weekStart, base.sheetId)];
  if (!saved?.plan || (base.sheetId && saved.sign !== base.sign)) return base; // 雲端已經改過就不用舊草稿
  return { ...base, base: null, newId: saved.newId || base.newId, plan: normalizeWeeklyPlan(saved.plan), athleteIds: saved.athleteIds || [], edited: Boolean(saved.edited), dirty: true, started: true };
}
/** 進到一週：先回到最近改到一半的那份，沒有就開第一份 */
function load(weekStart, weekSheets, assignments) {
  const drafts = readDrafts();
  const latest = Object.entries(drafts).filter(([k]) => k.startsWith(`${weekStart}|`)).sort((a, b) => b[1].at - a[1].at)[0];
  const id = latest?.[0].split('|')[1];
  if (id === 'new') return restore(emptyState(weekStart));
  const sheet = weekSheets.find((s) => s.id === id) || weekSheets[0];
  return sheet ? restore(fromSheet(sheet, assignments)) : emptyState(weekStart);
}
