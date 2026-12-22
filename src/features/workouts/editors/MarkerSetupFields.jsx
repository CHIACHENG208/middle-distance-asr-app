import React from 'react';
import { BookmarkPlus, Wand2, X } from 'lucide-react';
import NumberInput from '../../../components/common/NumberInput';
import { useOptionalConfig } from '../../../contexts/ConfigContext';
import {
  MARKER_DIRECTIONS,
  MARKER_DRILL_PRESETS,
  MARKER_EQUIP_PRESETS,
  MARKER_HEIGHT_PRESETS_CM,
  MARKER_SPACING_MODES,
  computeMarkerGeometry,
  createDefaultMarkerSetup,
  inferMarkerAutoIntensity,
} from '../../../engine/core/markerAndInOut';
import { MarkerTrackDiagram } from '../components/TrackMiniDiagram';

const INPUT_CLS =
  'h-9 rounded-xs border border-line bg-surface px-2 font-mono font-bold text-ink';

/**
 * 小欄架／圓盤／標誌物訓練配置面板（跑部、跳躍、專項技術區塊共用）
 * - 器材名稱與訓練種類皆可點選預設後直接自由改字，並可存成全隊常用選項
 * - 運動方向預設為正向（卡片不贅述），可切換側向／交替／Z 字
 * - 內建動態比例 SVG 小示意圖與自動強度／趟休推導
 */
