import { useEffect, useState } from 'react';
import { fetchRaceMeets } from '../../services/raceDayService';

/** 比賽名單，給排課算比賽抵多少量。讀不到就當作沒有，排課照常 */
export default function useRaceMeets() {
  const [meets, setMeets] = useState([]);
  useEffect(() => {
    let alive = true;
    fetchRaceMeets()
      .then((rows) => alive && setMeets(Array.isArray(rows) ? rows : []))
      .catch(() => null); // 只影響要不要抵掉比賽量，排課照舊，刻意不提示
    return () => {
      alive = false;
    };
  }, []);
  return meets;
}
