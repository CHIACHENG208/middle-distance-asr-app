import { useCallback, useEffect, useState } from 'react';
import { fetchRaceMeets, fetchRacePlans, saveAthleteRacePlan } from '../../../services/raceDayService';
import { todayTaipei } from '../../../utils/taipeiDate';
import { pickMyMeet } from './raceTodayModel';

/** 我的比賽和個人熱身安排。沒網路時用上次讀到的 */
export default function useMyMeet(athleteId) {
  const [meet, setMeet] = useState(null);
  const [plans, setPlans] = useState([]);
  useEffect(() => {
    if (!athleteId) return undefined;
    let alive = true;
    const load = async () => {
      try {
        const mine = pickMyMeet(await fetchRaceMeets(), athleteId, todayTaipei());
        if (!alive) return;
        setMeet(mine);
        const list = mine ? await fetchRacePlans(mine.id) : [];
        if (alive) setPlans((list || []).filter((p) => p.athlete_id === athleteId));
      } catch {
        /* 沒網路：畫面留著原本的內容 */
      }
    };
    load();
    // 比賽當天教練會改時間：切回這一頁就重讀
    const onShow = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [athleteId]);
  const savePlan = useCallback(async (payload) => {
    const saved = await saveAthleteRacePlan(payload);
    setPlans((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
    return saved;
  }, []);
  return { meet, plans, savePlan };
}
