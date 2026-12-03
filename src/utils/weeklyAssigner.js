import { makeSessionSlot, makeTrainingBlock, normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';

/**
 * 將指定課表快速指派至週課表的特定星期、訓練時段與區段分類（熱身 / 主課表 / 輔助訓練）
 */
export function assignWorkoutToWeeklyPlan(
  rawPlan,
  {
    dayKey = 'tue',
    periodLabel = '下午',
    category = 'main',
    workoutId,
    readiness = 'normal',
    note = '',
    replaceMainIfEmpty = true,
  }
) {
  const plan = normalizeWeeklyPlan(rawPlan);
  const nextDays = plan.days.map((day) => {
    if (day.dayKey !== dayKey) return day;

    const newBlock = makeTrainingBlock({
      category,
      mode: 'workout',
      workoutId,
      readiness,
      note,
    });

    // 若該日為休息日，自動啟用為 1 練並掛入指定課表
    if (day.sessionCount === 0 || !Array.isArray(day.sessions) || day.sessions.length === 0) {
      const slot = makeSessionSlot(
        {
          periodLabel,
          blocks:
            category === 'main'
              ? [
                  makeTrainingBlock({
                    category: 'warmup',
                    mode: 'custom',
                    customTitle: '慢跑 2000m + 馬克操 + 4×60m 漸速跑',
                    distanceM: 2240,
                    durationMin: 20,
                    intensityType: 'low',
                  }),
                  newBlock,
                  makeTrainingBlock({
                    category: 'cooldown',
                    mode: 'custom',
                    customTitle: '緩和慢跑 1600m + 伸展放鬆',
                    distanceM: 1600,
                    durationMin: 15,
                    intensityType: 'low',
                  }),
                ]
              : [newBlock],
        },
        0,
        1
      );
      return {
        ...day,
        sessionCount: 1,
        restNote: '',
        sessions: [slot],
      };
    }

    // 找到對應時段，找不到則取最後一場訓練
    let targetIdx = day.sessions.findIndex((s) => s.periodLabel === periodLabel);
    if (targetIdx < 0) targetIdx = day.sessions.length - 1;

    const nextSessions = day.sessions.map((slot, idx) => {
      if (idx !== targetIdx) return slot;
      const blocks = Array.isArray(slot.blocks) ? [...slot.blocks] : [];

      if (replaceMainIfEmpty && category === 'main') {
        const emptyMainIdx = blocks.findIndex(
          (b) => b.category === 'main' && b.mode === 'workout' && !b.workoutId
        );
        if (emptyMainIdx >= 0) {
          blocks[emptyMainIdx] = { ...blocks[emptyMainIdx], ...newBlock, id: blocks[emptyMainIdx].id };
          return { ...slot, blocks };
        }
      }

      blocks.push(newBlock);
      return { ...slot, blocks };
    });

    return { ...day, sessions: nextSessions };
  });

  return { ...plan, days: nextDays };
}

/**
 * 取得今日對應的 dayKey ('mon'..'sun')
 */
export function getTodayDayKey(dateObj = new Date()) {
  const keys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return keys[dateObj.getDay()] || 'mon';
}
