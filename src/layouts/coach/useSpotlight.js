import { useEffect } from 'react';
import { findGuide, measure } from '../../features/guide/guideDom';
import { onArrival } from '../../utils/arrival';

const EVERY_MS = 120;
const GIVE_UP_MS = 8000; // 起始值：等頁面下載和名單讀完
const MARK_MS = 2200; // 起始值：看得到框，又不會一直留著

const FALLBACK_MS = 1500; // 起始值：第一個沒出現（例如首頁關掉那一塊），改找下一個

/** 按鈕已經是打開的就不再按，不然會關掉 */
const isOpen = (el) => ['aria-expanded', 'aria-pressed', 'aria-selected'].some((k) => el.getAttribute(k) === 'true');

function show(el) {
  for (let p = el; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
  measure(el, { cardH: 0, scroll: true });
  if (!el.matches('button, a, input, select, textarea, [tabindex]')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  el.animate?.([{ outline: '3px solid currentColor', outlineOffset: '2px' }, { outline: '3px solid currentColor', outlineOffset: '2px' }], { duration: MARK_MS });
}

/** 搜尋過來時，捲到要找的那一塊並框起來；press 是要先按的按鈕（打開選單或視窗） */
export function useSpotlight() {
  useEffect(() => {
    let timer = 0;
    const stop = onArrival('*', (job) => {
      clearInterval(timer);
      const began = Date.now();
      const spots = String(job.spot || '').split(' ').filter(Boolean);
      let press = job.press;
      timer = setInterval(() => {
        const waited = Date.now() - began;
        if (job.path && window.location.pathname !== job.path) { // 還沒換到那一頁，不要按到現在這頁的
          if (waited > GIVE_UP_MS) clearInterval(timer);
          return;
        }
        const el = press ? findGuide(press) : findGuide(spots[0]) || (waited > FALLBACK_MS && spots.slice(1).map(findGuide).find(Boolean));
        if (!el) {
          if (waited > GIVE_UP_MS || (!press && !spots.length)) clearInterval(timer);
          return;
        }
        if (press) {
          if (!isOpen(el)) el.click();
          press = null;
          if (!spots.length) clearInterval(timer);
          return;
        }
        clearInterval(timer);
        show(el);
        timer = setTimeout(() => measure(el, { cardH: 0, scroll: true }), 600); // 上面的資料晚一點才讀到，會把它往下推
      }, EVERY_MS);
    });
    return () => { stop(); clearInterval(timer); };
  }, []);
}
