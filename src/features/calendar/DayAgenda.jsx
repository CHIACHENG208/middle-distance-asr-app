import { Flag, Trash2 } from 'lucide-react';
import { isLeaveWaiting } from '../../services/leaveService';
import { rangeText } from '../coach-home/dateText';
import { BLOCK_GROUP_OPTIONS } from '../periodization/customPeriodBlocks';
import { TEAM_EVENT_TYPE_MAP, WEEKDAY_HEADERS } from './calendarModel';

/** 選到的那一天：有哪些課、比賽、考試、行程和請假 */
export default function DayAgenda({ cell, plans, dayIndex, athleteMap, todayIso, pickedCount, scopeText, actions, onOpenWeek }) {
  const formatTargetScopeTag = (item) => {
    const ids = Array.isArray(item?.athleteIds) ? item.athleteIds : [];
    if (ids.length > 0) {
      const names = ids.slice(0, 2).map((id) => athleteMap.get(String(id))?.name || '選手');
      return `限 ${ids.length} 人（${names.join('、')}${ids.length > 2 ? '…' : ''}）`;
    }
    if (item?.groupId && item.groupId !== 'all') {
      return BLOCK_GROUP_OPTIONS.find((g) => g.id === item.groupId)?.label || item.groupId;
    }
    return '';
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
        <h3 className="text-lg font-bold tabular-nums text-ink">{Number(cell.dateIso.slice(5, 7))}/{Number(cell.dateIso.slice(8, 10))}（{WEEKDAY_HEADERS[cell.weekRow.days.findIndex((d) => d.dateIso === cell.dateIso)]?.slice(1)}）<span className="ml-2 text-sm font-normal text-muted">{cell.weekRow.phaseInfo.shortLabel}</span></h3>
        <button type="button" onClick={() => onOpenWeek(cell.weekRow.weekStart)} className="h-11 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink">排這週的課</button>
      </div>

      {/* 當日已安排項目清單 */}
      <div className="space-y-1.5">
        {plans.map((x) => <p key={x.id} className="text-sm text-ink">{plans.length > 1 && <span className="mr-2 text-muted">{x.label}</span>}{x.titles[dayIndex]}</p>)}
        {cell.meets.length === 0 &&
          cell.exams.length === 0 &&
          cell.events.length === 0 &&
          cell.leaves.length === 0 && plans.length === 0 && (
            <p className="text-sm text-muted">這天沒有安排</p>
          )}

        {cell.meets.map((m) => {
          const scopeTag = formatTargetScopeTag(m);
          return (
            <div
              key={m.id || m.name}
              className="space-y-1.5 rounded-xs border border-track/45 bg-track-tint px-2.5 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-track">
                  <Flag className="h-3.5 w-3.5 shrink-0" />
                  {m.name}
                  {m.location ? `　${m.location}` : ''}
                  <span className="font-normal text-muted">{m.priority || 'A'} 級</span>
                </span>
                {m.id && (
                  <button
                    type="button"
                    onClick={() => actions.deleteMeet(m.id)}
                    aria-label={`刪除賽事 ${m.name}`}
                    className="p-1 text-muted hover:text-track"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[0.6875rem]">
                <span className="text-ink">
                  {scopeTag || '全隊'}
                </span>
                {m.id && (
                  <button
                    type="button"
                    onClick={() => actions.assignMeet(m.id)}
                    className="link-btn rounded-xs border border-track/40 bg-surface px-2 py-0.5 font-bold text-track hover:bg-track hover:text-white"
                  >
                    改成給 {pickedCount > 0 ? `已選的 ${pickedCount} 人` : scopeText}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {cell.exams.map((ex) => (
          <div
            key={`${ex.start}-${ex.label}`}
            className="flex items-center justify-between rounded-xs border border-sand/45 bg-sand-tint px-2.5 py-2"
          >
            <span className="font-bold text-sand">
              {ex.label}，{ex.start.slice(5).replace('-', '/')} 到 {ex.end.slice(5).replace('-', '/')}，量減三成
            </span>
            <button
              type="button"
              onClick={() => actions.deleteExam(ex.start, ex.label)}
              aria-label={`刪除考試週 ${ex.label}`}
              className="p-1 text-muted hover:text-track"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {cell.events.map((ev) => {
          const scopeTag = formatTargetScopeTag(ev);
          return (
            <div
              key={ev.id}
              className="flex items-center justify-between rounded-xs border border-line bg-paper px-2.5 py-2"
            >
              <div>
                <div className="font-bold text-ink">
                  {ev.title}<span className="ml-2 font-normal text-muted">{TEAM_EVENT_TYPE_MAP[ev.type]?.short || '行程'}</span>
                </div>
                {scopeTag && (
                  <div className="text-[0.6875rem] font-bold text-track">{scopeTag}</div>
                )}
                {ev.note && <div className="text-[0.6875rem] text-muted">{ev.note}</div>}
              </div>
              <button
                type="button"
                onClick={() => actions.deleteEvent(ev.id)}
                aria-label={`刪除事件 ${ev.title}`}
                className="p-1 text-muted hover:text-track"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        {cell.leaves.map((lv) => {
          const ath = athleteMap.get(String(lv.athleteId));
          return (
            <div
              key={lv.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-sand/45 bg-sand-tint px-2.5 py-2"
            >
              <div>
                <span className="text-base font-bold text-ink">
                  {ath?.name || '選手'}
                </span>
                <span className="ml-2 text-sm font-bold text-ink">
                  {lv.meta.label}
                </span>
                {isLeaveWaiting(lv) && <span className="ml-2 text-sm font-bold text-track">還沒上傳</span>}
                {lv.status === 'pending' && (
                  <span className="ml-2 text-sm font-bold text-alert">
                    等你同意
                  </span>
                )}
                <div className="mt-0.5 text-sm text-ink">
                  {rangeText(lv.startDate, lv.endDate, todayIso)}{lv.reason ? `　${lv.reason}` : ''}
                </div>
              </div>
              <div className="row-btns flex items-center gap-1">
                {lv.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => actions.approveLeave(lv.id)}
                    className="h-11 rounded-xs bg-ink px-3.5 text-sm font-bold text-white hover:opacity-90"
                  >
                    同意
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => actions.cancelLeave(lv.id)}
                  className="h-11 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"
                >
                  {lv.status === 'pending' ? '不同意' : '取消'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
