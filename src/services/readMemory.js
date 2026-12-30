// 剛讀過的雲端資料先留在記憶體，離開再回來時先顯示，同時照樣重讀，讀完換上新的。
// 只給「看」的畫面用。編輯中的資料、要匯出的資料不要用，免得拿舊的去改或印出來。
// 不寫進裝置；登出或換帳號就清空，也不收還在路上的舊回應。
import { supabase } from './supabaseClient';

const KEEP = 20; // 起始值：最多留幾份
const memory = new Map();
const turns = new Map(); // 同一份同時讀兩次時，只留後面那次
let epoch = 0;
let turn = 0;

export function clearReadMemory() {
  epoch += 1;
  memory.clear();
  turns.clear();
}

/** 上次讀到的；沒有就是 undefined */
export const recall = (key) => memory.get(key);

/** 剛改過這份資料：丟掉記住的，還在路上的回應也不收 */
export function forgetRead(key) {
  memory.delete(key);
  turns.delete(key);
}

/** 讀雲端並記住。內容和上次一樣時回傳同一個物件，畫面就不用重算 */
export async function readAndKeep(key, load) {
  const startedIn = epoch;
  turn += 1;
  const mine = turn;
  turns.set(key, mine);
  const fresh = await load();
  if (startedIn !== epoch || turns.get(key) !== mine) return fresh;
  const old = memory.get(key);
  const value = old !== undefined && JSON.stringify(old) === JSON.stringify(fresh) ? old : fresh;
  memory.delete(key);
  memory.set(key, value);
  if (memory.size > KEEP) memory.delete(memory.keys().next().value);
  return value;
}

let userId;
supabase?.auth?.onAuthStateChange?.((event, session) => {
  const next = session?.user?.id || null;
  if (event === 'SIGNED_OUT' || (userId && next !== userId)) clearReadMemory();
  userId = next;
});
