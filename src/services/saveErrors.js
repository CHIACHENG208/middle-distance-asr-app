import { isSchemaMissingError, isSupabaseConfigured } from './supabaseClient';

/** 重送也不會成功的錯誤：沒有有效同意書、內容不合規定、資料表還沒建好。其他都當成網路問題，可以晚點再送 */
export const isFinalSaveError = (err) => err?.code === 'PAIN_TABLE_MISSING' || /^(22|23|42)/.test(String(err?.code || '')) || isSchemaMissingError(err);

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** 現在存不到雲端（有接雲端，但沒網路或還沒連上）。沒接雲端的示範模式不算 */
export const cannotUpload = (cloudStatus) => Boolean(isSupabaseConfigured) && (cloudStatus !== 'connected' || isOffline());

/** 沒有存的時候說的話：畫面留著原本填的，讓人再按一次 */
export const NOT_UPLOADED = '還沒上傳。現在連不上雲端，這次沒有存，連上網路再按一次';
