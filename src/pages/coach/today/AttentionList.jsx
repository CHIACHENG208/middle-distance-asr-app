import { useCopy } from '../../../features/site-copy/useCopy';

// 頁面最上方的「需要留意」名單。沒有人需要留意時顯示一句話，不留空白卡片。
// 沒回報的人看不出狀況，所以要全部都回報了，才說「沒有需要特別留意的」
export default function AttentionList({ rows, total, reported = 0, missing = 0, onOpen }) {
  const t = useCopy();
  if (total === 0) {
    const text = !missing ? t('coach.today.allClear') : reported ? t('coach.today.partClear', { count: reported, missing }) : t('coach.today.noReports');
    return (
      <div data-guide="attention" className="field-sheet overflow-hidden">
        <p data-tone={missing ? undefined : 'easy'} className={`px-4 py-3 text-sm font-bold ${missing ? 'text-ink' : 'wk-row text-turf'}`}>{text}</p>
      </div>
    );
  }

  return (
    <section data-guide="attention" className="field-sheet overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line bg-paper px-4 py-2.5">
        <span className="text-sm font-bold text-ink">{t('coach.today.attentionHdr', { count: total })}</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.athlete.id} data-tone="hard" className="wk-row flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate font-bold text-ink">{row.athlete.name}</div>
              <div className="text-[0.75rem] font-bold text-track">{row.reason}</div>
            </div>
            <button
              type="button"
              onClick={() => onOpen(row.athlete.id)}
              className="h-11 shrink-0 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink"
            >
              查看
            </button>
          </li>
        ))}
      </ul>
      {total > rows.length && (
        <div className="border-t border-line px-4 py-2 text-[0.75rem] text-muted">
          還有 {total - rows.length} 人，請看下方名單
        </div>
      )}
    </section>
  );
}
