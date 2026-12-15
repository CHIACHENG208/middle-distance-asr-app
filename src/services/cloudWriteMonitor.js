/**
 * 雲端寫入失敗回報（v4.2 試驗版，審查 F2 / #20）
 *
 * 原本約 50 處寫入使用 `.catch(() => {})` 靜默吞錯，使用者不知道資料沒有存到雲端。
 * 改為 `.catch(reportCloudWriteFailure('課表'))`：
 * - 失敗會在 1.2 秒內彙整成一則提示（避免一次跳出十幾則）。
 * - 純本機模式、或「尚未執行 SQL 遷移」造成的錯誤不提示（屬部署狀態，不是使用者能處理的事）。
 * - 回傳 null，讓呼叫端流程照常往下走（本機畫面已更新）。
 */
import { isSchemaMissingError, isSupabaseConfigured } from './supabaseClient';

const FLUSH_MS = 1200;
let notifier = null;
let timer = null;
const pending = new Map();
let cloudConfigured = isSupabaseConfigured;

export function setCloudWriteNotifier(fn) {
  notifier = typeof fn === 'function' ? fn : null;
}

export function buildCloudWriteMessage(labels) {
  const list = [...labels];
  const shown = list.slice(0, 3).join('、');
  const more = list.length > 3 ? ` 等 ${list.length} 項` : '';
  return `${shown}${more}未能寫入雲端（畫面上的變更只存在這台裝置），請確認網路後重新整理檢查`;
}

function flush() {
  timer = null;
  if (!pending.size) return;
  const labels = [...pending.keys()];
  pending.clear();
  if (notifier) notifier(buildCloudWriteMessage(labels), 'error');
}

export function reportCloudWriteFailure(label = '雲端資料') {
  return (err) => {
    // 純本機模式（未設定雲端）或尚未執行 SQL 遷移，不算使用者需要處理的失敗
    if (!cloudConfigured || isSchemaMissingError(err)) return null;
    if (typeof console !== 'undefined') console.warn(`[cloud-write] ${label} 寫入失敗`, err?.message || err);
    pending.set(label, (pending.get(label) || 0) + 1);
    if (!timer) timer = setTimeout(flush, FLUSH_MS);
    return null;
  };
}

/** 測試用：模擬已設定雲端 */
export function __setCloudConfiguredForTest(v) {
  cloudConfigured = Boolean(v);
}

/** 測試用：立即送出並清空 */
export function __flushCloudWriteFailuresForTest() {
  if (timer) clearTimeout(timer);
  flush();
}
