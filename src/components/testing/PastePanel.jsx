/** 從試算表整批貼上 */
export default function PastePanel({ text, onText, onCancel, onApply }) {
  return (
    <div className="field-sheet space-y-2.5 bg-surface p-4 text-sm">
      <div className="font-bold text-ink">
        從試算表複製兩欄貼上：姓名、數字。有座號也可以一起貼
      </div>
      <textarea
        rows={5}
        value={text}
        onChange={(e) => onText(e.target.value)}
        placeholder={`80101\t選手甲\t3.48\n80102\t選手乙\t3.62`}
        className="w-full rounded-xs border border-line bg-paper p-3 font-mono text-sm text-ink outline-none focus:border-track"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 rounded-xs border border-line bg-surface px-4 font-bold text-muted hover:text-ink"
        >
          取消
        </button>
        <button
          type="button"
          onClick={onApply}
          className="h-11 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark"
        >
          填進下面的表
        </button>
      </div>
    </div>
  );
}
