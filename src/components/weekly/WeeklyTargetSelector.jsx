import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Square,
  Users,
} from 'lucide-react';
import { GROUP_BADGE_LIGHT } from '../../data/defaultGroups';
import {
  formatWeekRangeLabel,
  getAssignmentsForWeek,
  getWeekStartMonday,
  shiftWeekStart,
} from '../../utils/weeklySheetsEngine';

export default function WeeklyTargetSelector({
  weekStart,
  onChangeWeekStart,
  trainingGroups = [],
  athletes = [],
  weekSheets = [],
  assignments = [],
  activeSheetId,
  selectedAthleteIds = [],
  onChangeSelectedAthleteIds,
  onCreateNewSheet,
  onOpenNewAthlete,
}) {
  const { rangeText, relativeTag } = useMemo(
    () => formatWeekRangeLabel(weekStart),
    [weekStart]
  );

  const curWeekMon = getWeekStartMonday();
  const prevWeekMon = shiftWeekStart(curWeekMon, -1);
  const nextWeekMon = shiftWeekStart(curWeekMon, 1);

  const weekAssignMap = useMemo(
    () => getAssignmentsForWeek(assignments, weekStart),
    [assignments, weekStart]
  );

  const sheetTitleMap = useMemo(
    () => new Map(weekSheets.map((s) => [s.id, s.title])),
    [weekSheets]
  );

  const groupMap = useMemo(
    () => new Map(trainingGroups.map((g) => [g.id, g])),
    [trainingGroups]
  );

  const selectedSet = useMemo(() => new Set(selectedAthleteIds), [selectedAthleteIds]);

  const assignedCount = useMemo(
    () => athletes.filter((a) => weekAssignMap.has(a.id)).length,
    [athletes, weekAssignMap]
  );
  const unassignedAthletes = useMemo(
    () => athletes.filter((a) => !weekAssignMap.has(a.id)),
    [athletes, weekAssignMap]
  );

  const toggleAthlete = (id) => {
    if (selectedSet.has(id)) {
      onChangeSelectedAthleteIds(selectedAthleteIds.filter((x) => x !== id));
    } else {
      onChangeSelectedAthleteIds([...selectedAthleteIds, id]);
    }
  };

  const toggleGroupAll = (groupId) => {
    const memberIds = athletes
      .filter((a) => (a.groupId || 'distance') === groupId)
      .map((a) => a.id);
    if (memberIds.length === 0) return;
    const allSelected = memberIds.every((id) => selectedSet.has(id));
    if (allSelected) {
      onChangeSelectedAthleteIds(selectedAthleteIds.filter((id) => !memberIds.includes(id)));
    } else {
      onChangeSelectedAthleteIds(Array.from(new Set([...selectedAthleteIds, ...memberIds])));
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [sexFilter, setSexFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');

  const availableGrades = useMemo(() => {
    const order = ['國一', '國二', '國三', '高一', '高二', '高三', '公開'];
    const found = new Set(athletes.map((a) => a.grade).filter(Boolean));
    return order.filter((g) => found.has(g)).concat([...found].filter((g) => !order.includes(g)));
  }, [athletes]);

  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return athletes
      .filter((a) => {
        if (groupFilter !== 'all' && (a.groupId || 'distance') !== groupFilter) return false;
        if (gradeFilter !== 'all' && (a.grade || '') !== gradeFilter) return false;
        if (sexFilter !== 'all' && (a.sex || 'male') !== sexFilter) return false;
        if (!q) return true;
        return (
          String(a.name || '').toLowerCase().includes(q) ||
          String(a.classSeat || '').toLowerCase().includes(q) ||
          String(a.mainEvent || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.classSeat || a.name).localeCompare(String(b.classSeat || b.name)));
  }, [athletes, groupFilter, gradeFilter, sexFilter, searchQuery]);

  const toggleFilteredAll = () => {
    const ids = filteredAthletes.map((a) => a.id);
    if (ids.length === 0) return;
    const allChecked = ids.every((id) => selectedSet.has(id));
    if (allChecked) {
      onChangeSelectedAthleteIds(selectedAthleteIds.filter((id) => !ids.includes(id)));
    } else {
      onChangeSelectedAthleteIds(Array.from(new Set([...selectedAthleteIds, ...ids])));
    }
  };

  const selectUnassignedOnly = () => {
    onChangeSelectedAthleteIds(unassignedAthletes.map((a) => a.id));
  };

  return (
    <section className="no-print field-sheet overflow-hidden">
      {/* 頂部常駐列：步驟一標題 ＋ 週次切換 ＋ 全隊排課總覽條 ＋ 建立新課表 */}
      <div className="px-4 sm:px-5 py-3.5 bg-ink text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-xs bg-track font-mono text-xs font-extrabold">
            1
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-editorial-title text-sm sm:text-base font-bold">
                選擇週次與排課對象
              </h2>
              {relativeTag && (
                <span className="px-2 py-0.5 rounded-xs bg-white/15 border border-white/25 font-mono text-[0.6875rem] font-bold text-split">
                  {relativeTag}
                </span>
              )}
            </div>
            <p className="font-mono text-[0.6875rem] text-white/70 num-precision mt-0.5">
              週期區間：{rangeText}（週一 {weekStart}）
            </p>
          </div>
        </div>

        {/* 週次快速切換器 */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="inline-flex items-center rounded-xs bg-white/10 border border-white/15 p-0.5">
            <button
              type="button"
              onClick={() => onChangeWeekStart(shiftWeekStart(weekStart, -1))}
              className="p-1.5 rounded-xs hover:bg-white/15 text-white/80"
              title="往前一週"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {[
              { id: prevWeekMon, label: '上週' },
              { id: curWeekMon, label: '本週' },
              { id: nextWeekMon, label: '下週' },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => onChangeWeekStart(btn.id)}
                className={`px-2.5 py-1 rounded-xs font-bold transition ${
                  weekStart === btn.id
                    ? 'bg-track text-white'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onChangeWeekStart(shiftWeekStart(weekStart, 1))}
              className="p-1.5 rounded-xs hover:bg-white/15 text-white/80"
              title="往後一週"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onCreateNewSheet}
            className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            建立新課表
          </button>
        </div>
      </div>

      {/* 本週排課狀態總覽條 ＋ 組別一鍵全選捷徑 */}
      <div className="px-4 sm:px-5 py-3 bg-paper border-b border-line flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 num-precision">
          <span className="inline-flex items-center gap-1.5 font-bold text-ink">
            <Calendar className="w-3.5 h-3.5 text-track" />
            本週總覽：
          </span>
          <span className="px-2 py-0.5 rounded-xs bg-surface border border-line font-mono font-bold text-ink">
            已建立 {weekSheets.length} 份課表
          </span>
          <span className="px-2 py-0.5 rounded-xs bg-turf-tint border border-turf/35 font-mono font-bold text-turf">
            已排 {assignedCount} 人
          </span>
          <span
            className={`px-2 py-0.5 rounded-xs border font-mono font-bold ${
              unassignedAthletes.length > 0
                ? 'bg-sand-tint border-sand/40 text-sand'
                : 'bg-subtle border-line text-muted'
            }`}
          >
            未排 {unassignedAthletes.length} 人
          </span>
        </div>

        {/* 組別一鍵快選捷徑 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[0.6875rem] font-bold text-muted mr-0.5">快選對象：</span>
          {trainingGroups.map((g) => {
            const members = athletes.filter((a) => (a.groupId || 'distance') === g.id);
            if (members.length === 0) return null;
            const allPicked = members.every((m) => selectedSet.has(m.id));
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => toggleGroupAll(g.id)}
                className={`px-2.5 py-1 rounded-xs border text-[0.6875rem] font-bold transition ${
                  allPicked
                    ? 'bg-track text-white border-track'
                    : 'bg-surface text-ink border-line hover:bg-subtle'
                }`}
              >
                {g.name} ({members.length})
              </button>
            );
          })}
          {unassignedAthletes.length > 0 && (
            <button
              type="button"
              onClick={selectUnassignedOnly}
              className="px-2.5 py-1 rounded-xs border border-sand/45 bg-sand-tint hover:bg-sand-tint/80 text-sand text-[0.6875rem] font-bold"
            >
              僅勾未排 ({unassignedAthletes.length})
            </button>
          )}
          {selectedAthleteIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSelectedAthleteIds([])}
              className="px-2 py-1 rounded-xs text-[0.6875rem] font-bold text-muted hover:text-track"
            >
              清空勾選
            </button>
          )}
        </div>
      </div>

      {/* 全隊選手多選清單（49人分組／年級／性別／座號篩選） */}
      <div className="p-4 sm:p-5 space-y-3 bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-ink">
            <Users className="w-3.5 h-3.5 text-track" />
            <span>
              勾選本次要編排的對象（已勾選{' '}
              <strong className="text-track">{selectedAthleteIds.length}</strong> /{' '}
              {athletes.length} 人，顯示 {filteredAthletes.length} 人）
            </span>
          </div>
          <div className="flex items-center gap-2">
            {filteredAthletes.length > 0 && (
              <button
                type="button"
                onClick={toggleFilteredAll}
                className="px-2.5 py-1 rounded-xs bg-paper hover:bg-subtle border border-line text-ink text-[0.6875rem] font-bold"
              >
                {filteredAthletes.every((a) => selectedSet.has(a.id))
                  ? `取消勾選篩選 (${filteredAthletes.length})`
                  : `全選目前篩選 (${filteredAthletes.length})`}
              </button>
            )}
            {onOpenNewAthlete && (
              <button
                type="button"
                onClick={onOpenNewAthlete}
                className="text-[0.6875rem] font-bold text-track hover:underline"
              >
                + 新增選手
              </button>
            )}
          </div>
        </div>

        {/* 搜尋＋年級＋性別＋組別篩選列 */}
        <div className="flex flex-wrap items-center gap-2 bg-paper p-2.5 rounded-xs border border-line">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋姓名、座號或主項..."
              className="w-full h-8 pl-8 pr-2.5 rounded-xs border border-line bg-surface text-xs text-ink outline-none focus:border-track"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className={`px-2 py-1 rounded-xs text-[0.6875rem] font-bold border ${
                groupFilter === 'all' ? 'bg-ink text-white border-ink' : 'bg-surface text-muted border-line'
              }`}
            >
              全組
            </button>
            {trainingGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`px-2 py-1 rounded-xs text-[0.6875rem] font-bold border ${
                  groupFilter === g.id ? 'bg-track text-white border-track' : 'bg-surface text-ink border-line'
                }`}
              >
                {g.short_name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setGradeFilter('all')}
              className={`px-2 py-1 rounded-xs text-[0.6875rem] font-bold border ${
                gradeFilter === 'all' ? 'bg-ink text-white border-ink' : 'bg-surface text-muted border-line'
              }`}
            >
              全年級
            </button>
            {availableGrades.map((gr) => (
              <button
                key={gr}
                type="button"
                onClick={() => setGradeFilter(gr)}
                className={`px-2 py-1 rounded-xs text-[0.6875rem] font-bold border ${
                  gradeFilter === gr ? 'bg-ink text-white border-ink' : 'bg-surface text-ink border-line'
                }`}
              >
                {gr}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xs bg-surface border border-line p-0.5 text-[0.6875rem] font-bold">
            {[
              { id: 'all', label: '男女' },
              { id: 'male', label: '男' },
              { id: 'female', label: '女' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSexFilter(s.id)}
                className={`px-2 py-0.5 rounded-xs ${
                  sexFilter === s.id ? 'bg-ink text-white' : 'text-muted'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 max-h-80 overflow-y-auto pr-0.5">
          {filteredAthletes.map((ath) => {
            const isChecked = selectedSet.has(ath.id);
            const assignedSheetId = weekAssignMap.get(ath.id) || null;
            const assignedTitle = assignedSheetId ? sheetTitleMap.get(assignedSheetId) : null;
            const isOtherSheetConflict =
              isChecked && Boolean(assignedSheetId) && assignedSheetId !== activeSheetId;
            const isSameActiveSheet =
              Boolean(assignedSheetId) && assignedSheetId === activeSheetId;
            const grp = groupMap.get(ath.groupId || 'distance');
            const grpBadgeCls = GROUP_BADGE_LIGHT[grp?.color] || GROUP_BADGE_LIGHT.blue;

            return (
              <button
                key={ath.id}
                type="button"
                onClick={() => toggleAthlete(ath.id)}
                className={`flex items-start gap-2.5 p-2.5 rounded-xs border text-left transition ${
                  isOtherSheetConflict
                    ? 'bg-sand-tint border-sand ring-1 ring-sand/40'
                    : isChecked
                      ? 'bg-track-tint border-track ring-1 ring-track/35'
                      : 'bg-surface border-line hover:bg-paper'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {isChecked ? (
                    <CheckSquare className="w-4 h-4 text-track" />
                  ) : (
                    <Square className="w-4 h-4 text-muted" />
                  )}
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-ink">{ath.name}</span>
                    {ath.grade && (
                      <span className="text-[0.625rem] font-semibold text-muted">{ath.grade}</span>
                    )}
                    <span className={`text-[0.625rem] px-1.5 py-0 rounded-xs border font-bold ${grpBadgeCls}`}>
                      {grp?.short_name || '中長跑'}
                    </span>
                  </div>

                  {/* 狀態標籤：未排課（沙坑赭金） vs 已排（草綠） */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {!assignedSheetId ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-xs bg-sand-tint text-sand border border-sand/35 text-[0.625rem] font-bold">
                        未排課
                      </span>
                    ) : isSameActiveSheet ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-xs bg-turf-tint text-turf border border-turf/35 text-[0.625rem] font-bold truncate max-w-full">
                        已排：{assignedTitle}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs border text-[0.625rem] font-bold truncate max-w-full ${
                          isOtherSheetConflict
                            ? 'bg-sand text-white border-sand'
                            : 'bg-turf-tint text-turf border-turf/35'
                        }`}
                      >
                        {isOtherSheetConflict && <AlertTriangle className="w-3 h-3 shrink-0" />}
                        已排：{assignedTitle}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
