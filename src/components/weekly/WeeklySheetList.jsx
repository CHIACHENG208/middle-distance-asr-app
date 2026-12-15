import React from 'react';
import {
  FileText,
  GitFork,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { getAthleteIdsForSheet } from '../../utils/weeklySheetsEngine';

export default function WeeklySheetList({
  weekStart,
  weekSheets = [],
  assignments = [],
  athletes = [],
  activeSheetId,
  isCreatingNew = false,
  onSelectSheet,
  onCreateNewSheet,
  onDeleteSheet,
  onSplitAthlete,
}) {
  const athleteMap = new Map(athletes.map((a) => [a.id, a]));

  if (weekSheets.length === 0 && !isCreatingNew) {
    return (
      <div className="no-print field-sheet border-dashed p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-bold text-ink">本週（{weekStart}）尚未建立週課表</div>
          <div className="text-muted">
            請先在上方勾選要排課的選手（可按組別全選或自由複選），再點擊建立新課表。
          </div>
        </div>
        <button
          type="button"
          onClick={onCreateNewSheet}
          className="inline-flex items-center gap-1 px-3.5 h-9 rounded-xs bg-track hover:bg-track-dark text-white font-bold"
        >
          <Plus className="w-3.5 h-3.5" />
          建立本週第一份課表
        </button>
      </div>
    );
  }

  return (
    <section className="no-print space-y-2">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
          <FileText className="w-3.5 h-3.5 text-track" />
          <span>本週已建立課表清單（點擊切換同步編修，或將單人拆出獨立微調）</span>
        </div>
        {isCreatingNew && (
          <span className="px-2 py-0.5 rounded-xs bg-turf-tint text-turf border border-turf/35 text-[0.6875rem] font-bold">
            正在編輯：新建未發布草稿
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {weekSheets.map((sheet) => {
          const memberIds = getAthleteIdsForSheet(assignments, sheet.id, weekStart);
          const members = memberIds.map((id) => athleteMap.get(id)).filter(Boolean);
          const isActive = !isCreatingNew && activeSheetId === sheet.id;
          const canSplit = members.length > 1;

          return (
            <div
              key={sheet.id}
              onClick={() => onSelectSheet(sheet)}
              className={`cursor-pointer field-sheet p-3.5 transition space-y-2.5 ${
                isActive
                  ? 'bg-track-tint border-track ring-1 ring-track/40'
                  : 'hover:border-ink'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-1.5 py-0.5 rounded-xs bg-ink text-white font-mono text-[0.625rem] font-bold">
                      {sheet.targetPhase || 'SPP'}
                    </span>
                    <span className="text-xs font-bold text-ink truncate">
                      {sheet.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[0.6875rem] text-muted mt-1">
                    <Users className="w-3 h-3" />
                    <span>
                      綁定 <strong className="text-ink">{members.length}</strong> 位選手
                      {members.length > 1 ? '（修改本表將同步更新所有人）' : '（個人獨立課表）'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        `確定刪除週課表《${sheet.title}》嗎？（該表上的 ${members.length} 位選手將恢復為未排課狀態）`
                      )
                    ) {
                      onDeleteSheet(sheet.id);
                    }
                  }}
                  className="p-1.5 rounded-xs text-muted hover:text-track hover:bg-track-tint"
                  title="刪除此份週課表"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 綁定選手清單 ＋ 單人拆出微調鈕 */}
              <div
                className="flex flex-wrap gap-1.5 pt-1 border-t border-line"
                onClick={(e) => e.stopPropagation()}
              >
                {members.length === 0 ? (
                  <span className="text-[0.6875rem] text-muted">尚未指派任何選手</span>
                ) : (
                  members.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-surface border border-line text-[0.6875rem] font-bold text-ink"
                    >
                      <span>{m.name}</span>
                      {canSplit && (
                        <button
                          type="button"
                          onClick={() => onSplitAthlete(sheet.id, m.id)}
                          className="inline-flex items-center gap-0.5 ml-0.5 pl-1 border-l border-line text-[0.625rem] font-bold text-sand hover:text-track"
                          title={`將 ${m.name} 拆出為個人獨立課表微調（不影響其餘 ${members.length - 1} 人）`}
                        >
                          <GitFork className="w-3 h-3" />
                          拆出微調
                        </button>
                      )}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
