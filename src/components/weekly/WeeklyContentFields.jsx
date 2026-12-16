import { lazy, Suspense, useState } from 'react';
import { Pencil, Save } from 'lucide-react';
import { runText } from '../../engine/core/runSteps';
import { pctText } from '../../features/workouts/workoutFormatter';
import { intensityUnit } from '../../engine/core/pbIntensity';
import { formatSeconds } from '../../engine/core/runSteps';

const WorkoutEditorModal = lazy(() => import('../WorkoutEditorModal'));
const DOSE = { reps: '下', per_side: '下/邊', seconds: '秒' };

function lineOf(b) {
  if (b.type !== 'run') return null;
  const stepped = b.runMode !== 'standard' && b.steps?.length;
  return `${runText(b)}${stepped ? '' : ` @ ${pctText(b)}${intensityUnit(b.intensityMode)}`}${!stepped && (b.reps > 1 || b.sets > 1) ? `，休 ${formatSeconds(b.repRestSec)}` : ''}`;
}
const itemText = (b, it) => {
  if (b.type === 'strength') return `${it.name} ${it.sets}×${it.pyramidText || `${it.repsValue}${DOSE[it.measureMode] || ''}`}${it.loadMode === 'pct_1rm' && it.loadValue ? ` @${it.loadValue}%` : ''}`;
  if (b.type === 'circuit') return b.mode === 'timed' ? it.name : `${it.name} ${it.sets}×${it.repsText}`;
  if (b.type === 'plyo') return `${it.name} ${it.sets}×${it.value}${it.unit === 'm' ? 'm' : '下'}`;
  return `${it.name} ${it.sets}×${it.reps}${it.unit}`;
};

/** 自由組合：跑步、單一肌力動作、跳躍、技術放在同一個項目裡 */
export default function WeeklyContentFields({ blk, athletes, workouts = [], startOpen = false, onChange, onSaveWorkout, onCloseEmpty }) {
  const [editing, setEditing] = useState(startOpen);
  const groupIds = [...new Set(athletes.map((a) => a.groupId || 'distance'))];
  const base = {
    id: blk.content ? `plan-${blk.id}` : undefined,
    code: '自訂', name: blk.customTitle || '', schemaVersion: 2, blocks: blk.content || [], phases: ['SPP'],
    group_ids: groupIds.length ? groupIds : ['distance'], groupIds: groupIds.length ? groupIds : ['distance'], manualPlan: {}, structure: {},
  };
  const save = (w) => {
    onChange({
      mode: 'custom', run: null, plan: null, content: w.blocks, customTitle: w.name,
      insight: { label: w.typeLabel, goal: w.goal, fatigueRisk: w.fatigueRisk, expectedRpe: w.expectedRpe, nextHardHours: w.nextHardHours },
    });
    setEditing(false);
  };
  return (
    <div className="space-y-2">
      {blk.content && (
        <>
          <div className="rounded-xs border border-line bg-surface p-2.5">
            <div className="mb-1 font-bold text-ink">{blk.customTitle || '自由組合'}</div>
            <ul className="space-y-0.5 leading-relaxed text-ink">
              {blk.content.map((b) => (lineOf(b) ? <li key={b.id}>{lineOf(b)}</li> : (b.items || []).filter((it) => it.name).map((it) => <li key={it.id}>{itemText(b, it)}</li>)))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditing(true)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-ink bg-surface px-3 font-bold text-ink"><Pencil className="h-3.5 w-3.5" />編輯內容</button>
            {onSaveWorkout && <button type="button" onClick={() => onSaveWorkout(blk)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-line bg-surface px-3 font-bold text-muted"><Save className="h-3.5 w-3.5" />存成課表</button>}
          </div>
        </>
      )}
      {editing && (
        <Suspense fallback={null}>
          <WorkoutEditorModal workout={base} workouts={workouts} athletes={athletes} currentAthlete={athletes[0] || null} nextCode="自訂" title="組合這一堂的內容" onSave={save} onClose={() => { setEditing(false); if (!blk.content) onCloseEmpty?.(); }} />
        </Suspense>
      )}
    </div>
  );
}
