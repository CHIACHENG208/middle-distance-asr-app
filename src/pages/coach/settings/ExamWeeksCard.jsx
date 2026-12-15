import { useState } from 'react';
import { normalizeExamWeeks } from '../../../utils/storage';

/**
 * D2：學業行事曆。登錄段考、會考等考試期間；期間內選手課表自動下修 30%，保留少量高品質刺激。
 */
export default function ExamWeeksCard({ appConfig, updateAppConfig, showToast }) {
  const weeks = normalizeExamWeeks(appConfig?.exam_weeks);
  const [draft, setDraft] = useState({ label: '段考', start: '', end: '' });

  const save = async (next) => {
    await updateAppConfig({ exam_weeks: normalizeExamWeeks(next) }, { silent: true });
  };

  const add = async () => {
    const candidate = normalizeExamWeeks([{ ...draft, end: draft.end || draft.start }]);
    if (!candidate.length) {
      showToast?.('請填寫正確的開始與結束日期（結束不可早於開始）', 'error');
      return;
    }
    await save([...weeks, candidate[0]]);
    setDraft({ label: draft.label, start: '', end: '' });
    showToast?.(`已加入${candidate[0].label}（${candidate[0].start}～${candidate[0].end}）`);
  };

  return (
    <section className="field-sheet space-y-3 p-5">
      <div>
        <h3 className="text-sm font-bold text-ink">考試週（段考／會考）</h3>
        <p className="mt-1 text-xs text-muted">
          考試期間的課表總量會自動下修 30%，保留 1–2 趟高品質刺激，讓選手有時間讀書與睡覺。
        </p>
      </div>

      {weeks.length > 0 ? (
        <ul className="divide-y divide-line rounded-xs border border-line">
          {weeks.map((w, i) => (
            <li key={`${w.start}-${i}`} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
              <span className="font-bold text-ink">{w.label}</span>
              <span className="font-mono text-muted">
                {w.start}～{w.end}
              </span>
              <button
                type="button"
                onClick={() => save(weeks.filter((_, j) => j !== i))}
                className="h-7 rounded-xs border border-line px-2 font-bold text-track hover:bg-track-tint"
              >
                移除
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-xs text-muted">尚未登錄考試週。</div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <input
          aria-label="名稱"
          value={draft.label}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
          className="h-9 rounded-xs border border-line bg-surface px-2 text-sm"
          placeholder="段考／會考"
        />
        <input
          aria-label="開始日期"
          type="date"
          value={draft.start}
          onChange={(e) => setDraft({ ...draft, start: e.target.value })}
          className="h-9 rounded-xs border border-line bg-surface px-2 text-sm"
        />
        <input
          aria-label="結束日期"
          type="date"
          value={draft.end}
          onChange={(e) => setDraft({ ...draft, end: e.target.value })}
          className="h-9 rounded-xs border border-line bg-surface px-2 text-sm"
        />
        <button type="button" onClick={add} className="h-9 rounded-xs bg-ink px-3 text-sm font-bold text-white">
          加入
        </button>
      </div>
    </section>
  );
}
