import { useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import { clearOfflineQueue } from '../utils/offlineQueue';

const IDLE_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'];

/**
 * 登出時完整清除 Supabase JWT Session、localStorage、sessionStorage、離線佇列與瀏覽器 CacheStorage
 */
export async function performSecureClientCleanup() {
  try {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {}); // 登出失敗不影響本機清除，刻意不提示
    }
  } catch {
    // ignore
  }
  try {
    clearOfflineQueue();
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.clear();
      window.localStorage.removeItem('mdjh_coach_auth');
      window.localStorage.removeItem('mdjh_coach_profile');
      window.localStorage.removeItem('mdjh_precutover_token');
      window.localStorage.removeItem('mdjh_athlete_id');
      window.localStorage.removeItem('mdjh_trusted_athlete_pins_v1');
      window.localStorage.removeItem('mdjh_asr_app_state_v1');
      window.localStorage.removeItem('mdjh_competition_results_v1');
      window.localStorage.removeItem('mdjh_trash_bin_v1');
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.startsWith('google-fonts'))
          .map((k) => window.caches.delete(k))
      );
    }
  } catch {
    // ignore
  }
}

/**
 * 教練與防護員閒置 30 分鐘自動登出保護（資通系統防護基準）
 */
export function useIdleLogout({ enabled, timeoutMs = 30 * 60 * 1000, onIdleLogout }) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;

    let timerId = null;
    const resetTimer = () => {
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        onIdleLogout?.();
      }, timeoutMs);
    };

    resetTimer();
    for (const evt of IDLE_EVENTS) {
      window.addEventListener(evt, resetTimer, { passive: true });
    }
    return () => {
      if (timerId) window.clearTimeout(timerId);
      for (const evt of IDLE_EVENTS) {
        window.removeEventListener(evt, resetTimer);
      }
    };
  }, [enabled, timeoutMs, onIdleLogout]);
}
