import { memo } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import DailyActionChip from '../../../components/common/DailyActionChip';
import TrialScore from './TrialScore';

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
const DOT = {
  done: 'bg-turf',
  leave: 'bg-sand',
  today: 'border border-dashed border-muted/60 bg-transparent',
  none: 'bg-line',
};
const DOT_LABEL = { done: '有練習紀錄', leave: '請假', today: '今天還沒紀錄', none: '沒有紀錄' };

// 全隊名單：一人一列。左邊是誰，中間是近 7 天練了沒（圓點），右邊是今天的建議與回報。
// 詳細指標（負荷曲線、HRV、手錶）在選手個人頁，不擠在這裡
export default function RosterList({ rows, thresholds, onOpenAthlete, onQuickCheckin }) {
  if (rows.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-muted">沒有符合篩選條件的選手</p>;
  }
  return (
    <ul className="divide-y divide-line">
      <li className="hidden grid-cols-[minmax(9rem,1.2fr)_8.5rem_minmax(10rem,1.4fr)_minmax(8rem,1fr)_7rem_1.5rem] items-center gap-4 px-4 py-2 text-[0.75rem] text-muted lg:grid">
        <span>選手</span>
        <span>近 7 天</span>
        <span>今日建議</span>
        <span>狀態分（試行，不影響課表）</span>
        <span>本週負荷</span>
        <span />
      </li>
      {rows.map((row) => (
        <RosterRow key={row.athlete.id} row={row} thresholds={thresholds} onOpenAthlete={onOpenAthlete} onQuickCheckin={onQuickCheckin} />
      ))}
    </ul>
  );
}

const RosterRow = memo(function RosterRow({ row, thresholds, onOpenAthlete, onQuickCheckin }) {
  const { athlete, phys, compliance, checkedIn } = row;
  const reported = checkedIn || row.preChecked;
  return (
    <li
      className={`group grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 transition hover:bg-subtle/60 lg:grid-cols-[minmax(9rem,1.2fr)_8.5rem_minmax(10rem,1.4fr)_minmax(8rem,1fr)_7rem_1.5rem] lg:gap-4 ${
        row.attention ? 'bg-track-tint/30' : ''
      }`}
      onClick={() => onOpenAthlete(athlete.id)}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {row.attention && <span className="h-2 w-2 shrink-0 rounded-full bg-track" aria-label="需要留意" />}
          <span className="truncate text-[0.9375rem] font-bold text-ink">{athlete.name}</span>
        </div>
        <div className="text-[0.75rem] text-muted">
          {[athlete.mainEvent, athlete.grade].filter(Boolean).join(' · ')}
          {row.painEntries?.length > 0 && <span className="font-bold text-track"> · 痛點 {row.painEntries.length} 處</span>}
        </div>
      </div>

      <RecentDots days={row.recentDays} />

      <div className="col-span-2 min-w-0 lg:col-span-1">
        {row.leaveInfo ? (
          <span className="text-sm font-bold text-sand">請假 · {row.leaveInfo.label}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <DailyActionChip action={phys.dailyAction} compact fallbackScore={phys.readinessEval.scoreText ?? phys.readinessEval.readinessScore} />
            {reported ? (
              <span className="inline-flex items-center gap-1 text-[0.75rem] font-bold text-turf">
                <Check className="h-3.5 w-3.5" />
                已回報
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-[0.75rem] text-muted">
                未回報
                {onQuickCheckin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCheckin(athlete);
                    }}
                    className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-bold text-track hover:border-track"
                  >
                    代填
                  </button>
                )}
              </span>
            )}
          </div>
        )}
        {row.reason && <div className="mt-1 text-[0.75rem] text-track">{row.reason}</div>}
      </div>

      <div className="hidden lg:block" onClick={(e) => e.stopPropagation()}>
        <TrialScore {...row.trial} />
      </div>

      <div className="hidden text-[0.8125rem] lg:block">
        <div className="font-bold text-ink tabular-nums">
          {compliance.hasPlan && compliance.compliancePct !== null ? `完成 ${compliance.compliancePct}%` : <span className="font-normal text-muted">未排課表</span>}
        </div>
        <div className={`text-[0.75rem] ${loadTone(phys.pmc, thresholds)}`}>{loadLabel(phys.pmc)}</div>
      </div>

      <ChevronRight className="hidden h-4 w-4 text-muted/60 group-hover:text-ink lg:block" />
    </li>
  );
});

function RecentDots({ days = [] }) {
  return (
    <div className="flex items-center gap-1" aria-label="近 7 天練習紀錄">
      {days.map((d) => {
        const wd = WEEKDAY[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
        return (
          <span key={d.date} className="flex flex-col items-center gap-0.5" title={`${d.date}（${wd}）${DOT_LABEL[d.status]}`}>
            <span className={`h-3 w-3 rounded-full ${DOT[d.status]}`} />
            <span className="text-[0.5625rem] leading-none text-muted">{wd}</span>
          </span>
        );
      })}
    </div>
  );
}

function loadLabel(pmc) {
  if (pmc.buildingPhase) return '負荷建立期';
  if (pmc.loadUnreadable) return '強度資料不足';
  return `負荷變化 ${pmc.acwr.toFixed(2)}`;
}

function loadTone(pmc, thresholds) {
  if (pmc.buildingPhase || pmc.loadUnreadable) return 'text-muted';
  if (pmc.acwr > thresholds.acwr_danger) return 'font-bold text-track';
  if (pmc.acwr > thresholds.acwr_warning) return 'font-bold text-sand';
  return 'text-turf';
}
