import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Columns3,
  LayoutDashboard,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Watch,
  X,
} from 'lucide-react';
import {
  DEFAULT_APP_CONFIG,
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_VISIBLE_WORKOUT_COLUMNS,
} from '../utils/storage';

const WORKOUT_COLUMN_OPTIONS = [
  { id: 'code', label: '編號 / 分類標籤' },
  { id: 'name', label: '課表名稱' },
  { id: 'structure', label: '組數結構' },
  { id: 'intensity', label: '強度 (%MAS / %ASR / %RM)' },
  { id: 't200', label: '200m 秒數' },
  { id: 't400', label: '400m 秒數' },
  { id: 'km', label: '每公里配速' },
  { id: 'exercises', label: '動作明細預覽（跳部/重訓）' },
  { id: 'recovery', label: '恢復建議' },
  { id: 'copy', label: 'LINE 複製 / 週課表指派鈕' },
];

const ACTIVITY_TYPE_OPTIONS = [
  { id: 'Run', label: 'Run（路跑/操場跑）' },
  { id: 'Track', label: 'Track（田徑場模式）' },
  { id: 'WeightTraining', label: 'WeightTraining（重量訓練）' },
  { id: 'Workout', label: 'Workout（一般體能/增強式）' },
  { id: 'VirtualRun', label: 'VirtualRun（跑步機/室內跑）' },
  { id: 'TrailRun', label: 'TrailRun（越野/山坡跑）' },
  { id: 'Other', label: 'Other（其他自訂活動）' },
];

const GROUP_LAYOUT_TEMPLATES = {
  distance: {
    label: '中長跑範本',
    desc: 'PMC 趨勢與個人 HRV 優先，開啟 200m / 400m / 每公里配速欄',
    visibleWorkoutColumns: [
      'code',
      'name',
      'structure',
      'intensity',
      't200',
      't400',
      'km',
      'recovery',
      'copy',
    ],
    widgetOrder: [
      'athlete_strip',
      'readiness_banner',
      'pmc_chart',
      'hrv_personal_band',
      'watch_sync_audit',
      'specialty_metrics',
      'quick_assign',
    ],
  },
  jumps: {
    label: '跳部 / 重訓範本',
    desc: '1RM / LSS / DOMS 專項指標置頂，隱藏 200m / 400m 改開動作明細與 %RM',
    visibleWorkoutColumns: [
      'code',
      'name',
      'structure',
      'intensity',
      'exercises',
      'recovery',
      'copy',
    ],
    widgetOrder: [
      'athlete_strip',
      'readiness_banner',
      'specialty_metrics',
      'hrv_personal_band',
      'watch_sync_audit',
      'quick_assign',
      'pmc_chart',
    ],
  },
  sprint: {
    label: '短跑速度範本',
    desc: 'CNS / GCT / 30m 飛躍指標置頂，保留 200m 與動作明細雙軌欄位',
    visibleWorkoutColumns: [
      'code',
      'name',
      'structure',
      'intensity',
      't200',
      'exercises',
      'recovery',
      'copy',
    ],
    widgetOrder: [
      'athlete_strip',
      'readiness_banner',
      'specialty_metrics',
      'watch_sync_audit',
      'hrv_personal_band',
      'quick_assign',
      'pmc_chart',
    ],
  },
};

