import { useMemo, useState } from 'react';
import { getWorkoutGroupIds } from '../../../data/defaultGroups';
import { analyzeBlock, formatRest } from '../../../engine/core/sessionInsight';
import { clockText, lapPlan } from '../../../engine/core/trackLaps';
import { BASE_CHOICES, PACE_CHOICES, parseQuickEntry, QUICK_TEMPLATES } from '../quickEntry';
import { useTrackLength } from '../useTrackLength';
import { resolveRunTargets } from '../../../domain/workouts/workoutFormatter';

const chip = 'min-h-10 rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-ink hover:border-ink';

/** 隊上有成績的選手，一圈最快和最慢各幾秒 */
function lapRange(block, athletes, trackM) {
  const secs = athletes.flatMap((a) => {
    const { step, rx } = resolveRunTargets(block, a)[0] || {};
    if (!rx || rx.isPendingBaseline || rx.effortOnly) return [];
    const plan = lapPlan({ vLo: rx.vLo, vHi: rx.vHi, trackM, distanceM: step.unit === 'time' ? 0 : step.distanceM, durationSec: step.unit === 'time' ? step.durationSec : 0 });
    return plan ? [trackM / ((rx.vLo + rx.vHi) / 2)] : [];
  });
  return secs.length ? { fast: clockText(Math.min(...secs)), slow: clockText(Math.max(...secs)), count: secs.length } : null;
}

/** 打一行字就加一段跑步。看不懂不會清掉打的字 */
export default function QuickEntryBar({ athletes = [], onApply }) {
  const [text, setText] = useState('');
  const [base, setBase] = useState('');
  const trackM = useTrackLength();
  const parsed = useMemo(() => parseQuickEntry(text, { base }), [text, base]);
  const ready = parsed.ok && !parsed.needsBase && !parsed.needsPace;
  const preview = useMemo(() => {
    if (!ready) return null;
    const own = athletes.filter((a) => parsed.groupIds.includes(a.groupId || 'distance') || getWorkoutGroupIds(parsed).includes(a.groupId));
    const insight = analyzeBlock(parsed.block, { groupIds: parsed.groupIds, athletes: own });
    return { lap: lapRange(parsed.block, own, trackM), rest: parsed.block.restAuto && insight?.restSec > 0 ? formatRest(insight.restSec) : '', label: insight?.label || '' };
  }, [ready, parsed, athletes, trackM]);
  const type = (value) => {
    setText(value);
    setBase('');
  };
  const apply = () => {
    if (!ready) return;
    onApply(parsed);
    type('');
  };

  return (
    <section data-guide="ed-quick" aria-label="打字新增跑步" className="space-y-2.5 rounded-xs border border-line bg-surface p-3">
      <div className="flex gap-2">
        <input
          type="text" value={text} aria-label="打一行字新增跑步" autoComplete="off" enterKeyHint="done"
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            // 中文輸入法選字時的 Enter 不算送出
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            apply();
          }}
          placeholder="例：5x600 3000配速"
          className="h-12 min-w-0 flex-1 rounded-xs border border-line bg-paper px-3 text-base font-bold text-ink outline-none focus:border-track placeholder:font-normal"
        />
        <button type="button" disabled={!ready} onClick={apply} className="btn-sub h-12 shrink-0 rounded-xs bg-ink px-5 text-sm font-bold text-white disabled:opacity-40">加入</button>
      </div>

      {!text && <div className="flex flex-wrap gap-2">{QUICK_TEMPLATES.map((t) => <button key={t.label} type="button" onClick={() => type(t.text)} className={chip}>{t.label}</button>)}</div>}
      {text && !parsed.ok && <p className="text-sm text-muted">看不懂這行，可以改寫法，或用下面的欄位。例：2x(4x200) 800配速 休75秒 組休3分</p>}
      {parsed.ok && parsed.needsPace && (
        <div className="space-y-2"><p className="text-sm font-bold text-ink">{parsed.suggestedName}，照什麼速度跑？</p><div className="flex flex-wrap gap-2">{PACE_CHOICES.map((p) => <button key={p} type="button" onClick={() => type(`${text.trim()} ${p}`)} className={chip}>{p}</button>)}</div></div>
      )}
      {parsed.ok && parsed.needsBase && (
        <div className="space-y-2"><p className="text-sm font-bold text-ink">這個 % 是什麼的 %？</p><div className="flex flex-wrap gap-2">{BASE_CHOICES.map((b) => <button key={b.mode} type="button" onClick={() => setBase(b.mode)} className={chip}>{b.label}</button>)}</div></div>
      )}
      {preview && (
        <p className="text-sm text-ink" role="status">
          <strong>{parsed.suggestedName}</strong>
          <span className="text-muted">{[preview.label, preview.rest && `建議休 ${preview.rest}`, preview.lap && `一圈 ${trackM}m 最快 ${preview.lap.fast}、最慢 ${preview.lap.slow}（${preview.lap.count} 人有成績）`].filter(Boolean).map((x) => `　${x}`).join('')}</span>
        </p>
      )}
    </section>
  );
}
