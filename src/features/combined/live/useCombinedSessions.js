import { useEffect, useSyncExternalStore } from 'react';
import { combinedStore } from '../../../services/combinedSessionService';

/** 全能逐項成績。打開這頁就開始同步，離開後還沒傳的也會繼續傳 */
export function useCombinedSessions() {
  const state = useSyncExternalStore(combinedStore.subscribe, combinedStore.getState, combinedStore.getState);
  useEffect(() => combinedStore.start(), []);
  const sessions = Object.values(state.rows).filter((s) => !s.deleted_at);
  return { ...state, sessions, store: combinedStore };
}

const clock = (iso) => new Date(iso).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Taipei' });

/** 存到哪裡了，直接寫給教練看 */
export function syncText({ sync, dirty, syncedAt }) {
  const waiting = Object.keys(dirty).length;
  if (sync === 'local') return '存在這台裝置';
  if (sync === 'missing') return '先存在這台裝置，雲端還沒開通';
  if (sync === 'denied') return '你的帳號不能改這位選手，只存在這台裝置';
  if (sync === 'offline') return waiting ? `沒有網路，${waiting} 場先存在這台裝置，連上會自動傳` : '沒有網路，看到的是上次的資料';
  if (sync === 'saving' || waiting) return '儲存中…';
  return syncedAt ? `已存到雲端 ${clock(syncedAt)}` : '讀取中…';
}
