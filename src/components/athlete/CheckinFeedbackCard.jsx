import { useState } from 'react';
import { CheckCircle2, CloudUpload, X } from 'lucide-react';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { isReportedLog } from '../../features/checkin/reportedLog';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';

/** 本週（週一起）已回報天數；手錶自動同步的不算 */
export function countWeekCheckins(trainingLog = [], today = todayTaipei()) {
  const start = getWeekStartMonday(today);
  const end = addDaysToDateKey(start, 6);
  const days = new Set(
    (Array.isArray(trainingLog) ? trainingLog : [])
      .filter(isReportedLog)
      .map((l) => String(l.date || '').slice(0, 10))
      .filter((d) => d >= start && d <= end)
  );
  return days.size;
}

// 送出回報後，第一眼看到的是這次真的做到了什麼（earned，查得到才有），再來才是教練會怎麼用。
// 刻意不做「連續天數」：生病或考試中斷時會被歸零，反而讓人放棄。
export default function CheckinFeedbackCard({ dailyAction, trainingLog, hadPain, waiting = false, earned = '', onWin = null, onClose }) {
  const weekCount = countWeekCheckins(trainingLog);
  const [win, setWin] = useState('');
  const [kept, setKept] = useState(false);
  const keep = (e) => {
    e.preventDefault();
    if (!win.trim()) return;
    onWin(win);
    setKept(true);
  };
  // 還在手機裡的，教練看不到，不能說送出了
  const usedFor = waiting
    ? `教練還看不到，有網路會自動傳。${hadPain || dailyAction?.action === 'refer' ? '會痛的地方先當面跟教練說。' : ''}`
    : dailyAction?.action === 'refer' || dailyAction?.action === 'modify' || hadPain
      ? '教練和防護員會看到，課表會換別的練法。'
      : dailyAction?.action === 'reduce'
        ? '這幾天比較累，教練會看到，幫你調整。'
        : '教練會照你的回報安排接下來的課。';

  return (
    <div role="status" className="field-sheet bg-turf-tint px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className={`flex items-center gap-1.5 text-base font-bold ${waiting ? 'text-track' : 'text-turf'}`}>
            {waiting ? <CloudUpload className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {waiting ? '還沒上傳，先存在手機' : '送出了'}
          </div>
          {earned && <div className="text-xl font-black leading-snug text-ink">{earned}</div>}
          <div className="text-sm text-ink">{usedFor}</div>
          {weekCount > 1 && <div className="text-sm text-muted">這週回報了 {weekCount} 天</div>}
        </div>
        <button type="button" onClick={onClose} aria-label="關閉" className="h-11 w-11 shrink-0 rounded-xs text-muted hover:bg-surface">
          <X className="mx-auto h-4 w-4" />
        </button>
      </div>
      {onWin && (kept ? <p className="mt-3 text-sm font-bold text-ink">記下來了，在「比賽日」的「做到過的」。</p> : (
        <form onSubmit={keep} className="mt-3 flex gap-2">
          <input aria-label="今天做到的一件事" value={win} maxLength={40} onChange={(e) => setWin(e.target.value)} placeholder="今天做到的一件事" className="h-11 min-w-0 flex-1 rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track placeholder:text-muted" />
          <button type="submit" disabled={!win.trim()} className="h-11 shrink-0 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink disabled:opacity-40">記下來</button>
        </form>
      ))}
    </div>
  );
}
