/** 權限不足（403／42501）時，教練和選手看到的提示文字。彙整、超過三項的說法在 cloudWriteMonitor.test.js */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeRedflagSaveFailure } from '../../hooks/useAthleteCheckins';
import { __setCloudConfiguredForTest, reportCloudWriteFailure, setCloudWriteNotifier } from '../cloudWriteMonitor';

// Supabase 在權限不足時回的樣子：HTTP 403，內容是 42501
const DENIED = { code: '42501', message: 'new row violates row-level security policy for table "athletes"', details: null, hint: null };
const tip = (labels) => `${labels}未能寫入雲端（畫面上的變更只存在這台裝置），請確認網路後重新整理檢查`;

let notify;
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  notify = vi.fn();
  setCloudWriteNotifier(notify);
  __setCloudConfiguredForTest(true);
});
afterEach(() => {
  vi.runAllTimers();
  setCloudWriteNotifier(null);
  __setCloudConfiguredForTest(false);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('權限不足的提示', () => {
  it.each([
    ['42501', DENIED],
    ['只有 403', Object.assign(new Error('Forbidden'), { status: 403 })],
    ['沒有內容的錯誤', undefined],
  ])('%s：1.2 秒後跳一則紅色提示，不露出資料庫原文', (_name, err) => {
    expect(reportCloudWriteFailure('選手資料')(err)).toBeNull(); // 回 null，後面的流程照走
    vi.advanceTimersByTime(1199);
    expect(notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(notify.mock.calls).toEqual([[tip('選手資料'), 'error']]);
  });

  it.each(['身體警訊回報', '練前問卷', '想跟教練說的話', '週課表', '還原訓練紀錄'])('「%s」被擋下時會說是哪一項', async (label) => {
    await Promise.reject(DENIED).catch(reportCloudWriteFailure(label));
    vi.advanceTimersByTime(1200);
    expect(notify.mock.calls).toEqual([[tip(label), 'error']]);
  });

  it('跳過一則之後又被擋，會再跳新的一則，不會把上次的項目一起算進來', () => {
    reportCloudWriteFailure('週課表')(DENIED);
    vi.advanceTimersByTime(1200);
    reportCloudWriteFailure('課表')(DENIED);
    vi.advanceTimersByTime(1200);
    expect(notify.mock.calls.map(([msg]) => msg)).toEqual([tip('週課表'), tip('課表')]);
  });

  it('資料表還沒建立、沒接雲端都不提示', () => {
    reportCloudWriteFailure('週課表')({ code: 'PGRST205', message: "Could not find the table 'x' in the schema cache" });
    __setCloudConfiguredForTest(false);
    reportCloudWriteFailure('週課表')(DENIED);
    vi.advanceTimersByTime(5000);
    expect(notify).not.toHaveBeenCalled();
  });

  it('選手當場送出、身體問卷被擋：說明是同意書，警訊越重說得越急', () => {
    const say = (evalResult) => describeRedflagSaveFailure(evalResult, true);
    expect(say({ hasHardOverride: true })).toBe('身體不適回報未能送到雲端（系統顯示尚未完成有效同意書），請立刻當面告訴教練');
    expect(say({ triageLevel: 'yellow' })).toBe('緊繃／不適回報未能送到雲端（系統顯示尚未完成有效同意書），請當面告訴教練或防護員');
    expect(say({ triageLevel: 'green' })).toBe('訓練回報已送出，但今日身體問卷未能送到雲端（系統顯示尚未完成有效同意書），請告訴教練');
  });
});
