import { Link } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';

// v6.0 合併為每日一次回報（15–20 秒）：今天已填顯示「已完成（可補改）」，未填則單一入口導向 /athlete/checkin
export default function PreCheckCard({ athlete, today }) {
  const checkedIn = hasCheckedInToday(athlete || {}, today);

  if (checkedIn) {
    return (
      <div className="field-sheet flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-turf">
          <Check className="h-4 w-4" />
          今日回報已完成（一天一次）
        </span>
        <Link to="/athlete/checkin" className="font-bold text-muted underline underline-offset-2 hover:text-track">
          修改今日回報
        </Link>
      </div>
    );
  }

  return (
    <Link
      to="/athlete/checkin"
      className="field-sheet flex items-center justify-between gap-3 border-l-4 border-l-track px-4 py-3 hover:bg-subtle"
    >
      <span>
        <span className="block text-sm font-bold text-ink">填寫今日回報（一天一次・15 秒）</span>
        <span className="mt-0.5 block text-xs text-muted">
          一次填完今日狀態與訓練強度；沒網路也能先存手機，連線後自動傳送
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-track" />
    </Link>
  );
}
