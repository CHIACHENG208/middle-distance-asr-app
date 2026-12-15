import React, { useState } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { PRESET_EVENTS } from '../../data/defaultAthletes';

export default function AthletePbAndWatchFields({
  pbRows,
  onAddPbRow,
  onUpdatePbRow,
  onRemovePbRow,
  hasGarminKey = false,
  intervalsAthleteId,
  setIntervalsAthleteId,
  intervalsApiKey,
  setIntervalsApiKey,
  notes,
  setNotes,
}) {
  const [showKey, setShowKey] = useState(false);
  return (
    <>
      {/* 項目最佳成績 (PB) */}
      <div className="p-4 rounded-xs bg-paper border border-line space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-bold text-ink">項目最佳成績 (PB)</span>
            <p className="text-[0.6875rem] text-muted">
              可設定標準距離或選取「自訂項目...」輸入任意距離名稱
            </p>
          </div>
          <button
            type="button"
            onClick={onAddPbRow}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs bg-ink text-white text-xs font-bold hover:bg-track transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            新增項目
          </button>
        </div>

        {pbRows.length === 0 ? (
          <div className="text-xs text-muted py-2 text-center border border-dashed border-line rounded-xs bg-surface">
            尚未設定個人最佳紀錄，點擊「新增項目」建立欄位
          </div>
        ) : (
          <div className="space-y-2">
            {pbRows.map((row) => (
              <div key={row.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <select
                  value={row.preset}
                  onChange={(e) => onUpdatePbRow(row.id, { preset: e.target.value })}
                  className="h-10 px-2.5 rounded-xs border border-line bg-surface text-xs font-bold text-ink outline-none focus:border-track"
                >
                  {PRESET_EVENTS.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                  <option value="__custom__">自訂項目...</option>
                </select>

                {row.preset === '__custom__' && (
                  <input
                    type="text"
                    value={row.customEvent}
                    onChange={(e) => onUpdatePbRow(row.id, { customEvent: e.target.value })}
                    placeholder="項目名稱 (如 600m / 跳遠)"
                    className="w-36 h-10 px-2.5 rounded-xs border border-line bg-surface text-ink text-xs font-semibold outline-none focus:border-track"
                  />
                )}

                <input
                  type="text"
                  value={row.mark}
                  onChange={(e) => onUpdatePbRow(row.id, { mark: e.target.value })}
                  placeholder="最佳成績 (如 1:53.40)"
                  className="w-28 sm:w-32 h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono text-sm font-bold tabular-nums outline-none focus:border-track"
                />

                <input
                  type="date"
                  value={row.date || ''}
                  onChange={(e) => onUpdatePbRow(row.id, { date: e.target.value })}
                  title="創 PB 日期（選填）"
                  className="w-32 h-10 px-2 rounded-xs border border-line bg-surface text-ink font-mono text-[0.6875rem] font-semibold outline-none focus:border-track"
                />

                <input
                  type="text"
                  value={row.meetName || ''}
                  onChange={(e) => onUpdatePbRow(row.id, { meetName: e.target.value })}
                  placeholder="賽事名稱 (如 全中運)"
                  className="flex-1 min-w-[100px] h-10 px-2.5 rounded-xs border border-line bg-surface text-ink text-xs font-semibold outline-none focus:border-track"
                />

                <button
                  type="button"
                  onClick={() => onRemovePbRow(row.id)}
                  className="p-2 rounded-xs text-muted hover:text-track hover:bg-track-tint"
                  title="刪除此項目"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Garmin / Intervals.icu 手錶數據橋接 */}
      <div className="p-4 rounded-xs bg-turf-tint border border-turf/30 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-turf">
              Garmin / Intervals.icu 自動同步設定
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-xs font-mono text-[0.625rem] font-bold ${
                hasGarminKey
                  ? 'bg-turf text-white'
                  : 'bg-surface border border-line text-muted'
              }`}
            >
              {hasGarminKey ? '雲端已綁定（輸入新金鑰儲存即可覆寫更新）' : '尚未綁定'}
            </span>
          </div>
          <span className="font-mono text-[0.6875rem] font-semibold text-turf">
            Garmin Connect → Intervals.icu → 系統 API
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[0.6875rem] font-semibold text-muted mb-1">
              Intervals.icu Athlete ID（選填，留空將自動偵測）
            </label>
            <input
              type="text"
              value={intervalsAthleteId}
              onChange={(e) => setIntervalsAthleteId(e.target.value)}
              placeholder="例如：i123456（可留空自動抓取）"
              className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-ink text-xs font-mono outline-none focus:border-turf"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-semibold text-muted mb-1">
              {hasGarminKey ? '更換／重新輸入 Intervals.icu API Key' : 'Intervals.icu API Key'}
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={intervalsApiKey}
                onChange={(e) => setIntervalsApiKey(e.target.value)}
                placeholder={
                  hasGarminKey
                    ? '留空維持原金鑰；輸入新金鑰後點儲存即可驗證更新'
                    : '至 Intervals.icu → Settings 最下方 Developer Settings 取得'
                }
                className="w-full h-10 pl-3 pr-9 rounded-xs border border-line bg-surface text-ink text-xs font-mono outline-none focus:border-turf"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                aria-label={showKey ? '隱藏金鑰' : '顯示金鑰'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
        <p className="text-[0.6875rem] text-muted leading-relaxed">
          {hasGarminKey
            ? '目前雲端已加密保存此選手的 API Key（基於資安規範不會回顯明文，下方金鑰欄留空即維持原金鑰；若要更換請輸入新金鑰後點「儲存資料」等待驗證完成）。'
            : '提示：請填寫 Intervals.icu 設定頁最下方「Developer Settings → API Key」產生之金鑰字串（勿填寫登入密碼或 Garmin 帳號密碼）；儲存時系統會即時向 Intervals.icu 驗證並自動帶入正確 Athlete ID。'}
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-muted mb-1">備註</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-ink text-sm outline-none focus:border-track"
        />
      </div>
    </>
  );
}
