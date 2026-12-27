import { useLayoutEffect, useRef } from 'react';
import { listMoves } from './listMoves';

const DURATION = 250; // 毫秒，起始值
const EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';

const shiftOfRow = (row) => {
  const t = getComputedStyle(row).transform;
  return t && t !== 'none' ? new DOMMatrixReadOnly(t).m42 : 0;
};

/**
 * 名單重新排序時，每一列從原本的位置滑到新位置，新出現的列淡入。
 * 用法：清單掛回傳的 ref，每一列掛 data-row={id}。
 * 滑到一半又重排，會從畫面上當下的位置接著走。手機開了「減少動態效果」就不動。
 */
export default function useListMove() {
  const ref = useRef(null);
  const last = useRef(new Map());
  const running = useRef(new Map());

  useLayoutEffect(() => {
    const rows = new Map([...(ref.current?.querySelectorAll('[data-row]') || [])].map((row) => [row.dataset.row, row]));
    const next = new Map([...rows].map(([id, row]) => [id, row.offsetTop]));
    const prev = last.current;
    last.current = next;
    if (!rows.size || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    listMoves(prev, next, (id) => (running.current.has(id) ? shiftOfRow(rows.get(id)) : 0)).forEach(({ id, enter, from }) => {
      const row = rows.get(id);
      if (!row.animate) return;
      running.current.get(id)?.cancel();
      const anim = row.animate(
        // 新的列等別列讓開才出現，字才不會疊在一起
        enter ? [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }] : [{ transform: `translateY(${from}px)` }, { transform: 'none' }],
        { duration: DURATION, easing: EASING }
      );
      running.current.set(id, anim);
      anim.onfinish = () => {
        if (running.current.get(id) === anim) running.current.delete(id);
      };
    });
  });

  return ref;
}
