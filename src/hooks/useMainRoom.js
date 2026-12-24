import { useEffect, useState } from 'react';

/** 教練端主畫面看得到的高度（扣掉頂欄、倒數、分頁列）。黏在旁邊的面板用這個高度，最下面的按鈕才不會掉到畫面外 */
export default function useMainRoom() {
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main || typeof ResizeObserver === 'undefined') return undefined;
    const read = () => setRoom(Math.max(360, main.clientHeight - parseFloat(getComputedStyle(main).paddingTop || 0) - 12));
    read();
    const seen = new ResizeObserver(read);
    seen.observe(main);
    return () => seen.disconnect();
  }, []);
  return room;
}
