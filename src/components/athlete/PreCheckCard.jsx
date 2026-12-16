import { Link } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { hasCheckedInToday } from '../../pages/coach/today/rosterModel';

// 今天頁最上方的練前問卷入口。已經練完就不再提醒，練後補填沒有意義
export default function PreCheckCard({ athlete, today }) {
  const done = athlete?.todayCheck?.date === today && athlete.todayCheck.timing === 'pre';
  if (!done && hasCheckedInToday(athlete || {}, today)) return null;

  if (done) {
    return (
      <div className="field-sheet flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <span className="flex items-center gap-1.5 font-bold text-turf">
          <Check className="h-4 w-4" />
          練前問卷已填
        </span>
        <Link to="/athlete/precheck" className="font-bold text-muted underline underline-offset-2">
          重新填寫
        </Link>
      </div>
    );
  }
  return (
    <Link
      to="/athlete/precheck"
      className="field-sheet flex items-center justify-between gap-3 border-l-4 border-l-track px-4 py-3 hover:bg-subtle"
    >
      <span>
        <span className="block text-sm font-bold text-ink">先填練前問卷</span>
        <span className="mt-0.5 block text-xs text-muted">熱身前約 30 秒，讓教練知道你今天的狀態</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-track" />
    </Link>
  );
}
