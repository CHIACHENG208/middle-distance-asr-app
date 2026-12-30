import { memo } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import DailyActionChip from '../../../components/common/DailyActionChip';
import { md } from '../../../features/coach-home/dateText';
import NameTile from './NameTile';
import TrialScore from './TrialScore';

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
const DOT = {
  done: 'bg-turf',
  leave: 'bg-sand',
  today: 'border border-dashed border-muted/60 bg-transparent',
  none: 'bg-line',
};
const DOT_LABEL = { done: '有練習紀錄', leave: '請假', today: '今天還沒紀錄', none: '沒有紀錄' };

// 還沒捲到的列先不排版、不上色，捲到才畫；高度是估的（起始值），畫過之後記住真的高度。舊的 iPad 不支援就照原本全部畫
const LAZY_ROW = '[content-visibility:auto] [contain-intrinsic-size:auto_7.5rem] lg:[contain-intrinsic-size:auto_6rem]';
const COLS = 'lg:grid-cols-[minmax(10.5rem,1.1fr)_minmax(12rem,1.8fr)_8.5rem_minmax(9rem,1.1fr)_minmax(8rem,0.9fr)_6.5rem_1rem]';
// 右邊側欄打開時畫面變窄，只留是誰、今天的課、身體
const NARROW = 'lg:grid-cols-[minmax(10.5rem,1fr)_minmax(9rem,1.5fr)_minmax(8rem,1fr)]';

// 全隊名單：一人一列。是誰、今天練什麼、近 7 天練了沒、今天的身體狀況。點一下開右邊的課表。
// 負荷曲線、HRV、手錶在選手個人頁，不擠在這裡
export default function RosterList({ rows, thresholds, today = '', activeId = null, onOpenAthlete, onQuickCheckin }) {
  if (rows.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-muted">沒有符合篩選條件的選手</p>;
  }
  return (
    <ul className="divide-y divide-line max-lg:[&>li:nth-child(2)]:!border-t-0">
      <li className={`hidden items-center gap-4 px-4 py-2 text-[0.75rem] text-muted lg:grid ${activeId ? NARROW : COLS}`}>
        <span>選手</span>
        <span>今天的課</span>
        {!activeId && <span>近 7 天</span>}
        <span>身體</span>
        {!activeId && <><span title="還在試行，不會改到課表">狀態分（試行）</span><span>本週</span><span /></>}
      </li>
      {rows.map((row) => (
        <RosterRow key={row.athlete.id} row={row} narrow={Boolean(activeId)} active={activeId === row.athlete.id} thresholds={thresholds} today={today} onOpenAthlete={onOpenAthlete} onQuickCheckin={onQuickCheckin} />
      ))}
    </ul>
  );
}

