import { useSyncExternalStore } from 'react';

// 外觀的 8 項新樣子，每一項都能換回原本的。只記在這台裝置，不動資料庫，也不影響別人。
// 作用方式：<html data-look="nav pattern …"> 列出目前打開的項目，樣式在 src/look.css；
// 圖示要換元件，用 useLookOn('icons')。src/styles/ 是原本的樣子，全部關掉就完全等於原本。
export const LOOKS = [
  { id: 'nav', label: '選單用深色', desc: '側邊欄和最上面那列上滿主色，內容區是淺灰' },
  { id: 'main', label: '主課表用深色', desc: '熱身和緩和是淺底，選中的比賽也是深色' },
  { id: 'pattern', label: '週期和行事曆用圖樣', desc: '空白、斜線、橫線、實心，黑白列印也分得出來' },
  { id: 'link', label: '次要按鈕只留底線', desc: '一塊只有一顆實心按鈕，其他的字加底線' },
  { id: 'tabs', label: '頁面裡的分頁用底線', desc: '玻璃留在最上面和最下面的主要分頁' },
  { id: 'glass', label: '按鈕用液態玻璃', desc: '主要、次要、選一個、刪除各一種樣子。關掉就換回上面兩項的底線' },
  { id: 'icons', label: '田徑圖示', desc: '碼錶、跑道、號碼布、頒獎台' },
  { id: 'num', label: '計分板數字', desc: '日期、秒數、倒數用窄高的數字' },
];
const IDS = LOOKS.map((x) => x.id);
const KEY = 'mingde_look_off'; // 存「換回原本的」是哪幾項，沒存就是全部用新的

export function parseOff(raw) {
  const off = String(raw || '').split(' ');
  return IDS.filter((id) => off.includes(id));
}

function load() {
  try {
    return parseOff(window.localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

/** 按鈕用玻璃時，這兩項（底線按鈕、底線分頁）先讓開；關掉玻璃就照原本選的 */
export const UNDER_GLASS = ['link', 'tabs'];

/** 目前真的套用的項目 */
export function activeLooks(offIds) {
  const glass = !offIds.includes('glass');
  return IDS.filter((id) => !offIds.includes(id) && !(glass && UNDER_GLASS.includes(id)));
}

let off = typeof window === 'undefined' ? [] : load();
const listeners = new Set();

/** 把目前的選擇寫到 <html>。開頁時在 main.jsx 先跑一次，畫面才不會閃一下 */
export function applyLook() {
  document.documentElement.setAttribute('data-look', activeLooks(off).join(' '));
}

export function setLookOff(next) {
  off = parseOff(next.join(' '));
  try {
    if (off.length) window.localStorage.setItem(KEY, off.join(' '));
    else window.localStorage.removeItem(KEY);
  } catch {
    // 無痕模式存不起來，這次還是照常套用
  }
  applyLook();
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const snapshot = () => off;

export function useLookOff() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function useLookOn(id) {
  return !useLookOff().includes(id);
}

/** 切換一項 */
export function toggleLook(id) {
  setLookOff(off.includes(id) ? off.filter((x) => x !== id) : [...off, id]);
}

/** 一次全部換成新的（true）或原本的（false） */
export function setAllLooks(on) {
  setLookOff(on ? [] : IDS);
}
