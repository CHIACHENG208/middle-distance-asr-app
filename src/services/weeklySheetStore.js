/**
 * 週課表存雲端的唯一入口：發布、刪除、復原、拆出單獨排都走這裡。
 * 有任何一步沒寫進去就丟出錯誤，由呼叫的人決定畫面怎麼辦（畫面不可以先改）。
 *
 * 一次變更 change = {
 *   save: [{ sheet, athleteIds }],                 名單剛好是這些人；在垃圾桶裡的會一起拿出來
 *   assign: [{ weekStart, sheetId, athleteIds }],  把這些人放到這份，內容和其他人不動
 *   remove: [課表 id],
 * }
 */
import { createWeeklySheet, getAthleteIdsForSheet } from '../utils/weeklySheetsEngine';
import { assignAthletesDb, readSheetSeatsDb, syncSheetAssignmentsDb, upsertWeeklyPlanSheetDb } from './supabaseClient';
import { softDeleteWeeklySheetCloud } from './trashService';

const seat = (athleteId, weekStart, sheetId) => ({ athleteId, weekStart, sheetId, assignedAt: new Date().toISOString() });

/** 把一次變更套到畫面上的資料 */
export function applySheetChange({ sheets, assignments }, { remove = [], save = [], assign = [] }) {
  const gone = new Set(remove);
  let nextSheets = sheets.filter((s) => !gone.has(s.id));
  let nextAssigns = assignments.filter((a) => !gone.has(a.sheetId));
  for (const { sheet, athleteIds } of save) {
    nextSheets = nextSheets.some((s) => s.id === sheet.id)
      ? nextSheets.map((s) => (s.id === sheet.id ? sheet : s))
      : [...nextSheets, sheet];
    nextAssigns = nextAssigns.filter((a) => a.sheetId !== sheet.id);
  }
  const moves = [...save.map(({ sheet, athleteIds }) => ({ weekStart: sheet.weekStart, sheetId: sheet.id, athleteIds })), ...assign];
  for (const { weekStart, sheetId, athleteIds } of moves) {
    const ids = new Set(athleteIds);
    nextAssigns = [
      ...nextAssigns.filter((a) => !(a.weekStart === weekStart && ids.has(a.athleteId))),
      ...[...ids].map((id) => seat(id, weekStart, sheetId)),
    ];
  }
  return { sheets: nextSheets, assignments: nextAssigns };
}

/** 這些人這一週原本在哪幾份（不算 sheetId 這份），拿來放回去 */
export function seatsElsewhere({ sheets, assignments }, weekStart, sheetId, athleteIds) {
  const ids = new Set(athleteIds);
  const bySheet = new Map();
  for (const a of assignments) {
    if (a.weekStart !== weekStart || a.sheetId === sheetId || !ids.has(a.athleteId)) continue;
    if (!sheets.some((s) => s.id === a.sheetId)) continue;
    bySheet.set(a.sheetId, [...(bySheet.get(a.sheetId) || []), a.athleteId]);
  }
  return [...bySheet].map(([id, list]) => ({ weekStart, sheetId: id, athleteIds: list }));
}

const writeSave = async ({ sheet, athleteIds }, onWritten) => {
  // 名單只是讀，和存課表同時送；寫名單一定等課表存好
  const seats = readSheetSeatsDb(sheet.weekStart, sheet.id);
  const row = await upsertWeeklyPlanSheetDb(sheet);
  if (!row) throw new Error('週課表沒有寫進去');
  onWritten?.();
  await syncSheetAssignmentsDb(row.weekStart, row.id, athleteIds, row.id === sheet.id ? seats : null);
  return { sheet: createWeeklySheet(row), athleteIds };
};
const writeAssign = (a) => assignAthletesDb(a.weekStart, a.sheetId, a.athleteIds);

/** 存到一半失敗：盡量改回原本的樣子，免得選手看到教練以為沒存到的內容，或變成沒有課表 */
async function putBack({ save = [], assign = [] }, before) {
  for (const { sheet, athleteIds } of save) {
    const old = before.sheets.find((s) => s.id === sheet.id);
    const oldIds = old ? getAthleteIdsForSheet(before.assignments, old.id, old.weekStart) : [];
    if (old) await writeSave({ sheet: old, athleteIds: oldIds });
    // 先把人放回原本那份，再收掉沒存完的新課表
    for (const a of seatsElsewhere(before, sheet.weekStart, sheet.id, athleteIds)) await writeAssign(a);
    if (!old) {
      await syncSheetAssignmentsDb(sheet.weekStart, sheet.id, []);
      await softDeleteWeeklySheetCloud(sheet.id);
    }
  }
  for (const { weekStart, sheetId, athleteIds } of assign) {
    for (const a of seatsElsewhere(before, weekStart, sheetId, athleteIds)) await writeAssign(a);
  }
}

/** 寫進正本的兩張表，回傳照雲端存好的內容整理過的 change */
export async function writeSheetChange(change, before) {
  const { remove = [], save = [], assign = [] } = change;
  // 只改回真的動過的。第一步就失敗的不碰，免得拿這台的舊內容蓋掉別台剛發布的
  const touched = { save: [], assign: [] };
  let removing = false;
  try {
    const saved = [];
    for (const item of save) saved.push(await writeSave(item, () => touched.save.push(item)));
    for (const a of assign) {
      touched.assign.push(a);
      await writeAssign(a);
    }
    // 刪除放最後：前面失敗時，選手至少還有原本那份
    removing = true;
    for (const id of remove) await softDeleteWeeklySheetCloud(id);
    return { remove, save: saved, assign };
  } catch (err) {
    // 再按一次會寫到同一份，最後的結果還是對的
    // 刪除那步沒收到回應時，那份可能已經刪掉了：人留在剛放回的課表，不要再放進去
    if (!removing) await putBack(touched, before).catch(() => {}); // 改不回去也刻意不另外提示，下面照樣丟出原本的錯誤
    throw err;
  }
}

/** 還沒讀到雲端的課表就不能存，不然會拿這台的舊內容蓋掉別台剛發布的 */
export const NOT_LOADED = 'WEEKLY_NOT_LOADED';

/** 沒存成功時給教練看的話 */
export function saveFailedText(err) {
  if (err?.code === '42501') return '沒有存到：這個帳號不能改週課表';
  if (err?.code === NOT_LOADED) return '沒有存到：還沒讀到雲端的課表，正在重新讀取，等一下再試一次';
  return '沒有存到，請再試一次';
}
