import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * 液態玻璃的「鏡片」動畫：選中的分頁底下有一顆玻璃鏡片，換分頁時它會滑過去，
 * 滑動途中像水滴一樣先拉長、再回彈（彈簧曲線寫在 index.css 的 .glass-lens-slider）。
 * 用法：容器掛 containerRef（要 position: relative），每個分頁掛 data-lens-item，
 * 再把回傳的 lens 放進容器裡。
 */
export default function useGlassLens(activeIndex) {
  const containerRef = useRef(null);
  const [box, setBox] = useState(null);
  const [moving, setMoving] = useState(false);
  const mounted = useRef(false);

  // 每次畫面更新都重新量。只在換格時量的話，換到格數不同的頁面、又剛好停在同一格，會留著上一頁的寬度
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const target = el.querySelectorAll('[data-lens-item]')[activeIndex];
    const measure = () => {
      const next = target
        ? { x: target.offsetLeft, y: target.offsetTop, w: target.offsetWidth, h: target.offsetHeight }
        : null;
      setBox((prev) =>
        prev === next || (prev && next && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h)
          ? prev
          : next
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // 字型載入、改字級時整條寬度不變、只有格子變寬，所以每一格都要看
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll('[data-lens-item]').forEach((item) => ro.observe(item));
    return () => ro.disconnect();
  });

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
