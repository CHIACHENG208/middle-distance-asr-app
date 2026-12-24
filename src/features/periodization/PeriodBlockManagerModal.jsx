import { useMemo, useState } from 'react';
import ModalPortal from '../../components/common/ModalPortal';
import { CalendarRange, Layers, Plus, Trash2, Users, X } from 'lucide-react';
import { addDaysToDateKey, getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';
import {
  BLOCK_GROUP_OPTIONS,
  CUSTOM_BLOCK_PHASES,
  WAVE_PATTERNS,
  buildContinueProgressTemplate,
  buildDualPeakSeasonTemplate,
  countWeeksBetweenMondays,
  normalizeCustomPeriodBlocks,
} from './customPeriodBlocks';

const INPUT_CLS =
  'mt-1 h-11 w-full rounded-xs border border-line bg-surface px-2 text-xs font-bold text-ink';

export default function PeriodBlockManagerModal({
  settings,
  weekStart = todayTaipei(),
  competitions = [],
  athletes = [],
  defaultGroupId = 'all',
  defaultAthleteIds = [],
  onClose,
  onSave,
}) {
  const [phaseMode, setPhaseMode] = useState(settings?.phaseMode === 'custom' ? 'custom' : 'auto');
  const [blocks, setBlocks] = useState(() =>
    normalizeCustomPeriodBlocks(settings?.customBlocks || [])
  );

  // 接續既有進度產生器參數
  const [contPhase, setContPhase] = useState('GPP');
  const [completedWeeks, setCompletedWeeks] = useState(5);
  const [remainingWeeks, setRemainingWeeks] = useState(3);
  const [templateGroup, setTemplateGroup] = useState(defaultGroupId || 'all');
  const [applyToSelectedAthletes, setApplyToSelectedAthletes] = useState(
    Array.isArray(defaultAthleteIds) && defaultAthleteIds.length > 0
  );

  const selectedAthleteIds = useMemo(
    () => (Array.isArray(defaultAthleteIds) ? defaultAthleteIds.map(String).filter(Boolean) : []),
    [defaultAthleteIds]
  );
  const athleteNameMap = useMemo(
    () => new Map((Array.isArray(athletes) ? athletes : []).map((a) => [String(a.id), a.name])),
    [athletes]
  );

  const formatTargetLabel = (b) => {
    const ids = Array.isArray(b.athleteIds) ? b.athleteIds : [];
    if (ids.length > 0) {
      const names = ids.map((id) => athleteNameMap.get(String(id)) || '選手').slice(0, 3);
      return `${ids.length} 人：${names.join('、')}${ids.length > 3 ? '…' : ''}`;
    }
    return BLOCK_GROUP_OPTIONS.find((g) => g.id === b.groupId)?.label || '全隊';
  };

  const targetAthleteIdsForNew = applyToSelectedAthletes ? selectedAthleteIds : [];
  const targetGroupForNew = applyToSelectedAthletes ? 'all' : templateGroup;

  const replaceMatchingScopeBlocks = (prev, generated) => {
    const sig = [...targetAthleteIdsForNew].sort().join(',');
    const kept = prev.filter((b) => {
      const bSig = [...(b.athleteIds || [])].sort().join(',');
      if (sig) return bSig !== sig;
      return bSig !== '' || b.groupId !== targetGroupForNew;
    });
    return normalizeCustomPeriodBlocks([...kept, ...generated]);
  };

  const handleApplyContinue = () => {
    const generated = buildContinueProgressTemplate({
      currentWeekStart: weekStart,
      currentPhase: contPhase,
      completedWeeks,
      remainingWeeks,
      groupId: targetGroupForNew,
      athleteIds: targetAthleteIdsForNew,
    });
    setBlocks((prev) => replaceMatchingScopeBlocks(prev, generated));
    setPhaseMode('custom');
  };

  const handleApplyDualPeak = () => {
    const generated = buildDualPeakSeasonTemplate({
      anchorWeekStart: weekStart,
      competitions,
      groupId: targetGroupForNew,
      athleteIds: targetAthleteIdsForNew,
    });
    setBlocks((prev) => replaceMatchingScopeBlocks(prev, generated));
    setPhaseMode('custom');
  };

  const handleAddBlock = () => {
    const last = blocks[blocks.length - 1];
    const startMon = last
      ? addDaysToDateKey(getMondayDateKey(last.endDate), 7)
      : getMondayDateKey(weekStart);
    const nextBlock = {
      id: `pblk-${Date.now().toString(36)}`,
      groupId: targetGroupForNew,
      athleteIds: targetAthleteIdsForNew,
      phase: 'SPP',
      label: '專項準備',
      startDate: startMon,
      endDate: addDaysToDateKey(startMon, 4 * 7 - 1),
      wavePattern: '3:1',
      note: '',
    };
    setBlocks((prev) => [...prev, nextBlock]);
    setPhaseMode('custom');
  };

  const handlePatchBlock = (id, patch) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const merged = { ...b, ...patch };
        if (merged.endDate < merged.startDate) {
          merged.endDate = addDaysToDateKey(merged.startDate, 6);
        }
        return merged;
      })
    );
  };

  const handleDeleteBlock = (id) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleSave = () => {
    const normalized = normalizeCustomPeriodBlocks(blocks);
    onSave({
      phaseMode: normalized.length === 0 && phaseMode === 'custom' ? 'auto' : phaseMode,
      customBlocks: normalized,
    });
  };

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="安排訓練階段"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-3 sm:p-5"
      >
        <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xs border-2 border-ink bg-paper text-sm text-ink shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-track" />
            <div>
              <h2 className="text-sm font-extrabold text-ink">
                安排訓練階段
              </h2>
              <p className="text-xs text-muted">同一天有好幾段時，先看指定的選手，再看組別，最後才是全隊。</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xs border border-line bg-paper text-ink hover:bg-subtle"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {selectedAthleteIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-track/45 bg-track-tint px-3.5 py-2.5">
              <div className="flex items-center gap-2 font-bold text-ink">
                <Users className="h-4 w-4 shrink-0 text-track" />
                <span>
                  你選了 <strong className="text-track">{selectedAthleteIds.length} 人</strong>（
                  {selectedAthleteIds
                    .slice(0, 4)
                    .map((id) => athleteNameMap.get(id) || '選手')
                    .join('、')}
                  {selectedAthleteIds.length > 4 ? '…' : ''}）
                </span>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-ink">
                <input
                  type="checkbox"
                  checked={applyToSelectedAthletes}
                  onChange={(e) => setApplyToSelectedAthletes(e.target.checked)}
                  className="accent-track"
                />
                <span>只排給這 {selectedAthleteIds.length} 人</span>
              </label>
            </div>
          )}

          {/* 模式切換 */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPhaseMode('custom')}
              className={`rounded-xs border p-3 text-left transition ${
                phaseMode === 'custom'
                  ? 'border-track bg-track-tint text-ink ring-1 ring-track'
                  : 'border-line bg-surface text-ink hover:bg-subtle'
              }`}
            >
              <div className="flex items-center justify-between font-extrabold">
                <span>自己排</span>
                {phaseMode === 'custom' && (
                  <span className="rounded-xs bg-track px-1.5 py-0.5 text-[0.625rem] text-white">
                    使用中
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">
                照下面的清單走，系統不會改。
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPhaseMode('auto')}
              className={`rounded-xs border p-3 text-left transition ${
                phaseMode === 'auto'
                  ? 'border-ink bg-subtle text-ink ring-1 ring-ink'
                  : 'border-line bg-surface text-ink hover:bg-subtle'
              }`}
            >
              <div className="flex items-center justify-between font-extrabold">
                <span>照比賽日期自動排</span>
                {phaseMode === 'auto' && (
                  <span className="rounded-xs bg-ink px-1.5 py-0.5 text-[0.625rem] text-white">
                    使用中
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">
                從每個人的 A 級比賽往回推。B 級比賽只在前 2–3 天減量。
              </p>
            </button>
          </div>

          {/* 快速套用區 */}
          <section className="space-y-3 rounded-xs border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-ink">
                先產生一份再改
              </div>
              {!applyToSelectedAthletes && (
                <label className="flex items-center gap-1.5 font-bold text-muted">
                  給誰
                  <select
                    value={templateGroup}
                    onChange={(e) => setTemplateGroup(e.target.value)}
                    className="h-11 rounded-xs border border-line bg-paper px-2 font-bold text-ink"
                  >
                    {BLOCK_GROUP_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-xs border border-line bg-paper p-3">
                <div className="font-bold text-ink">接著現在的進度</div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs font-bold text-muted">
                    現在是
                    <select
                      aria-label="現在的階段"
                      value={contPhase}
                      onChange={(e) => setContPhase(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {CUSTOM_BLOCK_PHASES.slice(0, 3).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-bold text-muted">
                    練了幾週
                    <input
                      type="number"
                      aria-label="已完成幾週"
                      min={0}
                      max={24}
                      value={completedWeeks}
                      onChange={(e) => setCompletedWeeks(Number(e.target.value))}
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </label>
                  <label className="text-xs font-bold text-muted">
                    還要幾週
                    <input
                      type="number"
                      aria-label="還剩幾週"
                      min={1}
                      max={24}
                      value={remainingWeeks}
                      onChange={(e) => setRemainingWeeks(Number(e.target.value))}
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleApplyContinue}
                  className="min-h-11 w-full rounded-xs bg-ink px-3 font-bold text-white hover:opacity-90"
                >
                  從本週（第 {Math.max(0, Number(completedWeeks) || 0) + 1}/
                  {Math.max(0, Number(completedWeeks) || 0) + Math.max(1, Number(remainingWeeks) || 1)} 週）往後排
                </button>
              </div>

              <div className="flex flex-col justify-between space-y-2 rounded-xs border border-line bg-paper p-3">
                <div>
                  <div className="font-bold text-ink">
                    同一季有兩場大比賽
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    例如市中運到全中運。中間休 1 週，接著練專項再減量，不重頭打基礎。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleApplyDualPeak}
                  className="min-h-11 w-full rounded-xs border border-track bg-track-tint px-3 font-bold text-track hover:opacity-90"
                >
                  照兩場比賽排
                </button>
              </div>
            </div>
          </section>

          {/* 區塊明細編輯表 */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-extrabold text-ink">
                <CalendarRange className="h-3.5 w-3.5 text-track" />
                <span>訓練階段（{blocks.length} 段）</span>
              </h3>
              <button
                type="button"
                onClick={handleAddBlock}
                className="inline-flex min-h-11 items-center gap-1 rounded-xs border border-ink bg-surface px-2.5 font-bold text-ink hover:bg-subtle"
              >
                <Plus className="h-3.5 w-3.5" />
                加一段
              </button>
            </div>

            {blocks.length === 0 ? (
              <div className="rounded-xs border border-dashed border-line bg-surface p-5 text-center text-muted">
                還沒有排。用上面兩個按鈕先產生一份，或按「加一段」。
              </div>
            ) : (
              <div className="space-y-2">
                {blocks.map((b) => {
                  const weeksCount = countWeeksBetweenMondays(b.startDate, b.endDate);
                  const hasSpecificAthletes = Array.isArray(b.athleteIds) && b.athleteIds.length > 0;
                  return (
                    <div
                      key={b.id}
                      className={`grid grid-cols-1 gap-2 rounded-xs border p-2.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end ${
                        hasSpecificAthletes
                          ? 'border-track/45 bg-track-tint/35'
                          : 'border-line bg-surface'
                      }`}
                    >
                      {/* 30 週是起始值：一個階段超過大半年，多半是年份打錯，週數和建議量會跟著錯 */}
                      {weeksCount > 30 && <p role="alert" className="rounded-xs bg-sand-tint px-3 py-2 text-sm font-bold text-ink sm:col-span-2 lg:col-span-12">這段有 {weeksCount} 週，請看一下開始日期的年份對不對。週數錯了，建議的訓練量也會跟著錯。</p>}
                      <div className="min-w-0 lg:col-span-2 text-xs font-bold text-muted">
                        給誰
                        {hasSpecificAthletes ? (
                          <div className="mt-1 flex h-11 items-center justify-between gap-1 rounded-xs border border-track/40 bg-surface px-2 text-xs font-bold text-track">
                            <span className="truncate" title={formatTargetLabel(b)}>
                              {formatTargetLabel(b)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePatchBlock(b.id, { athleteIds: [] })}
                              aria-label="改成整組或全隊"
                              className="shrink-0 text-muted hover:text-ink"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <select
                            value={b.groupId}
                            onChange={(e) => handlePatchBlock(b.id, { groupId: e.target.value })}
                            className={INPUT_CLS}
                          >
                            {BLOCK_GROUP_OPTIONS.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <label className="min-w-0 lg:col-span-2 text-xs font-bold text-muted">
                        階段
                        <select
                          value={b.phase}
                          onChange={(e) => {
                            const nextPhase = e.target.value;
                            const spec = CUSTOM_BLOCK_PHASES.find((p) => p.id === nextPhase);
                            handlePatchBlock(b.id, {
                              phase: nextPhase,
                              label: spec?.shortLabel || nextPhase,
                            });
                          }}
                          className={INPUT_CLS}
                        >
                          {CUSTOM_BLOCK_PHASES.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="min-w-0 lg:col-span-2 text-xs font-bold text-muted">
                        名稱
                        <input
                          type="text"
                          value={b.label}
                          onChange={(e) => handlePatchBlock(b.id, { label: e.target.value })}
                          className={INPUT_CLS}
                        />
                      </label>

                      <label className="min-w-0 lg:col-span-2 text-xs font-bold text-muted">
                        開始日
                        <input
                          type="date"
                          value={b.startDate}
                          onChange={(e) => handlePatchBlock(b.id, { startDate: e.target.value })}
                          className={`${INPUT_CLS} font-mono`}
                        />
                      </label>

                      <label className="min-w-0 lg:col-span-2 text-xs font-bold text-muted">
                        結束日（{weeksCount} 週）
                        <input
                          type="date"
                          value={b.endDate}
                          onChange={(e) => handlePatchBlock(b.id, { endDate: e.target.value })}
                          className={`${INPUT_CLS} font-mono`}
                        />
                      </label>

                      <div className="flex min-w-0 items-end gap-1.5 lg:col-span-2">
                        <label className="min-w-0 flex-1 text-xs font-bold text-muted">
                          加減量
                          <select
                            value={b.wavePattern}
                            onChange={(e) => handlePatchBlock(b.id, { wavePattern: e.target.value })}
                            className={INPUT_CLS}
                          >
                            {Object.values(WAVE_PATTERNS).map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.id === 'flat' ? '每週一樣' : `練 ${w.id[0]} 週減 1 週`}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleDeleteBlock(b.id)}
                          aria-label={`刪除 ${b.label}`}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xs border border-line bg-paper text-muted hover:border-track hover:text-track"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-line bg-surface px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xs border border-line bg-paper px-4 font-bold text-ink hover:bg-subtle"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-11 rounded-xs bg-track px-5 font-bold text-white hover:bg-track-dark"
          >
            儲存
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
}
