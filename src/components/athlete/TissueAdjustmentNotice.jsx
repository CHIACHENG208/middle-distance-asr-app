import { useMemo } from 'react';
import { HeartHandshake } from 'lucide-react';
import { useOptionalConfig } from '../../contexts/ConfigContext';
import { planTissueAdjustments } from '../../engine/core/tissueRules';
import { todayTaipei } from '../../utils/taipeiDate';

// G2／#11：依身體部位或考試週調整今天的課表；用「換一種練法」的語氣，而不是處罰
export default function TissueAdjustmentNotice({ athlete, workout }) {
  const cfg = useOptionalConfig();
  const examWeeks = cfg?.appConfig?.exam_weeks;
  const plan = useMemo(
    () =>
      planTissueAdjustments(workout, {
        injuryStatus: athlete?.injuryStatus,
        rtpStage: athlete?.specialtyMetrics?.rtp?.stage,
        examWeeks,
        todayKey: todayTaipei(),
      }),
    [athlete, workout, examWeeks]
  );
  if (!plan.hasAdjustment) return null;

  return (
    <div className="rounded-xs border border-sand/40 bg-sand-tint px-2.5 py-2 text-[0.75rem] text-ink space-y-1">
      <div className="flex items-center gap-1 font-bold">
        <HeartHandshake className="h-3.5 w-3.5 text-sand" />
        {plan.workoutBlocked ? '今天換一種練法' : '今天的調整'}
      </div>
      {plan.workoutBlocked && plan.substitute && (
        <div className="font-bold">替代課表：{plan.substitute}</div>
      )}
      <ul className="list-disc pl-4 space-y-0.5">
        {plan.adjustments.map((a) => (
          <li key={a.id}>{a.label}</li>
        ))}
        {!plan.workoutBlocked && plan.volumeMultiplier < 1 && (
          <li>總量約為原本的 {Math.round(plan.volumeMultiplier * 100)}%</li>
        )}
      </ul>
      <div className="text-[0.6875rem] text-muted">誠實回報讓你練得聰明，不是被處罰。實際內容以教練與防護員現場指示為準。</div>
    </div>
  );
}
