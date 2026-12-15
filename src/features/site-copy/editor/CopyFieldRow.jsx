export default function CopyFieldRow({ entry, value, onChange, onReset }) {
  const trimmedLen = value.trim().length;
  const over = trimmedLen > entry.max;
  const isModified = value !== entry.default;

  return (
    <div className="space-y-1.5 border-b border-line py-2.5">
      <div className="flex items-center justify-between text-[0.6875rem] text-muted">
        <span>預設：{entry.default}</span>
        <span className={over ? 'font-bold text-track' : 'font-mono'}>
          {trimmedLen}/{entry.max}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={entry.default}
          className={`min-w-0 flex-1 rounded-xs border bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-track ${
            over ? 'border-track' : 'border-line'
          }`}
        />
        {isModified && (
          <button
            type="button"
            onClick={onReset}
            className="shrink-0 text-xs font-bold text-track hover:underline"
          >
            還原預設
          </button>
        )}
      </div>
    </div>
  );
}
