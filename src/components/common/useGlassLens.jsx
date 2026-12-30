import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * 液態玻璃的「鏡片」動畫：選中的分頁底下有一顆玻璃鏡片，換分頁時它會滑過去，
 * 滑動途中像水滴一樣先拉長、再回彈（彈簧曲線寫在 styles/glass.css 的 .glass-lens-slider）。
 * 用法：容器掛 containerRef（要 position: relative），每個分頁掛 data-lens-item，
 * 再把回傳的 lens 放進容器裡。
 */
export default function useGlassLens(activeIndex) {
  const containerRef = useRef(null);
  const [box, setBox] = useState(null);
  const [moving, setMoving] = useState(false);
  const mounted = useRef(false);

  const boxRef = useRef(null);
  const watch = useRef({ el: null, target: null, items: [], ro: null });

  // 容器、選中的格子或格子的順序變了才重新量。只看 activeIndex 的話，換到格數不同的頁面、又剛好停在同一格，會留著上一頁的寬度。
  // 用 ResizeObserver 等瀏覽器排好版再量：在這裡直接讀 offsetLeft，會逼瀏覽器先把整頁排版一次，首頁名單長時很慢
  useLayoutEffect(() => {
    const el = containerRef.current;
    const items = el ? [...el.querySelectorAll('[data-lens-item]')] : [];
    const target = items[activeIndex] || null;
    const now = watch.current;
    if (now.el === el && now.target === target && now.items.length === items.length && now.items.every((x, i) => x === items[i])) return;
    now.ro?.disconnect();
    watch.current = { el, target, items, ro: null };
    const measure = () => {
      const next = target ? { x: target.offsetLeft, y: target.offsetTop, w: target.offsetWidth, h: target.offsetHeight } : null;
      const prev = boxRef.current;
      if (prev === next || (prev && next && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h)) return false;
      boxRef.current = next;
      return true;
    };
    if (!el || typeof ResizeObserver === 'undefined') {
      if (measure()) setBox(boxRef.current);
      return;
    }
    // 字型載入、改字級時整條寬度不變、只有格子變寬，所以每一格都要看。flushSync 讓鏡片趕上同一格畫面，不會慢一拍
    const ro = new ResizeObserver(() => {
      if (measure()) flushSync(() => setBox(boxRef.current));
    });
    ro.observe(el);
    items.forEach((item) => ro.observe(item));
    watch.current.ro = ro;
  });

  useEffect(() => () => {
    watch.current.ro?.disconnect();
    watch.current = { el: null, target: null, items: [], ro: null }; // 開發模式會重掛一次，清掉才會重新觀察
  }, []);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return undefined;
    }
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 270);
    return () => clearTimeout(t);
  }, [activeIndex]);

  const lens = box ? (
    <span
      aria-hidden="true"
      className={`glass-lens glass-lens-slider${moving ? ' is-moving' : ''}`}
      style={{ transform: `translate3d(${box.x}px, ${box.y}px, 0)`, width: box.w, height: box.h }}
    />
  ) : null;

  return { containerRef, lens };
}
