import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fitMenu } from '../useMenuFit';

describe('選單留在手機畫面裡', () => {
  it('左邊跑出去就往右移，右邊跑出去就往左移', () => {
    expect(fitMenu({ left: -58, right: 182, top: 300, bottom: 560 }, { width: 390, floor: 760 }).dx).toBe(66);
    expect(fitMenu({ left: 200, right: 440, top: 300, bottom: 560 }, { width: 390, floor: 760 }).dx).toBe(-58);
    expect(fitMenu({ left: 100, right: 340, top: 300, bottom: 560 }, { width: 390, floor: 760 }).dx).toBe(0);
  });
  it('高度停在底下按鈕列上面，太擠時至少留 160', () => {
    expect(fitMenu({ left: 100, right: 340, top: 460, bottom: 960 }, { width: 390, floor: 720 }).maxHeight).toBe(252);
    expect(fitMenu({ left: 100, right: 340, top: 700, bottom: 960 }, { width: 390, floor: 720 }).maxHeight).toBe(160);
  });
});

describe('字級跟著手機寬度', () => {
  it('四種大小都乘上螢幕寬度係數，不再寫死百分比', () => {
    const css = readFileSync(new URL('../../../index.css', import.meta.url), 'utf8');
    expect(css).toContain('font-size: calc(var(--fit) * var(--fs))');
    expect(css).toMatch(/--fit: clamp\([^)]*vw/);
    ['sm', 'lg', 'xl'].forEach((id) => expect(css).toContain(`html[data-font-scale='${id}'] { --fs:`));
  });
});
