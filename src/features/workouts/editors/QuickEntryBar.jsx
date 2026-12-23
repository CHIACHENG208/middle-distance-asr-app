import { useMemo, useState } from 'react';
import { CornerDownLeft } from 'lucide-react';
import { parseQuickEntry } from '../quickEntry';

const EXAMPLES = [
  '5x600 3000配速',
  '2x4x200 800配速',
  '4x60 全速',
  '5x1000 閾值 休1分',
  '200-400-600-400-200 1500配速',
];

/** 課表編輯器頂部的一行快建輸入框：打一行字直接產生跑步主課積木 */
export default function QuickEntryBar({ onApply }) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseQuickEntry(text), [text]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!parsed) return;
    onApply(parsed);
    setText('');
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xs border border-line bg-surface p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="quick-entry-input" className="text-xs font-bold text-ink">
          打一行字直接排跑步課
        </label>
        <span className="text-[0.6875rem] text-muted">
          自動算每圈秒數與建議休息
        </span>
      </div>

      <div className="flex gap-2">
        <input
          id="quick-entry-input"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="例如：5x600 3000配速、2x4x200 800配速、4x60 全速"
          className="h-11 min-w-0 flex-1 rounded-xs border border-line bg-paper px-3 text-sm font-bold text-ink outline-none focus:border-track"
        />
        <button
          type="submit"
          disabled={!parsed}
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xs bg-track px-3.5 text-xs font-bold text-white hover:bg-track-dark disabled:opacity-40"
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
          帶入
        </button>
      </div>

      {parsed ? (
        <div className="text-[0.6875rem] font-semibold text-turf">
          將加入：{parsed.suggestedName}（{parsed.block.restAuto ? '休息自動計算' : `休 ${parsed.block.repRestSec} 秒`}）
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setText(ex)}
              className="rounded-xs border border-line bg-paper px-2 py-1 text-[0.6875rem] text-muted hover:border-ink hover:text-ink"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
