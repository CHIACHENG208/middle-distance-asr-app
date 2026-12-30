import { CheckSquare, Square } from 'lucide-react';

/** 課表明細裡的分段配速，和可以打勾的動作清單 */
export default function PacedSegmentList({ row, segments, team, checkedKeys, onToggle }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b border-line pb-1">
        <span className="font-mono text-[0.6875rem] font-bold text-muted">
          {team ? '分段內容' : '分段配速與執行清單'}
        </span>
        <span className="font-mono text-[0.6875rem] text-muted">
          {segments.length} 段
        </span>
      </div>

      {segments.map(({ seg, sIdx }) => {
        const hasExercises = Array.isArray(seg.exercises) && seg.exercises.length > 0;
        const doneCount = hasExercises
          ? seg.exercises.filter((_, eIdx) =>
              Boolean(checkedKeys[`${row.workout.id}:${sIdx}:${eIdx}`])
            ).length
          : 0;

        return (
          <div
            key={sIdx}
            className="field-sheet overflow-hidden num-precision"
          >
            <div className="px-3.5 py-2 border-b border-line flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">{seg.label}</span>
              <span className="font-mono text-[0.6875rem] font-bold text-track">
                {seg.formulaText}{(team && seg.isPendingBaseline) || !seg.pctMasText ? '' : ` · ${seg.pctMasText}`}
              </span>
            </div>

            {!team && !seg.isNonPaceMode && seg.unitType !== 'hill' && (
              <div className="grid grid-cols-3 divide-x divide-line border-b border-line text-center">
                <div className="py-2.5 px-2">
                  <div className="font-mono text-[0.625rem] text-muted">
                    200m
                  </div>
                  <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">
                    {seg.t200Text}
                  </div>
                </div>
                <div className="py-2.5 px-2 bg-track-tint/60">
                  <div className="font-mono text-[0.625rem] text-track font-bold">
                    400m
                  </div>
                  <div className="font-scoreboard text-2xl font-extrabold text-track mt-0.5">
                    {seg.t400Text}
                  </div>
                </div>
                <div className="py-2.5 px-2">
                  <div className="font-mono text-[0.625rem] text-muted">
                    每公里
                  </div>
                  <div className="font-scoreboard text-xl font-bold text-ink mt-1">
                    {seg.kmText}
                  </div>
                </div>
              </div>
            )}

            {hasExercises && (
              <div className="p-3 border-b border-line space-y-1.5">
                <div className="flex items-center justify-between text-[0.6875rem] font-bold text-ink pb-1 border-b border-line">
                  <span className="inline-flex items-center gap-1.5">
                    動作核取清單
                  </span>
                  <span className="font-mono text-muted">
                    {doneCount}/{seg.exercises.length}
                  </span>
                </div>
                <ul className="divide-y divide-line/60">
                  {seg.exercises.map((ex, eIdx) => {
                    const chkKey = `${row.workout.id}:${sIdx}:${eIdx}`;
                    const done = Boolean(checkedKeys[chkKey]);
                    return (
                      <li key={eIdx}>
                        <button
                          type="button"
                          onClick={() => onToggle(chkKey)}
                          className={`w-full flex items-start gap-2 text-left text-xs py-1.5 px-1 hover:bg-subtle/50 transition ${
                            done ? 'line-through text-muted' : 'text-ink font-medium'
                          }`}
                        >
                          {done ? (
                            <CheckSquare className="w-3.5 h-3.5 text-turf shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-muted shrink-0 mt-0.5" />
                          )}
                          <span className="leading-snug">{ex}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="px-3.5 py-2 bg-paper/60 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              {!(team && seg.isPendingBaseline) && (
                <span>
                  {seg.repTargetLabel}：
                  <strong className="font-mono text-ink ml-1">{seg.repTarget}</strong>
                </span>
              )}
              {row.rx.structureInfo.restText && (
                <span className="text-ink/80">
                  組休：{row.rx.structureInfo.restText}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
