import NumberInput from '../../components/common/NumberInput';
import { formatMark, markForPoints } from '../../engine/combinedEvents';

// 模式二：目標總分 → 各項配分 → 每項最低需要的成績
export default function CombinedTargetTab({ division, target, alloc, handTiming, onTargetChange, onEvenSplit, onAllocChange, evaluation }) {
  const allocTotal = division.events.reduce((s, e) => s + (Number(alloc[e.id]) || 0), 0);

  // 依選手目前各項得分比例分配（已填成績時才可用）
  const proportional = () => {
    const scored = evaluation.items.filter((i) => i.points > 0);
    if (scored.length !== division.events.length) return;
    const sum = scored.reduce((s, i) => s + i.points, 0);
    let used = 0;
    division.events.forEach((e, idx) => {
      const share = idx === division.events.length - 1
        ? target - used
        : Math.round((evaluation.items[idx].points / sum) * target);
      used += share;
      onAllocChange(e.id, share);
    });
  };
  const canProportional = evaluation.completed === division.events.length;

  return (
    <section className="field-sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-bold text-ink" htmlFor="combined-target">目標總分</label>
          <NumberInput
            id="combined-target"
            step="50"
            min="100"
            max="9000"
            value={target}
            onChange={(e) => onTargetChange(e.target.value)}
            className="h-9 w-24 rounded-xs border border-line bg-surface px-2 font-mono text-sm font-bold"
          />
          <button type="button" onClick={onEvenSplit} className="btn-sub h-9 rounded-xs bg-ink px-3 text-xs font-bold text-white hover:bg-track">
            平均分配
          </button>
          <button
            type="button"
            onClick={proportional}
            disabled={!canProportional}
            title={canProportional ? '' : '先在「算總分」填完所有項目'}
            className="h-9 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink disabled:opacity-40"
          >
            依目前強弱項分配
          </button>
        </div>
        <div className="font-mono text-xs">
          配分合計 <strong className={`text-base ${allocTotal === target ? 'text-turf' : 'text-track'}`}>{allocTotal}</strong>
          {allocTotal !== target && <span className="ml-1 text-track">（與目標差 {allocTotal - target}）</span>}
        </div>
      </div>

      <div className="divide-y divide-line">
        {division.events.map((e, idx) => {
          const pts = Number(alloc[e.id]) || 0;
          const useHand = handTiming && e.type === 'track';
          const need = markForPoints(e, pts, useHand);
          const current = evaluation.items[idx];
          return (
            <div key={e.id} className="grid grid-cols-12 items-center gap-2 px-4 py-2.5">
              <div className="col-span-12 sm:col-span-4">
                <div className="text-sm font-bold text-ink">
                  {idx + 1}. {e.name}
                </div>
                <div className="text-[0.6875rem] text-muted">
                  {e.spec}
                  {current.points !== null && <span className="ml-1">｜目前 {current.points} 分</span>}
                </div>
              </div>
              <div className="col-span-7 flex items-center gap-2 sm:col-span-4">
                <input
                  aria-label={`${e.name} 配分滑桿`}
                  type="range"
                  min="0"
                  max="1200"
                  step="10"
                  value={pts}
                  onChange={(ev) => onAllocChange(e.id, ev.target.value)}
                  className="hidden flex-1 accent-track sm:block"
                />
                <NumberInput
                  aria-label={`${e.name} 配分`}
                  min="0"
                  max="1300"
                  value={pts}
                  onChange={(ev) => onAllocChange(e.id, ev.target.value)}
                  className="h-9 w-20 rounded-xs border border-line bg-paper px-2 text-right font-mono text-sm"
                />
                <span className="font-mono text-xs text-muted">分</span>
              </div>
              <div className="col-span-5 text-right sm:col-span-4">
                <div className="font-mono text-[0.625rem] text-muted">
                  {e.type === 'track' ? '最慢需跑進' : '最少需達到'}
                  {useHand ? '（手計）' : ''}
                </div>
                <div className="font-mono text-lg font-bold text-ink">
                  {formatMark(e, need, useHand)}
                  {need !== null && e.type !== 'track' ? ' m' : ''}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
