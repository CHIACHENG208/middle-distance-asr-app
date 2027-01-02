import { useEffect, useRef } from 'react';
import { onArrival } from '../utils/arrival';

/** 從搜尋過來時要打開什麼。已經在這一頁也收得到 */
export function useArrival(page, fn) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => onArrival(page, (job) => latest.current(job)), [page]);
}
