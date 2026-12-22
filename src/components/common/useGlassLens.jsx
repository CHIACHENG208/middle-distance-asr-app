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

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const measure = () => {
      const target = el.querySelectorAll('[data-lens-item]')[activeIndex];
      if (!target) {
        setBox((prev) => (prev === null ? prev : null));
        return;
      }
      const next = {
        x: target.offsetLeft,
        y: target.offsetTop,
        w: target.offsetWidth,
        h: target.offsetHeight,
      };
      setBox((prev) =>
        prev && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h
          ? prev
          : next
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeIndex]);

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
