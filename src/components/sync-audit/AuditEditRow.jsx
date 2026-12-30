import NumberInput from '../common/NumberInput';

/** 直接在表格裡改這一筆的標題、距離、時間和心率 */
export default function AuditEditRow({ form, onChange, onSave, onCancel }) {
  return (
    <tr className="bg-track-tint/60">
      <td colSpan={7} className="px-4 py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[0.6875rem] font-bold text-ink mb-1">
              活動標題
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) =>
                onChange((f) => ({ ...f, title: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs text-ink"
            />
          </div>
          <div className="w-24">
            <label className="block text-[0.6875rem] font-bold text-ink mb-1">
              距離 (km)
            </label>
            <NumberInput
              step="0.01"
              value={form.distance_km}
              onChange={(e) =>
                onChange((f) => ({ ...f, distance_km: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-mono text-ink"
            />
          </div>
          <div className="w-24">
            <label className="block text-[0.6875rem] font-bold text-ink mb-1">
              時間 (min)
            </label>
            <NumberInput
              step="0.5"
              value={form.duration_min}
              onChange={(e) =>
                onChange((f) => ({ ...f, duration_min: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-mono text-ink"
            />
          </div>
          <div className="w-24">
            <label className="block text-[0.6875rem] font-bold text-ink mb-1">
              平均心率
            </label>
            <NumberInput
              value={form.avg_hr}
              onChange={(e) =>
                onChange((f) => ({ ...f, avg_hr: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-mono text-ink"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSave}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
            >
              儲存修正
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-bold text-muted hover:text-ink"
            >
              取消
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
}
