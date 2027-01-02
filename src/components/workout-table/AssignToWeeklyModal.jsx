import { X } from 'lucide-react';
import { BLOCK_CATEGORIES, DAYS_OF_WEEK, SESSION_LABEL_OPTIONS } from '../../data/defaultWeeklyPlan';

/** 把一份課表排進週課表的彈窗；form 來自 useAssignToWeekly */
export default function AssignToWeeklyModal({ form, sheets, sheetNames, athletes }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="排入週課表"
    >
      <form
        onSubmit={form.confirm}
        className="w-full max-w-md bg-surface rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="track-lane-bar" />
        <div className="px-5 py-3.5 border-b border-line bg-surface text-ink flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono text-[0.625rem] text-muted">
              排進週課表 · #{form.target.code}
            </div>
            <h4 className="font-editorial-title text-base font-bold truncate mt-0.5">
              {form.target.name}
            </h4>
          </div>
          <button
            type="button"
            onClick={form.close}
            className="icon-btn p-1 text-muted hover:text-ink"
            aria-label="關閉指派視窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs bg-paper/40 max-h-[70vh] overflow-y-auto">
          {(sheets.length > 0 || athletes.length > 0) && (
            <div className="space-y-2 p-3 bg-surface border border-line rounded-xs">
              <label className="block font-bold text-ink">
                排進哪一份課表
              </label>
              <select
                value={form.sheetId}
                onChange={(e) => form.setSheetId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-bold"
              >
                {sheets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {sheetNames.get(s.id) || s.title}
                  </option>
                ))}
                <option value="">＋ 新開一份，給下面勾選的選手</option>
              </select>

              {!form.sheetId && athletes.length > 0 && (
                <div className="pick-bar flex flex-wrap gap-1 pt-1 max-h-28 overflow-y-auto">
                  {athletes.map((ath) => {
                    const picked = form.athleteIds.includes(ath.id);
                    return (
                      <button
                        key={ath.id}
                        type="button"
                        onClick={() =>
                          form.setAthleteIds((prev) =>
                            prev.includes(ath.id)
                              ? prev.filter((id) => id !== ath.id)
                              : [...prev, ath.id]
                          )
                        }
                        aria-pressed={picked} className={`px-2 py-0.5 rounded-xs border text-[0.6875rem] font-bold transition ${
                          picked
                            ? 'bg-track text-white border-track'
                            : 'bg-paper text-ink border-line hover:bg-subtle'
                        }`}
                      >
                        {ath.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block font-bold text-ink mb-1.5">選擇星期</label>
            <div className="wk-seg grid grid-cols-7 rounded-full p-1">
              {DAYS_OF_WEEK.map((d) => {
                const active = form.day === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => form.setDay(d.key)}
                    className={`h-9 rounded-full font-bold transition ${
                      active ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-ink mb-1">訓練時段</label>
              <select
                value={form.period}
                onChange={(e) => form.setPeriod(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-bold"
              >
                {SESSION_LABEL_OPTIONS.map((lbl) => (
                  <option key={lbl} value={lbl}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-ink mb-1">區塊類別</label>
              <select
                value={form.category}
                onChange={(e) => form.setCategory(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-bold"
              >
                {BLOCK_CATEGORIES.filter((c) => c.id !== 'custom').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">執行備註（選填）</label>
            <input
              type="text"
              value={form.note}
              onChange={(e) => form.setNote(e.target.value)}
              placeholder="例如：穿訓練鞋、嚴格控制組休時間"
              className="w-full h-9 px-3 rounded-xs border border-line bg-surface text-ink placeholder:text-muted/70"
            />
          </div>
        </div>

        <div className="px-5 py-3 bg-surface border-t border-line flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={form.close}
            className="px-3.5 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={form.saving || (!form.sheetId && form.athleteIds.length === 0)}
            className="px-4 h-9 rounded-xs bg-track text-white text-xs font-bold hover:bg-track-dark transition disabled:opacity-40"
          >
            {form.saving ? '存檔中' : '確認排入週課表'}
          </button>
        </div>
      </form>
    </div>
  );
}
