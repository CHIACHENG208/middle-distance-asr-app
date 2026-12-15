import { CheckCircle2, X } from 'lucide-react';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';

/** 本週（週一起）已回報天數；只計手動回報 */
export function countWeekCheckins(trainingLog = [], today = todayTaipei()) {
  const start = getWeekStartMonday(today);
  const end = addDaysToDateKey(start, 6);
  const days = new Set(
    (Array.isArray(trainingLog) ? trainingLog : [])
      .filter((l) => l?.source === 'Manual')
      .map((l) => String(l.date || '').slice(0, 10))
      .filter((d) => d >= start && d <= end)
  );
  return days.size;
}

// G1：送出回報後立刻讓選手看到「回報換到了什麼」——今天的建議、教練會怎麼用、本週累積。
// 刻意不做「連續天數」：生病或考試中斷時會被歸零，反而讓人放棄。
export default function CheckinFeedbackCard({ dailyAction, trainingLog, hadPain, onClose }) {
  const weekCount = countWeekCheckins(trainingLog);
  const usedFor =
    dailyAction?.action === 'refer' || dailyAction?.action === 'modify' || hadPain
      ? '教練和防護員會看到你的不適回報，今天的課表會換成替代練法。'
      : dailyAction?.action === 'reduce'
        ? '你的回報顯示這幾天比較累，教練會看到並幫你調整量。'
        : '教練會用你的回報決定明天的量和強度。';

  return (
    <div role="status" className="field-sheet border-l-4 border-turf bg-turf-tint px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-sm font-bold text-turf">
            <CheckCircle2 className="h-4 w-4" />
            回報已送出，謝謝你！
          </div>
          {dailyAction && (
            <div className="text-sm font-bold text-ink">今天的建議：{dailyAction.label}</div>
          )}
          <div className="text-xs text-ink/80">{usedFor}</div>
          <div className="text-[0.6875rem] text-muted">本週已回報 {weekCount} 天</div>
        </div>
        <button type="button" onClick={onClose} aria-label="關閉" className="h-7 w-7 shrink-0 rounded-xs text-muted hover:bg-surface">
          <X className="mx-auto h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