const RosterRow = memo(function RosterRow({ row, narrow, active, thresholds, today, onOpenAthlete, onQuickCheckin }) {
  const { athlete, phys, compliance, reportStatus } = row;
  return (
    <li data-guide="roster"
      className={`${LAZY_ROW} group grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 transition hover:bg-subtle/60 lg:gap-4 ${narrow ? NARROW : COLS} ${
        active ? 'bg-subtle' : ''
      } ${row.attention ? 'wk-row' : ''}`}
      data-tone={row.attention ? 'alert' : undefined}
      onClick={() => onOpenAthlete(athlete.id)}
    >
      <div className="flex min-w-0 items-center gap-3">
        <NameTile name={athlete.name} status={reportStatus} />
        <div className="min-w-0">
        <div className="flex items-center gap-2">
          {row.attention && <span className="h-2 w-2 shrink-0 rounded-full bg-[rgb(var(--fg-alert))]" aria-label="需要留意" />}
          <button type="button" aria-pressed={active} className="-my-1.5 truncate py-1.5 text-left text-[0.9375rem] font-bold text-ink">{athlete.name}</button>
        </div>
        <div className="text-[0.75rem] text-muted">
          {[athlete.mainEvent, athlete.grade].filter(Boolean).join(' · ')}
          {row.painEntries?.length > 0 && <span className="font-bold text-alert"> · 痛點 {row.painEntries.length} 處</span>}
        </div>
        </div>
      </div>

      <p className={`order-3 col-span-2 line-clamp-2 min-w-0 text-sm lg:order-none lg:col-span-1 ${row.todayPlan ? 'text-ink' : 'text-muted'}`}>{row.todayPlan || (row.hasSheet ? '今天沒課' : '還沒排課表')}</p>

      <div className={narrow ? 'lg:hidden' : ''}><RecentBars days={row.recentDays} /></div>

      <div className="order-4 col-span-2 min-w-0 lg:order-none lg:col-span-1">
        {row.leaveInfo ? (
          <span className="inline-block rounded-full bg-sand-tint px-2.5 py-1 text-sm font-bold text-sand">請假 {row.leaveInfo.label}{row.leaveInfo.endDate > today ? `，到 ${md(row.leaveInfo.endDate)}` : ''}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {row.leaveAsking && <span className="text-sm font-bold text-alert">要請{row.leaveAsking.label}，等你同意</span>}
            {phys.dailyAction?.action !== 'checkin' && <DailyActionChip action={phys.dailyAction} compact fallbackScore={phys.readinessEval.scoreText ?? phys.readinessEval.readinessScore} />}
            {reportStatus === 'done' ? (
              <span className="inline-flex items-center gap-1 text-[0.75rem] font-bold text-turf">
                <Check className="h-3.5 w-3.5" />
                已回報
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-sm text-muted">
                {reportStatus === 'pre' ? <span className="font-bold text-sand">只填練前</span> : '沒回報'}
                {onQuickCheckin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCheckin(athlete);
                    }}
                    aria-label={`幫${athlete.name}填回報`}
                    className="h-10 rounded-xs border border-line bg-surface px-3.5 font-bold text-ink"
                  >
                    代填
                  </button>
                )}
              </span>
            )}
          </div>
        )}
        {row.reason && <div className="mt-1 text-[0.75rem] text-alert">{row.reason}</div>}
      </div>

      <div className={narrow ? 'hidden' : 'hidden lg:block'} onClick={(e) => e.stopPropagation()}>
        {row.trial.result?.score != null || ['STOP', 'BONE', 'PAIN'].includes(row.trial.result?.band) ? <TrialScore {...row.trial} /> : <span className="text-muted" title={row.trial.missing || undefined}>—</span>}
      </div>

      <div className={narrow ? 'hidden' : 'hidden text-[0.8125rem] lg:block'}>
        <div className="font-bold text-ink tabular-nums">
          {compliance.hasPlan && compliance.compliancePct !== null ? `完成 ${compliance.compliancePct}%` : <span className="font-normal text-muted">—</span>}
        </div>
        <div className={`text-[0.75rem] ${loadTone(phys.pmc, thresholds)}`}>{loadLabel(phys.pmc)}</div>
      </div>

      {!narrow && <ChevronRight className="hidden h-4 w-4 text-muted/60 group-hover:text-ink lg:block" />}
    </li>
  );
});

// 直條最高代表 120 分鐘，每個人都用同一把尺才能上下比（120 是起始值）
const FULL_MIN = 120;
const barHeight = (d) => (d.status !== 'done' ? 12 : d.minutes ? Math.max(20, Math.min(100, (d.minutes / FULL_MIN) * 100)) : 20);

function RecentBars({ days = [] }) {
  return (
    <div className="flex items-end gap-1" role="img" aria-label={`近 7 天有 ${days.filter((d) => d.status === 'done').length} 天有紀錄`}>
      {days.map((d) => {
        const wd = WEEKDAY[new Date(`${d.date}T00:00:00Z`).getUTCDay()];
        return (
          <span key={d.date} className="flex flex-col items-center gap-0.5" title={`${d.date}（${wd}）${DOT_LABEL[d.status]}${d.minutes ? ` ${Math.round(d.minutes)} 分鐘` : ''}`}>
            <span className="flex h-7 items-end"><span className={`w-3 rounded-[2px] ${DOT[d.status]}`} style={{ height: `${barHeight(d)}%` }} /></span>
            <span className="text-[0.625rem] leading-none text-muted">{wd}</span>
          </span>
        );
      })}
    </div>
  );
}

function loadLabel(pmc) {
  if (pmc.buildingPhase) return '紀錄還不夠';
  if (pmc.loadUnreadable) return '沒填吃力程度';
  return `負荷變化 ${pmc.acwr.toFixed(2)}`;
}

function loadTone(pmc, thresholds) {
  if (pmc.buildingPhase || pmc.loadUnreadable) return 'text-muted';
  if (pmc.acwr > thresholds.acwr_danger) return 'font-bold text-track';
  if (pmc.acwr > thresholds.acwr_warning) return 'font-bold text-sand';
  return 'text-turf';
}
