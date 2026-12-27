import { useEffect, useState } from 'react';

/**
 * 往下捲超過一段距離就縮小，往上捲就展開（iOS 26 分頁列的行為）。
 * 教練端捲的是 <main>，選手端捲的是整個視窗。
 */
export default function useMinimizeOnScroll(scroller = 'main') {
  const [minimized, setMinimized] = useState(false);
  useEffect(() => {
    const target = scroller === 'window' ? window : document.querySelector(scroller);
    if (!target) return undefined;
    const read = () => (target === window ? window.scrollY : target.scrollTop);
    let last = read();
    const onScroll = () => {
      const now = read();
      const delta = now - last;
      if (Math.abs(delta) < 8) return;
      setMinimized(delta > 0 && now > 80);
      last = now;
    };
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => target.removeEventListener('scroll', onScroll);
  }, [scroller]);
  return minimized;
}
