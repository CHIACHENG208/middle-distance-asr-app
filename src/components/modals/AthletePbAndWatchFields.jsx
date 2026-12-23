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
      {/* 最佳成績 */}
      <div className="p-4 rounded-xs bg-paper border border-line space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm font-bold text-ink">最佳成績</span>
            <p className="text-[0.6875rem] text-muted">
              沒有的項目選「自訂項目」自己打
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
            還沒有最佳成績，按「新增項目」加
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
                  <option value="__custom__">自訂項目</option>
                </select>

                {row.preset === '__custom__' && (
                  <input
                    type="text"
                    value={row.customEvent}
                    onChange={(e) => onUpdatePbRow(row.id, { customEvent: e.target.value })}
                    placeholder="項目，例 600m"
                    className="w-36 h-10 px-2.5 rounded-xs border border-line bg-surface text-ink text-xs font-semibold outline-none focus:border-track"
                  />
                )}

                <input
                  type="text"
                  value={row.mark}
                  onChange={(e) => onUpdatePbRow(row.id, { mark: e.target.value })}
                  placeholder="成績，例 1:53.40"
                  className="w-28 sm:w-32 h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono text-sm font-bold tabular-nums outline-none focus:border-track"
                />

                <input
                  type="date"
                  value={row.date || ''}
                  onChange={(e) => onUpdatePbRow(row.id, { date: e.target.value })}
                  title="哪一天"
                  className="w-32 h-10 px-2 rounded-xs border border-line bg-surface text-ink font-mono text-[0.6875rem] font-semibold outline-none focus:border-track"
                />

                <input
                  type="text"
                  value={row.meetName || ''}
                  onChange={(e) => onUpdatePbRow(row.id, { meetName: e.target.value })}
                  placeholder="比賽，例 全中運"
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
              手錶（Garmin，經過 Intervals.icu）
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-xs font-mono text-[0.625rem] font-bold ${
                hasGarminKey
                  ? 'bg-turf text-white'
                  : 'bg-surface border border-line text-muted'
              }`}
            >
              {hasGarminKey ? '接好了' : '還沒接'}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[0.6875rem] font-semibold text-muted mb-1">
              Athlete ID，可以不填
            </label>
            <input
              type="text"
              value={intervalsAthleteId}
              onChange={(e) => setIntervalsAthleteId(e.target.value)}
              placeholder="例：i123456"
              className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-ink text-xs font-mono outline-none focus:border-turf"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-semibold text-muted mb-1">
              {hasGarminKey ? '換 API Key' : 'API Key'}
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={intervalsApiKey}
                onChange={(e) => setIntervalsApiKey(e.target.value)}
                placeholder={
                  hasGarminKey
                    ? '不換就留空'
                    : '貼上 API Key'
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
            ? '已經存了一組金鑰，為了安全不會顯示。要換才填新的，不換就留空。'
            : '在 Intervals.icu 設定頁最下面的 Developer Settings 找 API Key，不是登入密碼，也不是 Garmin 密碼。儲存時會檢查金鑰對不對，並自動填入 Athlete ID。'}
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
