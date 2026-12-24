import { useLayoutEffect, useRef, useState } from 'react';

const GAP = 8;

/** 選單該往左右移多少、最高多高，才會整個留在畫面裡（純函式） */
export function fitMenu({ left, right, top, bottom }, { width, floor, up = false }) {
  let dx = 0;
  if (right > width - GAP) dx = width - GAP - right;
  if (left + dx < GAP) dx = GAP - left;
  const room = up ? bottom - GAP : floor - GAP - top;
  return { dx: Math.round(dx), maxHeight: Math.max(160, Math.round(room)) };
}

/** 展開的選單不超出螢幕，也不被底下浮著的按鈕列蓋住。把 ref 和 style 掛在選單上 */
export default function useMenuFit(open, { up = false } = {}) {
  const ref = useRef(null);
  const [style, setStyle] = useState(undefined);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) {
      setStyle(undefined);
      return;
    }
    const bars = [...document.querySelectorAll('.liquid-glass.fixed')]
      .map((b) => b.getBoundingClientRect())
      .filter((b) => b.height > 0 && b.top > window.innerHeight / 2)
      .map((b) => b.top);
    const floor = Math.min(window.innerHeight, ...bars);
    const { dx, maxHeight } = fitMenu(el.getBoundingClientRect(), { width: document.documentElement.clientWidth, floor, up });
    setStyle({ transform: dx ? `translateX(${dx}px)` : undefined, maxHeight, overflowY: 'auto' });
  }, [open, up]);
  return { ref, style };
}
