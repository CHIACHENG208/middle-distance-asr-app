/** 編輯課表時的自動建議：沒有手動改過的欄位用建議值，改過就以教練為準 */
import { analyzeBlock, analyzeSession, isHardJumpItem } from '../../engine/core/sessionInsight';
import { isSuppOnly } from './moves';

/** restAuto 為 true 的跑步區塊，趟休與組休跟著強度、距離自動更新 */
export function withAutoRest(block, context) {
  if (block?.type !== 'run' || !block.restAuto) return block;
  const insight = analyzeBlock(block, context);
  if (!insight) return block;
  const setRestSec = insight.continuous ? 0 : insight.setRestSec || block.setRestSec;
  if (insight.multi) {
    // 分段課：每段帶入各自的建議休息。stepRests 只含有填距離或時間的分段
    let i = -1;
    const steps = block.steps.map((s) => {
      if (!(Number(s.unit === 'time' ? s.durationSec : s.distanceM) > 0)) return s;
      i += 1;
      return { ...s, restSec: insight.stepRests[i] ?? s.restSec };
    });
    return { ...block, steps, setRestSec };
  }
  return { ...block, repRestSec: insight.restSec, setRestSec };
}

/** 沒有跑步內容時，分類看第一段是什麼，不能落到有氧分類 */
export const SUPPORT_GOAL = { strength: 'strength_power', plyo: 'plyo_ankle', tech: 'jump_tech', circuit: 'circuit_core', supp: 'circuit_core' };

const AUTO_FIELDS = ['goal', 'fatigueRisk', 'expectedRpe', 'nextHardHours'];

/** 既有課表沒有標記哪些是手動填的，分類與負荷等級一律視為教練原本的設定 */
export function initialManual(workout) {
  if (!workout) return {};
  if (workout.manualPlan) return { ...workout.manualPlan };
  return { goal: workout.goal, fatigueRisk: workout.fatigueRisk };
}

export function resolveAutoPlan(blocks, context, manual) {
  const insight = analyzeSession(blocks, context);
  const fallback = {
    goal: (insight && !insight.primary && SUPPORT_GOAL[blocks[0]?.type]) || 'vo2max',
    fatigueRisk: insight && !insight.primary && blocks.some((b) => b.type === 'tech' && (b.items || []).some(isHardJumpItem)) ? 'high_cns' : isSuppOnly(blocks) ? 'low' : 'moderate',
    expectedRpe: null,
    nextHardHours: null,
  };
  const plan = Object.fromEntries(
    AUTO_FIELDS.map((key) => [key, manual[key] ?? insight?.[key] ?? fallback[key]])
  );
  return { insight, plan };
}
