/** 預定與實際的對照：回報當下的快照，之後改課表不影響舊紀錄 */
import { toNumberOrNull } from '../../utils/nullableNumber';

// time、coach、pain 不代表體力不足，計算完成率時不採用
export const INCOMPLETE_REASONS = [
  { id: 'tired', label: '太累，跑不動' },
  { id: 'pain', label: '身體不舒服' },
  { id: 'coach', label: '教練調整' },
  { id: 'time', label: '時間不夠' },
];

/** 沒有對應課表時回傳 null；沒填趟數仍保留預期強度，供強度落差使用 */
export function buildSessionResult(plans = [], draft = {}) {
  const plan = plans.length === 1 ? plans[0] : plans.find((p) => p.key === draft.sessionPlanKey);
  if (!plan) return null;
  const completedReps = plan.plannedReps ? toNumberOrNull(draft.completedReps) : null;
  return {
    title: plan.label,
    plannedReps: plan.plannedReps,
    unit: plan.plannedUnit || '趟',
    completedReps,
    expectedRpe: plan.expectedRpe,
    incompleteReason: completedReps !== null && completedReps < plan.plannedReps ? draft.incompleteReason || null : null,
  };
}

/** 完成率 %；沒有資料回傳 null */
export function completionPctOf(result) {
  const planned = toNumberOrNull(result?.plannedReps);
  const done = toNumberOrNull(result?.completedReps);
  return planned > 0 && done !== null ? (done / planned) * 100 : null;
}

/** 要改以前那筆時，把存過的趟數放回表單。課表那天有好幾堂時，用名稱找回是哪一堂 */
export const resultDraft = (result) =>
  toNumberOrNull(result?.completedReps) === null ? {} : { completedReps: Number(result.completedReps), incompleteReason: result.incompleteReason || null, resultTitle: result.title };
