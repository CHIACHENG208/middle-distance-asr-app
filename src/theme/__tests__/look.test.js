import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readStyles, styleFiles } from '../../__tests__/readStyles';
import { LOOKS, applyLook, parseOff, setAllLooks, setLookOff, toggleLook } from '../look';
import { phasePattern } from '../patterns';
import { NAV_LOOK, THEME_PALETTES, contrastRatio, hexToRgbTuple } from '../themePalettes';

const read = (f) => fs.readFileSync(path.join(process.cwd(), f), 'utf-8');
const css = read('src/look.css');
const IDS = LOOKS.map((x) => x.id);

describe('外觀選項：7 項新樣子，每一項都能換回原本的', () => {
  let attrs;
  let store;
  const looks = () => attrs['data-look'];
  beforeEach(() => {
    attrs = {};
    store = {};
    vi.stubGlobal('document', { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } });
    vi.stubGlobal('window', { localStorage: { setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } } });
    setLookOff([]);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('沒選過就全部用新的，選過的記在這台裝置', () => {
    applyLook();
    expect(looks()).toBe(IDS.join(' '));
    setLookOff(['icons', 'nav']);
    expect(looks()).toBe('main pattern link tabs num');
    expect(store.mingde_look_off).toBe('nav icons');
  });

  it('一次全部換回原本，再一次全部換成新的', () => {
    setAllLooks(false);
    expect(looks()).toBe('');
    expect(store.mingde_look_off).toBe(IDS.join(' '));
    setAllLooks(true);
    expect(looks()).toBe(IDS.join(' '));
    expect(store).toEqual({});
  });

  it('一項一項切換', () => {
    toggleLook('icons');
    expect(looks()).toBe('nav main pattern link tabs num');
    toggleLook('icons');
    expect(looks()).toBe(IDS.join(' '));
  });

  it('無痕模式存不起來，畫面還是會換', () => {
    window.localStorage.setItem = () => { throw new Error('QuotaExceeded'); };
    setAllLooks(false);
    expect(looks()).toBe('');
  });

  it('存的字壞掉或有以後拿掉的項目，不會壞', () => {
    expect(parseOff(null)).toEqual([]);
    expect(parseOff('壞掉 nav  沒有這項')).toEqual(['nav']);
  });

  it('look.css 每一條都有開關，全部關掉就等於原本', () => {
    const body = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*{[^}]*}/g, '');
    const selectors = [...body.matchAll(/([^{}]+){[^{}]*}/g)].flatMap((m) => m[1].split(/,\s*\n/)).map((s) => s.trim());
    expect(selectors.length).toBeGreaterThan(60);
    for (const s of selectors) {
      const id = s.match(/^html(?:\.dark)?\[data-look~='(\w+)'\]/)?.[1];
      expect(IDS, s).toContain(id);
    }
    for (const id of IDS.filter((x) => x !== 'icons')) expect(css, id).toContain(`[data-look~='${id}']`);
  });

  it('原本的樣式只有深色底的色票那一塊提到開關', () => {
    const lines = readStyles().split('\n').filter((l) => l.includes('data-look'));
    expect(lines).toHaveLength(2);
  });

  it('index.css 只排順序；src/styles/ 每個檔剛好引用一次', () => {
    const rest = read('src/index.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import '\.\/styles\/[\w-]+\.css';/g, '');
    expect(rest.trim()).toBe('');
    expect(styleFiles()[0]).toBe('base.css');
    expect([...styleFiles()].sort()).toEqual(fs.readdirSync(path.join(process.cwd(), 'src/styles')).sort());
  });
});

describe('外觀選項的顏色：18 套配色都讀得清楚', () => {
  it('NAV_LOOK 的色碼和 look.css 一樣', () => {
    expect(Object.keys(NAV_LOOK).sort()).toEqual(Object.keys(THEME_PALETTES).sort());
    for (const [id, { paper, cell }] of Object.entries(NAV_LOOK)) {
      const rule = `[data-theme='${id}'] { --bg-paper: ${hexToRgbTuple(paper).join(' ')}; --bg-cell: ${hexToRgbTuple(cell).join(' ')}; }`;
      expect(css, id).toContain(rule);
    }
  });

  it('內容區和課表格子上的字都到 4.5:1（WCAG 1.4.3）', () => {
    for (const [id, look] of Object.entries(NAV_LOOK)) {
      const { fg } = THEME_PALETTES[id];
      for (const on of ['paper', 'cell']) {
        expect(contrastRatio(fg.ink, look[on]), `${id}: ink on ${on}`).toBeGreaterThanOrEqual(7);
        for (const key of ['muted', 'track', 'turf', 'sand']) expect(contrastRatio(fg[key], look[on]), `${id}: ${key} on ${on}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('週期圖樣', () => {
  it('打基礎空白、練專項斜線、減量橫線、比賽期實心，有比賽的那週用比賽的', () => {
    expect(['GPP', 'SPP', 'TAPER', 'COMP'].map((c) => phasePattern(c))).toEqual(['pt-blank', 'pt-slash', 'pt-line', 'pt-solid']);
    expect(phasePattern('SPP', true)).toBe('pt-race');
    expect(phasePattern('沒看過的')).toBe('pt-blank');
  });
});
