/** 教學要圈的東西在畫面上的哪裡。用 data-guide 找，改版面時要保留 */
import { GAP, fits } from './guideLayout';

const shown = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
export const findGuide = (id) => [...document.querySelectorAll(`[data-guide~="${id}"]`)].find(shown) || null;

/** 這一頁現在停在哪個分頁（頁面自己的分頁，不是裡面小卡片的） */
export const activeTab = () => document.querySelector('[data-guide-tabs] [role="tab"][aria-selected="true"]')?.dataset.tab || '';

function scrollerOf(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}
/** 黏在畫面上的東西（頂欄、浮動按鈕）不用捲就看得到 */
function isPinned(el, scroller) {
  for (let p = el; p && p !== scroller && p !== document.body; p = p.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(p).position)) return true;
  return false;
}

/** 捲動區裡真的看得到的範圍：扣掉黏在上面的頂欄和浮在下面的分頁列 */
function regionOf(el, scroller) {
  const vh = window.innerHeight;
  if (isPinned(el, scroller)) return { top: 0, bottom: vh, pinned: true };
  const r = scroller?.getBoundingClientRect();
  let top = Math.max(0, r?.top ?? 0);
  let bottom = Math.min(vh, r?.bottom ?? vh);
  for (const bar of document.querySelectorAll('[data-guide-bar]')) {
    if (!shown(bar) || bar.contains(el)) continue;
    const b = bar.getBoundingClientRect();
    // 黏在上面的列只擋得到同一個捲動區裡、排在它後面的東西；捲下去之後會停在最上面
    if (bar.dataset.guideBar === 'top') {
      const after = bar.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING;
      if (after && scrollerOf(bar) === scroller) top = Math.max(top, scroller ? r.top + b.height : b.bottom);
    } else if (!scroller || !scroller.closest('[role="dialog"]')) bottom = Math.min(bottom, b.top);
  }
  return { top, bottom, pinned: false };
}

/** 左右滑的列（分頁、表格）裡的目標，先滑到看得見 */
function revealSideways(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (!/(auto|scroll)/.test(getComputedStyle(p).overflowX) || p.scrollWidth <= p.clientWidth + 1) continue;
    const a = p.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (b.width >= a.width) continue;
    if (b.left < a.left) p.scrollLeft -= a.left - b.left + GAP;
    else if (b.right > a.right) p.scrollLeft += b.right - a.right + GAP;
  }
}

export function measure(el, { cardH, scroll = false }) {
  const scroller = scrollerOf(el);
  let region = regionOf(el, scroller);
  let rect = el.getBoundingClientRect();
  if (scroll) {
    revealSideways(el);
    if (!region.pinned && !fits(rect, region, window.innerHeight, cardH)) {
      const by = rect.top - region.top - GAP;
      if (scroller) scroller.scrollTop += by;
      else window.scrollBy(0, by);
      region = regionOf(el, scroller);
    }
    rect = el.getBoundingClientRect();
  }
  return { rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }, region };
}

/** 教學結束後，畫面回到打開前的位置 */
export function rememberScroll() {
  const main = document.querySelector('main');
  const saved = [main?.scrollTop || 0, window.scrollY];
  return () => {
    if (main) main.scrollTop = saved[0];
    window.scrollTo(0, saved[1]);
  };
}
