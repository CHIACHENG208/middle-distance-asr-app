/**
 * 週課表存雲端的唯一入口：發布、刪除、復原、拆出單獨排都走這裡。
 * 有任何一步沒寫進去就丟出錯誤，由呼叫的人決定畫面怎麼辦（畫面不可以先改）。
 *
 * 一次變更 change = {
 *   remove: [課表 id],
 *   save: [{ sheet, athleteIds, restore }],   restore 代表這份可能在垃圾桶裡，要先拿出來
 *   assign: [{ weekStart, sheetId, athleteIds }],  內容不動，只改誰用這份
 * }
 */
import { applySheetAssignments, createWeeklySheet, getAthleteIdsForSheet } from '../utils/weeklySheetsEngine';
import { syncSheetAssignmentsDb, upsertWeeklyPlanSheetDb } from './supabaseClient';
import { restoreWeeklySheetCloud, softDeleteWeeklySheetCloud } from './trashService';

/** 把一次變更套到畫面上的資料 */
export function applySheetChange({ sheets, assignments }, { remove = [], save = [], assign = [] }) {
  const gone = new Set(remove);
  let nextSheets = sheets.filter((s) => !gone.has(s.id));
  let nextAssigns = assignments.filter((a) => !gone.has(a.sheetId));
  for (const { sheet, athleteIds } of save) {
    nextSheets = nextSheets.some((s) => s.id === sheet.id)
      ? nextSheets.map((s) => (s.id === sheet.id ? sheet : s))
      : [...nextSheets, sheet];
    nextAssigns = applySheetAssignments(nextAssigns, sheet.weekStart, sheet.id, athleteIds);
  }
  for (const { weekStart, sheetId, athleteIds } of assign) {
    nextAssigns = applySheetAssignments(nextAssigns, weekStart, sheetId, athleteIds);
  }
  return { sheets: nextSheets, assignments: nextAssigns };
}

async function writeOne({ sheet, athleteIds, restore }, before) {
  if (restore) await restoreWeeklySheetCloud(sheet);
  const row = await upsertWeeklyPlanSheetDb(sheet);
  if (!row) throw new Error('週課表的資料表讀不到');
  const saved = createWeeklySheet(row);
  try {
    await syncSheetAssignmentsDb(saved.weekStart, saved.id, athleteIds);
  } catch (err) {
    // 內容進去了、名單沒進去：盡量改回原本的樣子，免得選手看到教練以為沒存到的內容。改不回去也照樣回報沒存到
    const old = before.sheets.find((s) => s.id === sheet.id);
    try {
      if (old) {
        await upsertWeeklyPlanSheetDb(old);
        await syncSheetAssignmentsDb(old.weekStart, old.id, getAthleteIdsForSheet(before.assignments, old.id, old.weekStart));
      } else await softDeleteWeeklySheetCloud(sheet.id);
    } catch {
      // 上面已經說明：原本的錯誤才是要給教練看的
    }
    throw err;
  }
  return { sheet: saved, athleteIds };
}

/** 寫進正本的兩張表，回傳照雲端存好的內容整理過的 change */
export async function writeSheetChange(change, before) {
  const { remove = [], save = [], assign = [] } = change;
  const saved = [];
  for (const item of save) saved.push(await writeOne(item, before));
  for (const a of assign) await syncSheetAssignmentsDb(a.weekStart, a.sheetId, a.athleteIds);
  // 刪除放最後：前面失敗時，選手至少還有原本那份
  for (const id of remove) await softDeleteWeeklySheetCloud(id);
  return { remove, save: saved, assign };
}

/** 沒存成功時給教練看的話 */
export function saveFailedText(err) {
  return err?.code === '42501' ? '沒有存到：這個帳號不能改週課表' : '沒有存到，請再試一次';
}
