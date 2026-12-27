// 選手名單的燈號（純函式）。「留意」和首頁「需要留意」用同一個判斷，不另外定一套。
import { isAttentionRow, attentionReason, withPain } from '../../pages/coach/today/rosterModel';
import { buildActiveLeaveByAthlete, evaluateReturnToLoadBuffer } from '../calendar/leaveModel';

export const LIGHTS = {
  stop: { label: '停練', dot: 'lamp lamp-stop', text: 'text-lamp-stop' },
  care: { label: '留意', dot: 'lamp lamp-care', text: 'text-sand' },
  on: { label: '已啟用', dot: 'lamp lamp-on', text: 'text-muted' },
  off: { label: '未啟用', dot: 'lamp lamp-off', text: 'text-muted' },
};
export const LIGHT_ORDER = ['stop', 'care', 'on', 'off'];

const STOP_ACTIONS = new Set(['refer', 'confirm']);

/** 停練 > 留意 > 帳號已啟用 > 還沒啟用。回傳 { light, why }，why 給滑過或朗讀時用 */
export function lightOf(snap, { pain = [], leave = null, returning = null } = {}) {
  const action = snap.phys?.dailyAction;
  if (leave?.isMedical) return { light: 'stop', why: `今天${leave.label}` };
  if (STOP_ACTIONS.has(action?.action) || snap.phys?.readinessEval?.isHardOverride) return { light: 'stop', why: attentionReason(snap, pain) || '暫停跑跳' };
  if (isAttentionRow(snap, pain) || returning) return { light: 'care', why: attentionReason(snap, pain) || returning?.headline || '' };
  return snap.athlete.hasPin ? { light: 'on', why: '帳號已啟用' } : { light: 'off', why: '還沒設 PIN，帳號沒啟用' };
}

export function buildLights(snapshots = [], { painByAthlete = new Map(), leaves = [], today }) {
  const leaveOf = buildActiveLeaveByAthlete(leaves, today);
  return new Map(withPain(snapshots, painByAthlete).map((snap) => {
    const { id } = snap.athlete;
    return [id, lightOf(snap, { pain: painByAthlete.get(id) || [], leave: leaveOf.get(id), returning: evaluateReturnToLoadBuffer(leaves, id, today) })];
  }));
}

export function countLights(lights) {
  const out = { stop: 0, care: 0, on: 0, off: 0 };
  for (const { light } of lights.values()) out[light] += 1;
  return out;
}
