import { resolvePlanWorkout } from '../../domain/workouts/planBlocks';

const SIDE = new Set(['warmup', 'cooldown']);

/** 一堂課一句話：只寫主要內容，熱身和收操不寫。例：「6×1000m 閾值＋核心 20 分」 */
export function sessionTitle(session, workoutMap) {
  const blocks = session?.blocks || [];
  const main = blocks.filter((b) => !SIDE.has(b.category));
  const names = (main.length ? main : blocks).map((b) => resolvePlanWorkout(b, workoutMap)?.name || b.customTitle || '').map((x) => x.trim()).filter(Boolean);
  return [...new Set(names)].join('＋') || '還沒填內容';
}

/** 一天一句話；一天兩堂時標上時段。沒課回傳空字串 */
export function dayTitle(day, workoutMap) {
  const sessions = day?.sessions || [];
  if (sessions.length < 2) return sessions.length ? sessionTitle(sessions[0], workoutMap) : '';
  return sessions.map((s) => `${s.periodLabel || s.startTime || ''} ${sessionTitle(s, workoutMap)}`.trim()).join('；');
}
