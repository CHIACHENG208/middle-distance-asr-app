import { useMemo } from 'react';
import { Trash2, X } from 'lucide-react';
import { getWorkoutGroupIds } from '../../data/defaultGroups';
import GroupPrescriptionMatrixView from '../../features/workouts/components/GroupPrescriptionMatrixView';
import V2BlockCardList from '../../features/workouts/components/V2BlockCardList';
import PacedSegmentList from './PacedSegmentList';

/** 點一列之後，從右邊滑出的課表明細 */
export default function WorkoutDrawer({
  row, team, athlete, athletes, groupFilter, readiness, tab, onTab, checkedKeys, onToggle,
  onClose, onCopy, onAssign, onEdit, onClone, onDelete,
}) {
  // 新格式的課表，上面已經把每一段寫完；下面只留「換算成某位選手」時的 200m、400m 秒數，不再列一次同樣的動作
  const pacedSegments = useMemo(() => {
    const all = (row.rx.segments || []).map((seg, sIdx) => ({ seg, sIdx }));
    if (row.workout.schemaVersion !== 2) return all;
    return team ? [] : all.filter(({ seg }) => !seg.isNonPaceMode);
  }, [row, team]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`課表詳情：${row.workout.name}`}
    >
      <div className="fixed inset-0 bg-ink/55" onClick={onClose} />

      <aside className="relative z-10 w-full max-w-lg bg-paper h-full shadow-2xl flex flex-col overflow-hidden">
        <div className="track-lane-bar shrink-0" />

        <div className="px-5 safe-top pb-3.5 border-b border-line bg-surface text-ink flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6875rem]">
              <span className="px-1.5 py-0.5 bg-track text-white font-bold rounded-xs">
                #{row.workout.code}
              </span>
              <span className="px-1.5 py-0.5 border border-line text-muted rounded-xs">
                {row.goalMeta?.label || row.workout.goal}
              </span>
              {row.rx.isHighRiskWhenFatigued && (
                <span className="px-1.5 py-0.5 bg-split text-ink font-bold rounded-xs">
                  疲勞高負荷警示
                </span>
              )}
            </div>

            <h3 className="font-editorial-title text-lg sm:text-xl font-bold text-ink leading-snug">
              {row.workout.name}
            </h3>

            <p className="font-mono text-[0.6875rem] text-muted num-precision">
              {team ? '' : `${athlete.name}（${row.rx.metrics.effectiveLabel}） · `}
              {row.rx.structureInfo.display}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="icon-btn min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-muted hover:text-ink hover:bg-subtle shrink-0 flex items-center justify-center"
            aria-label="關閉抽屜 (Esc)"
            title="關閉 (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="wk-seg inline-flex rounded-full p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => onTab('single')}
              className={`min-h-9 px-3.5 rounded-full ${tab === 'single' ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}
            >
              {team ? '內容' : '個人配速'}
            </button>
            <button
              type="button"
              onClick={() => onTab('matrix')}
              className={`min-h-9 px-3.5 rounded-full ${tab === 'matrix' ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}
            >
              每個人的配速
            </button>
          </div>

          {tab === 'matrix' ? (
            <GroupPrescriptionMatrixView
              workout={row.workout}
              key={row.workout.id}
              athletes={athletes}
              defaultGroupId={team ? (groupFilter === 'all' ? getWorkoutGroupIds(row.workout)[0] : groupFilter) : athlete.groupId}
            />
          ) : (
            <>
              {row.workout.schemaVersion === 2 && (
                <V2BlockCardList
                  workout={row.workout}
                  athlete={athlete}
                  readiness={readiness}
                />
              )}
          {row.rx.structureInfo.isAdjusted && (
            <div className="rounded bg-sand-tint px-3.5 py-2.5 text-xs text-ink">
              <div className="font-bold text-sand">
                偏疲勞減量調節：{row.rx.structureInfo.reductionLabel}
              </div>
              {row.workout.structure?.standardText && (
                <div className="font-mono text-[0.6875rem] text-muted mt-0.5">
                  原標準結構：{row.workout.structure.standardText}
                </div>
              )}
            </div>
          )}

          {pacedSegments.length > 0 && (
            <PacedSegmentList row={row} segments={pacedSegments} team={team} checkedKeys={checkedKeys} onToggle={onToggle} />
          )}

          <div className="field-sheet divide-y divide-line text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between">
              <span className="font-bold text-ink">怎麼做與強度參考</span>
              <span className="font-mono text-[0.6875rem] font-bold text-ink">
                恢復：{row.rx.recommendedRecovery}
              </span>
            </div>

            {(row.workout.lactateRef || row.workout.cues || row.workout.mistakes) && <div className="p-3.5 space-y-2.5 leading-relaxed">
              {row.workout.lactateRef && (
                <div className="text-muted">
                  <span className="font-bold text-ink">強度參考：</span>
                  {row.workout.lactateRef}
                </div>
              )}
              {row.workout.cues && (
                <div className="text-ink">
                  <span className="font-bold text-turf">怎麼做：</span>
                  {row.workout.cues}
                </div>
              )}
              {row.workout.mistakes && (
                <div className="rounded bg-track-tint px-3 py-2 text-ink">
                  <span className="font-bold text-track">容易犯的錯：</span>
                  {row.workout.mistakes}
                </div>
              )}
            </div>}
          </div>
            </>
          )}
        </div>

        <div className="px-5 pt-3 safe-bottom bg-surface border-t border-line flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const w = row.workout;
                onClose();
                onEdit?.(w);
              }}
              className="inline-flex items-center gap-1 px-3 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
            >
              編輯
            </button>
            {onClone && (
              <button
                type="button"
                onClick={() => {
                  const w = row.workout;
                  onClose();
                  onClone(w);
                }}
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
              >
                複製新課表
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                // 可從垃圾桶與底部復原列一鍵救回，不跳確認窗打斷操作
                const id = row.workout.id;
                onClose();
                onDelete?.(id);
              }}
              className="btn-risk link-btn inline-flex items-center gap-1 px-3 h-11 rounded-xs border border-track/40 bg-surface text-xs font-bold text-track hover:bg-track-tint"
            >
              <Trash2 className="w-3.5 h-3.5" />
              刪除
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => onCopy(e, row.rx)}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink transition"
            >
              複製課表
            </button>
            <button
              type="button"
              onClick={(e) => onAssign(e, row.workout)}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-track text-white text-xs font-bold hover:bg-track-dark transition"
            >
              指派至週課表
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
