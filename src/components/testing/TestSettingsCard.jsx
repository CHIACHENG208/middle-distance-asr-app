import { TEST_TYPES } from '../../features/testing/testTypes';

/** 選測驗項目、日期和計時方式；entry 來自 useTestingDrafts */
export default function TestSettingsCard({ entry }) {
  const {
    testType, selectTestType, testDate, setTestDate, timingSource, setTimingSource, fps, setFps, surface, setSurface,
    settingsUnconfirmed, confirmSettings, drafts,
  } = entry;
  return (
    <div data-guide="type" className="field-sheet space-y-3 p-4">
      <div className="wk-seg flex flex-wrap rounded-full p-1">
        {TEST_TYPES.map((t) => {
          const countInTab = Object.values(drafts[t.id] || {}).filter((v) => String(v || '').trim()).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTestType(t.id)}
              aria-pressed={testType === t.id}
              className={`min-h-11 rounded-full px-4 text-sm font-bold ${
                testType === t.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {t.label}
              {countInTab > 0 && t.id !== testType && (
                <span className="ml-1.5 text-xs font-bold text-sand">未存 {countInTab}</span>
              )}
            </button>
          );
        })}
      </div>

      {settingsUnconfirmed && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
          <span className="font-bold text-sand">
            這份草稿是之前填的，沒有記到日期和計時方式。請先看下面對不對，按「看過了」才能儲存。
          </span>
          <button
            type="button"
            onClick={confirmSettings}
            className="h-11 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink"
          >
            看過了
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3 text-sm">
        <label className="flex items-center gap-2 font-bold text-ink">
          日期
          <input
            type="date"
            value={testDate}
            onChange={(e) => setTestDate(e.target.value)}
            className="h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink"
          />
        </label>

        {testType === 'fly30m' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="shrink-0 font-bold text-ink">怎麼計時</span>
            <div className="wk-seg flex rounded-full p-1">
              {[
                { id: 'FAT', label: '電動計時' },
                { id: 'VIDEO_240', label: '手機慢動作' },
                { id: 'HAND_RAW', label: '碼錶' },
              ].map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setTimingSource(src.id)}
                  className={`min-h-10 rounded-full px-3.5 text-sm font-bold ${
                    timingSource === src.id
                      ? src.id === 'HAND_RAW'
                        ? 'wk-seg-on text-sand'
                        : 'wk-seg-on text-ink'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {testType === 'cmj3avg' && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 font-bold text-ink">
              拍攝
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="h-11 rounded-xs border border-line bg-surface px-2.5 text-sm text-ink"
              >
                <option value={240}>每秒 240 張</option>
                <option value={120}>每秒 120 張（不能用）</option>
                <option value={60}>每秒 60 張（不能用）</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 font-bold text-ink">
              地面
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value)}
                className="h-11 rounded-xs border border-line bg-surface px-2.5 text-sm text-ink"
              >
                <option value="hard">硬地</option>
                <option value="sand">沙地或軟墊（不能用）</option>
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