export default function MarkerSetupFields({ setup, onChange, onApplyAutoIntensity = null }) {
  const cfg = useOptionalConfig();
  const customEquips = cfg?.appConfig?.custom_markers || [];
  const customDrills = cfg?.appConfig?.custom_marker_drills || [];

  const enabled = Boolean(setup?.enabled);

  if (!enabled) {
    return (
      <div>
        <button
          type="button"
          onClick={() => {
            const init = createDefaultMarkerSetup();
            onChange(init);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-xs border border-dashed border-line bg-paper px-3 text-xs font-bold text-ink hover:border-track hover:text-track"
        >
          ＋ 加入小欄架／圓盤標誌物配置（Wicket / Cones）
        </button>
      </div>
    );
  }

  const current = { ...createDefaultMarkerSetup(), ...setup };
  const patch = (partial) => onChange({ ...current, ...partial });
  const geo = computeMarkerGeometry(current);
  const auto = inferMarkerAutoIntensity(current);

  const equipOptions = [...new Set([...MARKER_EQUIP_PRESETS, ...customEquips])];
  const drillOptions = [...new Set([...MARKER_DRILL_PRESETS, ...customDrills])];

  const canSaveCustomEquip =
    current.equipName.trim() && !equipOptions.includes(current.equipName.trim());
  const canSaveCustomDrill =
    current.drillType.trim() && !drillOptions.includes(current.drillType.trim());

  const saveCustomEquip = () => {
    const val = current.equipName.trim();
    if (!val || !cfg?.updateAppConfig) return;
    cfg.updateAppConfig({ custom_markers: [...customEquips, val] }, { silent: true });
  };

  const saveCustomDrill = () => {
    const val = current.drillType.trim();
    if (!val || !cfg?.updateAppConfig) return;
    cfg.updateAppConfig({ custom_marker_drills: [...customDrills, val] }, { silent: true });
  };

  return (
    <div className="space-y-3 rounded-xs border border-track/35 bg-paper p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <span className="font-extrabold text-ink">
          小欄架／圓盤標誌物配置（Wicket &amp; Marker Setup）
        </span>
        <div className="flex items-center gap-1.5">
          {onApplyAutoIntensity && (
            <button
              type="button"
              onClick={() => onApplyAutoIntensity(auto, geo)}
              className="inline-flex h-7 items-center gap-1 rounded-xs bg-track px-2.5 text-[0.6875rem] font-bold text-white hover:bg-track-dark"
              title="依器材高度、距離與種類自動帶入建議強度百分比與休息時間"
            >
              <Wand2 className="h-3 w-3" />
              套用自動判定強度（{auto.lowPct}–{auto.highPct}%）
            </button>
          )}
          <button
            type="button"
            onClick={() => onChange({ ...current, enabled: false })}
            className="inline-flex h-7 items-center gap-1 rounded-xs border border-line bg-surface px-2 text-[0.6875rem] font-bold text-muted hover:text-track"
          >
            <X className="h-3 w-3" />
            移除標誌物
          </button>
        </div>
      </div>

      {/* 1. 器材名稱（預設快捷 + 自由改字 + 存為常用）與高度 */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="block font-bold text-muted">器材名稱（點選或直接改字）</span>
          <div className="flex gap-1">
            <input
              type="text"
              value={current.equipName}
              onChange={(e) => patch({ equipName: e.target.value })}
              placeholder="例：小欄架 / 圓盤 / 軟欄"
              className="h-9 min-w-0 flex-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink"
            />
            {canSaveCustomEquip && cfg?.updateAppConfig && (
              <button
                type="button"
                onClick={saveCustomEquip}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xs border border-track/40 bg-track-tint px-2 text-[0.6875rem] font-bold text-track"
                title="儲存到常用器材清單"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                存常用
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {equipOptions.map((eq) => (
              <button
                key={eq}
                type="button"
                onClick={() => patch({ equipName: eq, ...(eq === '圓盤' ? { heightCm: 0 } : {}) })}
                className={`rounded-xs border px-2 py-0.5 text-[0.6875rem] font-bold ${
                  current.equipName === eq
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                {eq}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="block font-bold text-muted">高度（cm，0 為平貼地面）</span>
          <div className="flex items-center gap-1.5">
            <NumberInput
              min="0"
              step="0.5"
              value={current.heightCm}
              onChange={(e) => patch({ heightCm: e.target.value === '' ? 0 : Number(e.target.value) })}
              className={`${INPUT_CLS} w-20`}
            />
            <span className="text-muted">cm</span>
            <NumberInput
              min="0"
              step="0.5"
              value={current.femaleHeightCm ?? ''}
              onChange={(e) => patch({ femaleHeightCm: e.target.value })}
              placeholder="女規選填"
              className={`${INPUT_CLS} w-24 font-normal`}
            />
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {MARKER_HEIGHT_PRESETS_CM.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => patch({ heightCm: h })}
                className={`rounded-xs border px-1.5 py-0.5 font-mono text-[0.6875rem] font-bold ${
                  Number(current.heightCm) === h
                    ? 'border-track bg-track text-white'
                    : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                {h === 0 ? '0 平放' : `${h}cm`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. 訓練種類（可自由手動輸入 + 存常用）與運動方向（預設正向不特別顯示） */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_11rem]">
        <div className="space-y-1">
          <span className="block font-bold text-muted">訓練種類（可選或自行輸入新增）</span>
          <div className="flex gap-1">
            <input
              type="text"
              value={current.drillType}
              onChange={(e) => patch({ drillType: e.target.value })}
              placeholder="例：Wicket Run (1-step) / Hurdle Hops"
              className="h-9 min-w-0 flex-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink"
            />
            {canSaveCustomDrill && cfg?.updateAppConfig && (
              <button
                type="button"
                onClick={saveCustomDrill}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xs border border-track/40 bg-track-tint px-2 text-[0.6875rem] font-bold text-track"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                存常用
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {drillOptions.map((dr) => (
              <button
                key={dr}
                type="button"
                onClick={() => patch({ drillType: dr })}
                className={`rounded-xs border px-2 py-0.5 text-[0.6875rem] font-bold ${
                  current.drillType === dr
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                {dr}
              </button>
            ))}
          </div>
        </div>

        <label className="space-y-1">
          <span className="block font-bold text-muted">方向（正向不特別標示）</span>
          <select
            value={current.direction}
            onChange={(e) => patch({ direction: e.target.value })}
            className="h-9 w-full rounded-xs border border-line bg-surface px-2 font-bold text-ink"
          >
            {MARKER_DIRECTIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 3. 幾何距離設定：起點距離、標誌物數量、是否逐漸加大、延伸跑與總距離 */}
      <div className="space-y-2 rounded-xs border border-line bg-surface p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-ink">間距模式</span>
          <div className="inline-flex flex-wrap rounded-xs border border-line bg-paper p-0.5 font-bold">
            {MARKER_SPACING_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => patch({ spacingMode: m.id })}
                className={`h-7 rounded-xs px-2.5 text-[0.6875rem] ${
                  current.spacingMode === m.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <label className="space-y-1">
            <span className="block text-muted">起點→第1支 (m)</span>
            <NumberInput
              min="0"
              step="0.5"
              value={current.startDistM}
              onChange={(e) => patch({ startDistM: e.target.value === '' ? 0 : Number(e.target.value) })}
              className={`${INPUT_CLS} w-20`}
            />
          </label>

          {current.spacingMode !== 'custom' && (
            <label className="space-y-1">
              <span className="block text-muted">標誌物數量</span>
              <NumberInput
                min="1"
                max="40"
                value={current.count}
                onChange={(e) => patch({ count: Math.max(1, Number(e.target.value) || 1) })}
                className={`${INPUT_CLS} w-16`}
              />
            </label>
          )}

          <label className="space-y-1">
            <span className="block text-muted">間距單位</span>
            <select
              value={current.spacingUnit}
              onChange={(e) =>
                patch({
                  spacingUnit: e.target.value,
                  startGap: e.target.value === 'feet' ? 6 : 1.6,
                  stepAdd: e.target.value === 'feet' ? 0.5 : 0.1,
                })
              }
              className="h-9 rounded-xs border border-line bg-surface px-2 font-bold text-ink"
            >
              <option value="m">公尺 (m)</option>
              <option value="feet">足長 (腳掌)</option>
            </select>
          </label>

          {current.spacingMode !== 'custom' ? (
            <>
              <label className="space-y-1">
                <span className="block text-muted">
                  {current.spacingMode === 'fixed' ? '固定間距' : '起始間距'}
                </span>
                <NumberInput
                  min="0.1"
                  step="0.05"
                  value={current.startGap}
                  onChange={(e) => patch({ startGap: Number(e.target.value) || 0.5 })}
                  className={`${INPUT_CLS} w-20`}
                />
              </label>

              {current.spacingMode !== 'fixed' && (
                <label className="space-y-1">
                  <span className="block text-muted">每次遞增 (+)</span>
                  <NumberInput
                    step="0.05"
                    value={current.stepAdd}
                    onChange={(e) => patch({ stepAdd: Number(e.target.value) || 0 })}
                    className={`${INPUT_CLS} w-20`}
                  />
                </label>
              )}

              {current.spacingMode === 'grouped' && (
                <label className="space-y-1">
                  <span className="block text-muted">每幾格加一次</span>
                  <NumberInput
                    min="1"
                    max="20"
                    value={current.groupSize}
                    onChange={(e) => patch({ groupSize: Math.max(1, Number(e.target.value) || 1) })}
                    className={`${INPUT_CLS} w-16`}
                  />
                </label>
              )}
            </>
          ) : (
            <label className="min-w-[14rem] flex-1 space-y-1">
              <span className="block text-muted">自訂每格間距數列（以 - 分隔）</span>
              <input
                type="text"
                value={current.customGapsText}
                onChange={(e) => patch({ customGapsText: e.target.value })}
                placeholder="例：1.5-1.55-1.6-1.65-1.7-1.75"
                className="h-9 w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
              />
            </label>
          )}

          <label className="space-y-1">
            <span className="block text-muted">出欄延伸 (m)</span>
            <NumberInput
              min="0"
              step="1"
              value={current.runOutM}
              onChange={(e) => patch({ runOutM: e.target.value === '' ? 0 : Number(e.target.value) })}
              className={`${INPUT_CLS} w-20`}
            />
          </label>

          <label className="space-y-1">
            <span className="block text-muted">總距離 (自動 {geo.computedTotalM}m)</span>
            <NumberInput
              min="0"
              step="0.5"
              value={current.totalDistOverrideM ?? ''}
              placeholder={String(geo.computedTotalM)}
              onChange={(e) => patch({ totalDistOverrideM: e.target.value })}
              className={`${INPUT_CLS} w-24`}
            />
          </label>
        </div>
      </div>

      {/* 4. 動態比例 SVG 跑道小示意圖 */}
      <MarkerTrackDiagram setup={current} />

      {/* 5. 自動判定強度提示列與秒數豁免設定 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-turf/35 bg-turf-tint px-2.5 py-1.5 text-[0.6875rem] text-turf">
        <span>
          自動判定：<strong>{auto.label}</strong>（建議 {auto.lowPct}–{auto.highPct}%{' '}
          {auto.intensityMode} · REST {auto.repRestSec}s
          {auto.wf > 0 ? ` · 跳躍係數 WF ${auto.wf}` : ''}）
        </span>
        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1 font-bold text-ink">
            <input
              type="checkbox"
              checked={current.paceExempt !== false}
              onChange={(e) => patch({ paceExempt: e.target.checked })}
              className="h-3.5 w-3.5 accent-[#C83E2B]"
            />
            看出力 %（不套平地 PB 秒數）
          </label>
          {auto.isKeyHighIntensity && (
            <span className="rounded-xs bg-turf px-1.5 py-0.5 font-mono text-[0.625rem] font-bold text-white">
              HIGH CNS / KEY
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
