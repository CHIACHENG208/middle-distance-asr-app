import NumberInput from '../common/NumberInput';
import RunBlockEditor from '../../features/workouts/editors/RunBlockEditor';
import { withAutoRest } from '../../features/workouts/autoPlan';
import { createEmptyBlock } from '../../features/workouts/workoutModel';
import { analyzeSession, schemesOf } from '../../engine/core/sessionInsight';

const FIELD = 'h-10 w-full rounded-xs border border-line bg-surface px-2 font-mono text-ink';

function contextOf(athletes) {
  return { groupIds: [...new Set(athletes.map((a) => a.groupId || 'distance'))], athletes };
}

/** 存下已換算的休息時間與判讀，選手端與分析直接使用 */
export function prepareRun(raw, athletes) {
  const context = contextOf(athletes);
  const run = withAutoRest(raw, context);
  const session = analyzeSession([run], context);
  return {
    ...run,
    insight: session && {
      label: session.label,
      goal: session.goal,
      fatigueRisk: session.fatigueRisk,
      expectedRpe: session.expectedRpe,
      nextHardHours: session.nextHardHours,
    },
  };
}

/** 自訂文字項目：選填的跑步配速設定，用法和課表庫的跑步區塊相同 */
export function CustomRunFields({ blk, athletes = [], onChange }) {
  const context = contextOf(athletes);
  if (!blk.run) {
    const sprint = schemesOf(context.groupIds).join() === 'sprint';
    return (
      <button
        type="button"
        onClick={() => onChange({ run: prepareRun(createEmptyBlock('run', { sprint }), athletes) })}
        className="link-btn min-h-9 rounded-xs border border-track/40 bg-track-tint px-3 text-[0.6875rem] font-bold text-track"
      >
        設定跑步配速（可用 PB 百分比）
      </button>
    );
  }
  return (
    <div className="space-y-2 rounded-xs border border-line bg-surface p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-ink">跑步配速</span>
        <button type="button" onClick={() => onChange({ run: null })} className="link-text min-h-8 px-2 text-[0.6875rem] font-bold text-muted hover:text-track">
          移除配速設定
        </button>
      </div>
      <RunBlockEditor block={blk.run} context={context} onChange={(run) => onChange({ run: prepareRun(run, athletes) })} />
    </div>
  );
}

/** 主課的預定趟數與預期強度：留空就用課表的值 */
export function SessionTargetFields({ blk, base, onChange }) {
  if (!base || (base.plannedReps === null && base.expectedRpe === null)) return null;
  const toValue = (v) => (v === '' ? null : Math.max(0, Number(v)));
  return (
    <div className="space-y-1">
      <div className="grid max-w-sm grid-cols-2 gap-2 text-[0.6875rem] text-muted">
        <label className="space-y-1">
          預定{base.plannedUnit || '趟'}數
          <NumberInput min="1" max="60"
            value={blk.plannedReps ?? ''}
            placeholder={base.plannedReps ? `自動：${base.plannedReps} ${base.plannedUnit || '趟'}` : '連續跑，免填'}
            onChange={(e) => onChange({ plannedReps: toValue(e.target.value) })}
            className={FIELD}
          />
        </label>
        <label className="space-y-1">
          整堂預期強度（0–10）
          <NumberInput min="0" max="10"
            value={blk.expectedRpe ?? ''}
            placeholder={base.expectedRpe !== null ? `自動：${base.expectedRpe}` : '請填 0–10'}
            onChange={(e) => onChange({ expectedRpe: e.target.value === '' ? null : Math.min(10, toValue(e.target.value)) })}
            className={FIELD}
          />
        </label>
      </div>
      {blk.plannedReps > 0 && base.plannedReps > 0 && blk.plannedReps !== base.plannedReps && (
        <p role="status" className="text-xs font-bold text-sand">
          學生看到的課表是 {base.plannedReps} {base.plannedUnit || '趟'}，這裡填 {blk.plannedReps} 只會改回報的數字。要改趟數，請改課表內容。
        </p>
      )}
      {base.typeLabel && (
        <div className="text-[0.6875rem] text-muted">
          判讀：{base.typeLabel}{base.nextHardHours ? `，建議 ${base.nextHardHours} 小時後再排高強度課` : ''}
        </div>
      )}
    </div>
  );
}
