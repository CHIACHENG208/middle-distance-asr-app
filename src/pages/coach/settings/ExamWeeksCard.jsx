import { useState } from 'react';
import { normalizeExamWeeks } from '../../../utils/storage';

/**
 * D2：學業行事曆。登錄段考、會考等考試期間；期間內選手課表自動下修 30%，保留少量高品質刺激。
 */
export default function ExamWeeksCard({ appConfig, updateAppConfig, showToast }) {
  const weeks = normalizeExamWeeks(appConfig?.exam_weeks);
  const [draft, setDraft] = useState({ label: '段考', start: '', end: '' });

  const save = (next) => updateAppConfig({ exam_weeks: normalizeExamWeeks(next) }, { silent: true });

  const add = async () => {
    const candidate = normalizeExamWeeks([{ ...draft, end: draft.end || draft.start }]);
    if (!candidate.length) {
      showToast?.('請填寫正確的開始與結束日期（結束不可早於開始）', 'error');
      return;
    }
    if ((await save([...weeks, candidate[0]])) === false) return; // 沒存到：填的日期留著
    setDraft({ label: draft.label, start: '', end: '' });
    showToast?.(`已加入${candidate[0].label}（${candidate[0].start}～${candidate[0].end}）`);
  };

  return (
    <section data-guide="exam" className="field-sheet space-y-3 p-5">
      <div>
        <h3 className="text-sm font-bold text-ink">考試週</h3>
        <p className="mt-1 text-xs text-muted">
          這段時間的課表總量自動減 30%，留 1–2 趟快的。
        </p>
      </div>

      {weeks.length > 0 ? (
        <ul className="divide-y divide-line ">
          {weeks.map((w, i) => (
            <li key={`${w.start}-${i}`} className="flex items-center justify-between gap-2 py-1 text-sm">
              <span className="font-bold text-ink">{w.label}</span>
              <span className="font-mono text-muted">
                {w.start}～{w.end}
              </span>
              <button
                type="button"
                onClick={() => save(weeks.filter((_, j) => j !== i))}
                className="h-11 rounded-xs px-3 font-bold text-track hover:bg-track-tint"
              >
                移除
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-xs text-muted">還沒有填考試週。</div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <input
          aria-label="名稱"
          value={draft.label}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
          className="h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink"
          placeholder="段考／會考"
        />
        <input
          aria-label="開始日期"
          type="date"
          value={draft.start}
          onChange={(e) => setDraft({ ...draft, start: e.target.value })}
          className="h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink"
        />
        <input
          aria-label="結束日期"
          type="date"
          value={draft.end}
          onChange={(e) => setDraft({ ...draft, end: e.target.value })}
          className="h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink"
        />
        <button type="button" onClick={add} className="btn-sub h-11 rounded-xs bg-ink px-3 text-sm font-bold text-white">
          加入
        </button>
      </div>
    </section>
  );
}
