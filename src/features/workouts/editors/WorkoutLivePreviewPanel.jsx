import { useMemo, useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { getWorkoutGroupIds } from '../../../data/defaultGroups';
import { copyTextToClipboard } from '../../../utils/clipboardFormatter';
import { useTrackLength } from '../useTrackLength';
import { formatV2WorkoutForLine, listMissingPb } from '../../../domain/workouts/workoutFormatter';
import { listImpossibleTargets } from '../../../engine/core/sessionInsight';
import { summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';
import { planDistance, planDistanceText } from '../../../domain/workouts/planDistance';
import EventIndicators from '../../session-plan/EventIndicators';

export default function WorkoutLivePreviewPanel({ draftWorkout, athletes = [], defaultAthlete }) {
  const [previewAthId, setPreviewAthId] = useState(defaultAthlete?.id || athletes[0]?.id || '');
  const [simFatigued, setSimFatigued] = useState(false);
  const [copied, setCopied] = useState(false);
  const trackM = useTrackLength();

  const previewAthlete = useMemo(
    () => athletes.find((a) => a.id === previewAthId) || defaultAthlete || athletes[0] || null,
    [athletes, previewAthId, defaultAthlete]
  );

  const summary = useMemo(() => summarizeWorkoutPlan(draftWorkout), [draftWorkout]);
  const distance = useMemo(() => planDistanceText(planDistance(draftWorkout, previewAthlete, { fatigued: simFatigued })), [draftWorkout, previewAthlete, simFatigued]);
  const lineText = useMemo(
    () => formatV2WorkoutForLine(draftWorkout, previewAthlete, { fatigued: simFatigued, trackM }),
    [draftWorkout, previewAthlete, simFatigued, trackM]
  );

  // 只檢查這份課表適用組別的選手
  const { missingPb, impossible } = useMemo(() => {
    const groupIds = getWorkoutGroupIds(draftWorkout);
    const targets = athletes.filter((a) => groupIds.includes(a.groupId || 'distance'));
    return {
      missingPb: listMissingPb(draftWorkout, targets),
      impossible: listImpossibleTargets(draftWorkout.blocks, targets),
    };
  }, [draftWorkout, athletes]);

  const handleCopy = async () => {
    await copyTextToClipboard(lineText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-3 text-xs num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <span className="font-bold text-ink">換算結果</span>
        <label className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-sand cursor-pointer">
          <input
            type="checkbox"
            checked={simFatigued}
            onChange={(e) => setSimFatigued(e.target.checked)}
            className="accent-track"
          />
          疲勞時的版本
        </label>
      </div>

      {athletes.length > 0 && (
        <select
          value={previewAthlete?.id || ''}
          onChange={(e) => setPreviewAthId(e.target.value)}
          className="h-10 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
        >
          {athletes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}（{a.mainEvent || '田徑'}）
            </option>
          ))}
        </select>
      )}

      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xs border border-line bg-surface p-2">
          <div className="text-xs text-muted">大約練多久</div>
          <div className="font-scoreboard text-base font-bold text-ink">{summary.estMinutes} 分</div>
        </div>
        <div className="rounded-xs border border-line bg-surface p-2">
          <div className="text-xs text-muted">他會跑多遠</div>
          <div className={distance ? 'font-bold leading-tight text-ink' : 'text-muted'}>{distance || (summary.types.includes('run') ? '還沒有成績，先不算' : '沒有跑步')}</div>
        </div>
        <div className="rounded-xs border border-line bg-surface p-2">
          <div className="text-xs text-muted">負荷</div>
          <div className="font-scoreboard text-base font-bold text-track">{summary.plannedSrpeAu}</div>
        </div>
      </div>

      {(summary.plannedHssd90 > 0 || summary.plannedPvl > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-line bg-surface px-2.5 py-1.5 font-mono text-[0.6875rem]">
          {summary.plannedHssd90 > 0 && <span>全速跑 {summary.plannedHssd90} m</span>}
          {summary.plannedPvl > 0 && (
            <span className={summary.exceedsPhvCap ? 'font-bold text-track' : 'text-ink'}>
              跳 {summary.totalContacts} 下，跳躍量 {summary.plannedPvl}
            </span>
          )}
        </div>
      )}

      {summary.exceedsPhvCap && (
        <div className="flex items-start gap-1.5 rounded bg-track-tint p-2 font-bold text-track">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>跳躍量超過 112。正在長高的選手一天不要跳這麼多，減幾組比較好。</span>
        </div>
      )}

      {missingPb.length > 0 && (
        <div className="rounded-xs border border-sand/40 bg-sand-tint p-2 text-ink">
          <div className="font-bold text-sand">{missingPb.length} 人沒有可用的 PB，不會顯示目標秒數</div>
          <div className="mt-0.5 max-h-20 overflow-y-auto">
            {missingPb.map((m) => `${m.name}（${m.reason}）`).join('、')}
          </div>
        </div>
      )}

      {impossible.length > 0 && (
        <div className="rounded-xs border border-track/40 bg-track-tint p-2 text-ink">
          <div className="font-bold text-track">{impossible.length} 人的目標比自己的最佳還快</div>
          <div className="mt-0.5">{impossible.map((m) => `${m.name}（${m.distanceM}m）`).join('、')}</div>
        </div>
      )}

      <EventIndicators athlete={previewAthlete} />

      <pre className="whitespace-pre-wrap rounded-xs border border-line bg-surface p-2.5 font-mono text-[0.6875rem] leading-relaxed text-ink">
        {lineText}
      </pre>

      <button
        type="button"
        onClick={handleCopy}
        className={`btn-sub inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xs font-bold text-white ${
          copied ? 'bg-turf' : 'bg-ink hover:bg-ink/90'
        }`}
      >
        {copied && <Check className="h-3.5 w-3.5" />}
        {copied ? '已複製預覽文字' : '複製成 LINE 文字'}
      </button>
    </div>
  );
}