export default function LayoutStudioDrawer({
  open,
  onClose,
  appConfig,
  onUpdateConfig,
}) {
  if (!open) return null;

  const layout = appConfig?.coach_ui_layout || DEFAULT_APP_CONFIG.coach_ui_layout;
  const thresholds = appConfig?.thresholds || DEFAULT_APP_CONFIG.thresholds;
  const syncRules = appConfig?.watch_sync_rules || DEFAULT_APP_CONFIG.watch_sync_rules;
  const widgets = Array.isArray(layout.dashboardWidgets)
    ? [...layout.dashboardWidgets].sort((a, b) => a.order - b.order)
    : DEFAULT_DASHBOARD_WIDGETS;

  const patchLayout = (partial) => {
    onUpdateConfig({
      coach_ui_layout: {
        ...layout,
        ...partial,
      },
    });
  };

  const patchThresholds = (partial) => {
    onUpdateConfig({
      thresholds: {
        ...thresholds,
        ...partial,
      },
    });
  };

  const patchSyncRules = (partial) => {
    onUpdateConfig({
      watch_sync_rules: {
        ...syncRules,
        ...partial,
      },
    });
  };

  const toggleColumn = (colId) => {
    const current = Array.isArray(layout.visibleWorkoutColumns)
      ? layout.visibleWorkoutColumns
      : DEFAULT_VISIBLE_WORKOUT_COLUMNS;
    if (colId === 'name') return; // 課表名稱固定保留避免空白列
    const next = current.includes(colId)
      ? current.filter((c) => c !== colId)
      : [...current, colId];
    patchLayout({ visibleWorkoutColumns: next });
  };

  const toggleWidget = (widgetId) => {
    const next = widgets.map((w) =>
      w.id === widgetId ? { ...w, enabled: !w.enabled } : w
    );
    patchLayout({ dashboardWidgets: next });
  };

  const moveWidget = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= widgets.length) return;
    const copy = widgets.map((w) => ({ ...w }));
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;
    const reindexed = copy.map((w, idx) => ({ ...w, order: idx + 1 }));
    patchLayout({ dashboardWidgets: reindexed });
  };

  const applyGroupTemplate = (tplKey) => {
    const tpl = GROUP_LAYOUT_TEMPLATES[tplKey];
    if (!tpl) return;
    const reordered = tpl.widgetOrder.map((id, idx) => {
      const existing =
        widgets.find((w) => w.id === id) ||
        DEFAULT_DASHBOARD_WIDGETS.find((w) => w.id === id);
      return {
        ...existing,
        enabled: true,
        order: idx + 1,
      };
    });
    patchLayout({
      workoutViewMode: 'table',
      visibleWorkoutColumns: [...tpl.visibleWorkoutColumns],
      dashboardWidgets: reordered,
    });
  };

  const toggleActivityType = (typeId) => {
    const current = Array.isArray(syncRules.allowed_activity_types)
      ? syncRules.allowed_activity_types
      : ['Run'];
    const next = current.includes(typeId)
      ? current.length > 1
        ? current.filter((t) => t !== typeId)
        : current
      : [...current, typeId];
    patchSyncRules({ allowed_activity_types: next });
  };

  const resetStudioDefaults = () => {
    onUpdateConfig({
      coach_ui_layout: DEFAULT_APP_CONFIG.coach_ui_layout,
      thresholds: DEFAULT_APP_CONFIG.thresholds,
      watch_sync_rules: DEFAULT_APP_CONFIG.watch_sync_rules,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm sm:text-base font-extrabold">自訂教練工作區 (Layout Studio)</h2>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              即時預覽生效 · 自動儲存至 Supabase 雲端與本機
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={resetStudioDefaults}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200"
              title="還原預設版面與門檻"
            >
              <RotateCcw className="w-3 h-3" />
              重置
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              aria-label="關閉自訂工作區"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* 快速切換組別預設工作區範本 */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800 dark:text-slate-100">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>一鍵套用專項組別工作區範本</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(GROUP_LAYOUT_TEMPLATES).map(([key, tpl]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyGroupTemplate(key)}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-blue-500 hover:bg-blue-50/60 text-left transition"
                >
                  <div className="font-extrabold text-slate-900 dark:text-white">{tpl.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {tpl.desc}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 1. 版面與空間比例 */}
          <section className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="font-extrabold text-slate-800 dark:text-slate-100">
              1. 版面與空間比例控制
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                左側導覽與選手選單寬度
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'expanded', label: '寬版 (256px)' },
                  { id: 'narrow', label: '窄版 (200px)' },
                  { id: 'collapsed', label: '僅圖示 (64px)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchLayout({ sidebarMode: opt.id })}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition ${
                      layout.sidebarMode === opt.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                頂部選手核心狀態條
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'full', label: '完整儀表' },
                  { id: 'compact', label: '單行精簡' },
                  { id: 'hidden', label: '隱藏釋放空間' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchLayout({ headerDensity: opt.id })}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition ${
                      layout.headerDensity === opt.id
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                主畫面與表格留白密度
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'ultra_compact', label: '超緊湊' },
                  { id: 'compact', label: '標準高密度' },
                  { id: 'comfortable', label: '舒適寬鬆' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchLayout({ tableDensity: opt.id })}
                    className={`py-1.5 px-2 rounded-lg font-bold border transition ${
                      layout.tableDensity === opt.id
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 2. 儀表板元件積木化 */}
          <section className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="font-extrabold text-slate-800 dark:text-slate-100">
              2. 工作區儀表板元件（勾選顯示 ＋ 上下排序）
            </div>
            <div className="space-y-1.5">
              {widgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60"
                >
                  <button
                    type="button"
                    onClick={() => toggleWidget(w.id)}
                    className="flex items-center gap-2 text-left font-bold text-slate-800 dark:text-slate-200"
                  >
                    {w.enabled ? (
                      <CheckSquare className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={w.enabled ? '' : 'line-through text-slate-400'}>
                      {idx + 1}. {w.label}
                    </span>
                  </button>
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveWidget(idx, -1)}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="上移"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === widgets.length - 1}
                      onClick={() => moveWidget(idx, 1)}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="下移"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. 課表列表視圖與欄位自訂 */}
          <section className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800 dark:text-slate-100">
              <Columns3 className="w-3.5 h-3.5 text-blue-600" />
              <span>3. 課表列表視圖與顯示欄位</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => patchLayout({ workoutViewMode: 'table' })}
                className={`py-1.5 px-2 rounded-lg font-bold border ${
                  layout.workoutViewMode === 'table'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                緊湊表格
              </button>
              {[2, 3, 4].map((cols) => (
                <button
                  key={cols}
                  type="button"
                  onClick={() => patchLayout({ workoutViewMode: 'grid', gridColumns: cols })}
                  className={`py-1.5 px-2 rounded-lg font-bold border ${
                    layout.workoutViewMode === 'grid' && Number(layout.gridColumns) === cols
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {cols} 欄卡片
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {WORKOUT_COLUMN_OPTIONS.map((col) => {
                const checked = (layout.visibleWorkoutColumns || []).includes(col.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => toggleColumn(col.id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left font-semibold transition ${
                      checked
                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className="truncate">{col.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. 準備度 60 分警示線、HRV 寬容係數與手錶同步規則 */}
          <section className="space-y-3.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800 dark:text-slate-100">
              <Sliders className="w-3.5 h-3.5 text-blue-600" />
              <span>4. 準備度警示門檻、HRV 常模與手錶同步規則</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div>
                <div className="flex items-center justify-between font-bold text-slate-700 dark:text-slate-200">
                  <span>準備度紅燈警示線（低於此分才發警示）</span>
                  <span className="text-rose-600 dark:text-rose-400 font-mono text-sm">
                    &lt; {thresholds.readiness_alert ?? 60} 分
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={80}
                  step={1}
                  value={thresholds.readiness_alert ?? 60}
                  onChange={(e) =>
                    patchThresholds({ readiness_alert: Number(e.target.value) })
                  }
                  className="w-full accent-rose-600 mt-1"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>40（寬鬆冬訓期）</span>
                  <span>預設 60 分</span>
                  <span>80（嚴格賽前調整）</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="flex items-center justify-between font-bold text-slate-700 dark:text-slate-200">
                    <span>HRV 寬容倍率</span>
                    <span className="font-mono text-blue-600">
                      {Number(thresholds.hrv_sd_multiplier ?? 1.0).toFixed(1)}x SD
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.1}
                    value={thresholds.hrv_sd_multiplier ?? 1.0}
                    onChange={(e) =>
                      patchThresholds({ hrv_sd_multiplier: Number(e.target.value) })
                    }
                    className="w-full accent-blue-600 mt-1"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between font-bold text-slate-700 dark:text-slate-200">
                    <span>最小保底通道寬度</span>
                    <span className="font-mono text-emerald-600">
                      ±{Math.round((thresholds.hrv_min_pct_band ?? 0.1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.2}
                    step={0.01}
                    value={thresholds.hrv_min_pct_band ?? 0.1}
                    onChange={(e) =>
                      patchThresholds({ hrv_min_pct_band: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-600 mt-1"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                <Watch className="w-3.5 h-3.5 text-blue-600" />
                <span>手錶允許同步的活動類型</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ACTIVITY_TYPE_OPTIONS.map((opt) => {
                  const checked = (syncRules.allowed_activity_types || []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleActivityType(opt.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-left font-semibold ${
                        checked
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate text-[11px]">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
