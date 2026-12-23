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
      ? '教練和防護員會看到，今天的課表會換別的練法。'
      : dailyAction?.action === 'reduce'
        ? '這幾天比較累，教練會看到，幫你調整。'
        : '教練會看你的回報安排明天的課。';

  return (
    <div role="status" className="field-sheet bg-turf-tint px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-base font-bold text-turf">
            <CheckCircle2 className="h-4 w-4" />
            送出了
          </div>
          {dailyAction && (
            <div className="text-sm font-bold text-ink">{dailyAction.label}</div>
          )}
          <div className="text-sm text-ink">{usedFor}</div>
          <div className="text-sm text-muted">這週回報了 {weekCount} 天</div>
        </div>
        <button type="button" onClick={onClose} aria-label="關閉" className="h-11 w-11 shrink-0 rounded-xs text-muted hover:bg-surface">
          <X className="mx-auto h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
