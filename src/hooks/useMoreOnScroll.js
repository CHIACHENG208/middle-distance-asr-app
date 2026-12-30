import { useCallback, useEffect, useRef, useState } from 'react';

const STEP = 40; // 一次多畫幾列（起始值）

/**
 * 長表格先畫前面幾列，快捲到底時再補。回傳 [要畫幾列, 掛在最後面的 ref]。
 * 瀏覽器不支援偵測時一次全部畫。
 */
export default function useMoreOnScroll(total, step = STEP) {
  const canWatch = typeof IntersectionObserver !== 'undefined';
  const [count, setCount] = useState(canWatch ? step : Infinity);
  const io = useRef(null);
  const endRef = useCallback((node) => {
    io.current?.disconnect();
    io.current = null;
    if (!node || !canWatch) return;
    io.current = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setCount((n) => n + step),
      { rootMargin: '1200px 0px' } // 提早補，捲的時候看不到空白
    );
    io.current.observe(node);
    // count 變了就換一個 ref：補完還在範圍內時，重新觀察才會再補一次
  }, [canWatch, step, count]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => io.current?.disconnect(), []);
  return [Math.min(count, total), endRef];
}
