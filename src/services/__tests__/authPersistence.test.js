import { describe, expect, it } from 'vitest';
import {
  FOURTEEN_DAYS_MS,
  clearDeviceSession,
  loadDeviceSession,
  saveDeviceSession,
  shouldKeepOfflineSession,
  touchDeviceSession,
} from '../sessionPersistence';

function makeStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('v6.0 14 天記憶裝置與離線工作階段保護', () => {
  it('勾選記憶裝置時寫入 localStorage，關閉分頁（sessionStorage 清空）後仍可還原教練與選手登入狀態', () => {
    const local = makeStore();
    const session = makeStore();
    const t0 = 1_700_000_000_000;

    saveDeviceSession(
      {
        role: 'coach',
        name: '明德總管',
        coachProfile: { display_name: '明德總管', role: 'super_admin' },
        rememberDevice: true,
      },
      { now: t0, local, session }
    );

    // 模擬關閉瀏覽器分頁或重開手機 PWA（sessionStorage 歸零）
    session.clear();

    const loaded = loadDeviceSession({ now: t0 + 5 * 86400000, local, session });
    expect(loaded.session?.role).toBe('coach');
    expect(loaded.session?.name).toBe('明德總管');
    expect(loaded.rememberDevice).toBe(true);
    expect(loaded.expired).toBe(false);
  });

  it('超過 14 天未開啟自動判定到期並清除；14 天內開啟可滑動續期', () => {
    const local = makeStore();
    const session = makeStore();
    const t0 = 1_700_000_000_000;

    saveDeviceSession(
      { role: 'athlete', athleteId: 'ath-01', name: '王同學', rememberDevice: true },
      { now: t0, local, session }
    );

    // 第 10 天開啟 -> 滑動續期再延 14 天
    const t10 = t0 + 10 * 86400000;
    touchDeviceSession({ now: t10, local, session });

    // 原本第 15 天不會過期（因為第 10 天續期過）
    const atDay15 = loadDeviceSession({ now: t0 + 15 * 86400000, local, session });
    expect(atDay15.session?.athleteId).toBe('ath-01');

    // 距離最後續期超過 14 天 -> 自動到期清除
    const atDay25 = loadDeviceSession({ now: t10 + FOURTEEN_DAYS_MS + 1000, local, session });
    expect(atDay25.session).toBeNull();
    expect(atDay25.expired).toBe(true);
  });

  it('未勾選記憶裝置（公用電腦）時僅存於 sessionStorage，關閉視窗即失效', () => {
    const local = makeStore();
    const session = makeStore();
    saveDeviceSession(
      { role: 'coach', name: '教練', rememberDevice: false },
      { now: 1000, local, session }
    );
    expect(loadDeviceSession({ now: 2000, local, session }).rememberDevice).toBe(false);
    session.clear();
    expect(loadDeviceSession({ now: 2000, local, session }).session).toBeNull();
  });

  it('操場離線狀態下保留未過期工作階段，手動登出則徹底清空', () => {
    const local = makeStore();
    const session = makeStore();
    saveDeviceSession({ role: 'athlete', athleteId: 'ath-02', rememberDevice: true }, { now: 1000, local, session });
    const cached = loadDeviceSession({ now: 2000, local, session });
    expect(shouldKeepOfflineSession({ isOnline: false, cached })).toBe(true);
    expect(shouldKeepOfflineSession({ isOnline: true, cached })).toBe(false);

    clearDeviceSession({ local, session });
    expect(loadDeviceSession({ now: 2000, local, session }).session).toBeNull();
  });
});
