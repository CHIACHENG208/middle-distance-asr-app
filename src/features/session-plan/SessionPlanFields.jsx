import NumberInput from '../../components/common/NumberInput';
import { eventFitOf } from '../../engine/core/eventIndicators';
import { GOAL_OPTIONS } from '../../data/defaultWorkouts';

const FIELD = 'h-10 w-full rounded-xs border border-line bg-surface px-2 font-mono font-bold text-ink';

const FIT_TEXT = { core: '這些項目的重點課', support: '這些項目的輔助課', other: '這些項目用得較少' };

function AutoTag({ manual, onReset }) {
  return manual ? (
    <button type="button" onClick={onReset} className="font-bold text-sand underline underline-offset-2">
      已手動，改回自動
    </button>
  ) : (
    <span className="font-bold text-turf">自動</span>
  );
}

/** 整堂課的預定趟數、預期強度與恢復時數；自動算好，教練可以改 */
export default function SessionPlanFields({ insight, plan, manual, onChange, athletes = [] }) {
  const fits = insight ? eventFitOf(insight.types, athletes) : [];
  const isManual = (key) => manual[key] !== undefined;
  const autoGoal = GOAL_OPTIONS.find((g) => g.id === insight?.goal);
  const mainManual = isManual('goal') || isManual('fatigueRisk');
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-ink">
          整堂判讀：{insight?.label || '尚無法判讀'}
          {insight?.plannedReps ? `，預定 ${insight.plannedReps} ${insight.plannedUnit}` : ''}
        </span>
        {mainManual && autoGoal && (
          <button
            type="button"
            onClick={() => {
              onChange('goal', null);
              onChange('fatigueRisk', null);
            }}
            className="text-[0.6875rem] font-bold text-sand underline underline-offset-2"
          >
            分類與負荷等級已手動，改用判讀（{autoGoal.short}）
          </button>
        )}
      </div>
      {insight?.notes?.map((note) => <p key={note} className="text-[0.6875rem] font-bold text-sand">{note}</p>)}
      {fits.length > 0 && (
        <div className="space-y-0.5 text-[0.6875rem] text-ink">
          {Object.entries(FIT_TEXT).map(([fit, text]) => {
            const rows = fits.filter((f) => f.fit === fit);
            return rows.length > 0 && <div key={fit}><strong>{text}</strong>：{rows.map((r) => `${r.label}（${r.count} 人）`).join('、')}</div>;
          })}
        </div>
      )}
      <div className="grid grid-cols-2 items-end gap-2.5">
        <label className="space-y-1">
          <span className="flex flex-wrap justify-between gap-1 text-[0.6875rem] text-muted">
            整堂預期強度（0–10）
            <AutoTag manual={isManual('expectedRpe')} onReset={() => onChange('expectedRpe', null)} />
          </span>
          <select
            value={plan.expectedRpe ?? ''}
            onChange={(e) => onChange('expectedRpe', e.target.value === '' ? null : Number(e.target.value))}
            className={FIELD}
          >
            <option value="">未設定</option>
            {Array.from({ length: 11 }, (_, i) => (
              <option key={i} value={i}>{i}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="flex flex-wrap justify-between gap-1 text-[0.6875rem] text-muted">
            下次高強度課間隔（小時）
            <AutoTag manual={isManual('nextHardHours')} onReset={() => onChange('nextHardHours', null)} />
          </span>
          <NumberInput
            min="0"
            max="168"
            step="12"
            value={plan.nextHardHours ?? ''}
            onChange={(e) => onChange('nextHardHours', e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
            className={FIELD}
          />
        </label>
      </div>
      <p className="text-[0.6875rem] text-muted">
        選手練後回報的完成趟數與強度，會和這裡比較。預期強度只給教練看，避免影響選手作答。
      </p>
    </div>
  );
}
