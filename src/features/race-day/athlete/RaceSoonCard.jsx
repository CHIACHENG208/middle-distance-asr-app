import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { addDaysToDateKey, todayTaipei } from '../../../utils/taipeiDate';
import { daysBetween } from '../raceCountdown';
import { myDay } from './raceTodayModel';

/** 「今天」頁的一行提醒：比賽前一週到比完才出現，細節在比賽頁 */
export default function RaceSoonCard({ athlete, meet, plans }) {
  const navigate = useNavigate();
  const today = todayTaipei();
  if (!meet || (meet.end_date || meet.start_date) < today || meet.start_date > addDaysToDateKey(today, 7)) return null;
  const left = daysBetween(today, meet.start_date);
  const tomorrow = addDaysToDateKey(today, 1);
  const tripOn = (d) => myDay(meet, d, athlete.id, plans)?.trip?.gather;
  const text = tripOn(today) ? `今天 ${tripOn(today)} 集合` : tripOn(tomorrow) ? `明天 ${tripOn(tomorrow)} 集合` : left > 0 ? `還有 ${left} 天` : '今天在學校上課';
  return (
    <button type="button" onClick={() => navigate('/athlete/race')} className="field-sheet flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
      <span className="min-w-0 flex-1"><strong className="block text-base text-ink">{text}</strong><span className="block truncate text-sm text-muted">{meet.name}</span></span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
    </button>
  );
}
