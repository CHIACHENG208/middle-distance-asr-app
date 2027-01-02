import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import useMenuFit from '../../components/common/useMenuFit';
import { formatWeekRangeLabel, getAthleteIdsForSheet, getWeekStartMonday, shiftWeekStart } from '../../utils/weeklySheetsEngine';

const TEMPLATES = [['gpp_pyramidal', '一般準備期（中長跑）'], ['spp_standard', '專項準備期（中長跑）'], ['comp_taper', '賽前減量（中長跑）'], ['jumps_spp', '跳部／重訓']];
const item = 'flex min-h-11 w-full items-center px-3 text-left font-bold text-ink hover:bg-paper disabled:opacity-40';

/** 換週、換課表、課表名稱；不常用的收在「⋯」 */
export default function WeekHeader({ weekStart, onChangeWeek, draft, labels, newLabel = '', assignments, prevWeekSheet, onNew, onTemplate, onCopyPrevious, onDelete, onDiscard }) {
  const [menu, setMenu] = useState(false);
  const fit = useMenuFit(menu);
  const { rangeText, relativeTag } = formatWeekRangeLabel(weekStart);
  const { weekSheets, plan, setPlan, isNew, sheetId, dirty } = draft;
  const current = getWeekStartMonday();
  // 正在看的那一份要整個看得到，不要被右邊的「＋新課表」蓋住一半
  const tabsRef = useRef(null);
  useEffect(() => {
    const box = tabsRef.current;
    const on = box?.querySelector('[aria-pressed="true"]');
    if (!on) return;
    const over = on.getBoundingClientRect().right - box.getBoundingClientRect().right;
    const under = on.getBoundingClientRect().left - box.getBoundingClientRect().left;
    if (under < 0 || over > 0) box.scrollLeft += under < 0 ? under - 8 : Math.min(over + 8, under);
  }, [sheetId, isNew, weekStart, newLabel]);
  const run = (fn) => () => {
    setMenu(false);
    fn();
  };
  const tab = (on) => `flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-2.5 font-bold ${on ? 'border-track text-ink' : 'border-transparent text-muted hover:text-ink'}`;
  return (
    <section data-guide="week" className="no-print glass-sheet text-xs">
      <div className="track-lane-bar" />
      <div className="flex items-center gap-1 border-b border-line px-1.5 py-1">
        <button type="button" aria-label="上一週" onClick={() => onChangeWeek(shiftWeekStart(weekStart, -1))} className="icon-btn flex h-11 w-10 shrink-0 items-center justify-center text-ink"><ChevronLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1 text-center sm:flex-none sm:text-left">
          <h1 className="font-editorial-title text-lg font-bold leading-tight text-ink">{relativeTag || '週課表'}</h1>
          <p className="font-scoreboard text-sm font-semibold text-muted">{rangeText}</p>
        </div>
        <button type="button" aria-label="下一週" onClick={() => onChangeWeek(shiftWeekStart(weekStart, 1))} className="icon-btn flex h-11 w-10 shrink-0 items-center justify-center text-ink"><ChevronRight className="h-5 w-5" /></button>
        {weekStart !== current && <button type="button" onClick={() => onChangeWeek(current)} className="link-text min-h-10 shrink-0 px-2 font-bold text-track">回本週</button>}
      </div>
      <div className="flex items-stretch">
        <div ref={tabsRef} className="tab-bar no-scrollbar flex min-w-0 flex-1 overflow-x-auto px-1.5">
          {weekSheets.map((s) => (
            <button key={s.id} type="button" title={s.title} aria-pressed={s.id === sheetId} onClick={() => s.id !== sheetId && draft.openSheet(s)} className={tab(s.id === sheetId)}>
              {draft.draftOf(s.id) && <span className="rounded-xs bg-sand-tint whitespace-nowrap px-1 text-sand">未發布</span>}
              <span className="whitespace-nowrap text-left text-sm">{labels.get(s.id) || s.title}</span>
              <span className="inline-flex items-center gap-0.5 font-mono font-normal text-muted">{getAthleteIdsForSheet(assignments, s.id, weekStart).length} 人</span>
            </button>
          ))}
          {(isNew || draft.draftOf(null)) && <button type="button" aria-pressed={isNew} onClick={() => !isNew && draft.openNew()} className={tab(isNew)}><span className="rounded-xs bg-sand-tint whitespace-nowrap px-1 text-sand">未發布</span><span className="whitespace-nowrap text-left text-sm">{newLabel || '新課表'}</span></button>}
        </div>
        <button type="button" onClick={onNew} className="btn-sub flex min-h-11 shrink-0 items-center gap-1 border-l border-line px-3 font-bold text-track">＋新課表</button>
      </div>
      <div className="relative flex flex-wrap items-center gap-1.5 border-t border-line p-2 sm:flex-nowrap">
        <input type="text" aria-label="課表名稱" value={plan.title || ''} onChange={(e) => setPlan({ ...plan, title: e.target.value })} placeholder="課表名稱（可不填，會自動取）" className="h-10 min-w-0 flex-[1_0_100%] sm:max-w-md sm:flex-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink" />
        <button type="button" data-guide="undo" disabled={!draft.canUndo} onClick={draft.undo} className="ml-auto inline-flex sm:ml-0 h-10 shrink-0 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink disabled:opacity-40">復原</button>
        <button type="button" aria-label="更多" aria-expanded={menu} onClick={() => setMenu((v) => !v)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-line bg-surface text-ink"><MoreHorizontal className="h-4 w-4" /></button>
        {menu && (
          <>
            <button type="button" aria-label="關閉選單" onClick={() => setMenu(false)} className="fixed inset-0 z-30 cursor-default" />
            <div ref={fit.ref} style={fit.style} className="absolute right-2 top-full z-40 glass-menu w-64 divide-y divide-line">
              <button type="button" disabled={!prevWeekSheet} onClick={run(onCopyPrevious)} className={item}>{prevWeekSheet ? `複製上週《${prevWeekSheet.title}》` : '沒有上週課表可複製'}</button>
              <div>
                <p className="px-3 pt-2 text-muted">套用範本</p>
                {TEMPLATES.map(([id, label]) => <button key={id} type="button" onClick={run(() => onTemplate(id, label))} className={item}>{label}</button>)}
              </div>
              {dirty && <button type="button" onClick={run(onDiscard)} className={item}>{isNew ? '清空重來' : '放棄修改，回到已發布的'}</button>}
              {!isNew && <button type="button" onClick={run(onDelete)} className={`${item} !text-track`}>刪除這份課表</button>}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
