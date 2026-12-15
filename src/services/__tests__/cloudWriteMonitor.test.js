import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  __flushCloudWriteFailuresForTest,
  __setCloudConfiguredForTest,
  buildCloudWriteMessage,
  reportCloudWriteFailure,
  setCloudWriteNotifier,
} from '../cloudWriteMonitor';
import { describeRedflagSaveFailure } from '../../hooks/useAthleteCheckins';

describe('F2：雲端寫入失敗要明確提示', () => {
  it('多筆失敗彙整成一則提示', () => {
    __setCloudConfiguredForTest(true);
    const notify = vi.fn();
    setCloudWriteNotifier(notify);
    reportCloudWriteFailure('課表')(new Error('network'));
    reportCloudWriteFailure('課表')(new Error('network'));
    reportCloudWriteFailure('選手資料')(new Error('network'));
    __flushCloudWriteFailuresForTest();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0][0]).toContain('課表、選手資料');
    expect(notify.mock.calls[0][1]).toBe('error');
    setCloudWriteNotifier(null);
    __setCloudConfiguredForTest(false);
  });

  it('超過 3 項時顯示總數', () => {
    expect(buildCloudWriteMessage(['a', 'b', 'c', 'd'])).toContain('等 4 項');
  });

  it('#20：黃旗或同意書被拒也要提示', () => {
    expect(describeRedflagSaveFailure({ triageLevel: 'yellow' }, true)).toMatch(/同意書/);
    expect(describeRedflagSaveFailure({ hasHardOverride: true })).toMatch(/立刻當面告訴教練/);
    expect(describeRedflagSaveFailure({ triageLevel: 'green' })).toMatch(/身體檢核/);
  });
});

// 棘輪測試：不允許新增「沒有註明原因」的靜默吞錯
function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== '__tests__' && name !== 'node_modules') walk(p, acc);
    } else if (/\.(js|jsx)$/.test(name)) acc.push(p);
  }
  return acc;
}

describe('防止新增靜默吞錯', () => {
  it('每個 .catch(() => {}) / .catch(() => null) 都必須在同一行註明刻意不提示的理由', () => {
    const offenders = [];
    for (const file of walk(join(process.cwd(), 'src'))) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/\.catch\(\(\) => (\{\}|null)\)/.test(line) && !line.includes('//') && !line.trim().startsWith('*')) {
            offenders.push(`${file.replace(process.cwd(), '')}:${i + 1}`);
          }
        });
    }
    expect(offenders).toEqual([]);
  });
});
