import { ShieldAlert } from 'lucide-react';
import { useCopy } from '../../../features/site-copy/useCopy';

// 頁面最上方的「需要留意」名單。沒有人需要留意時顯示一句話，不留空白卡片
export default function AttentionList({ rows, total, onOpen }) {
  const t = useCopy();
  if (total === 0) {
    return (
      <div data-guide="attention" className="rounded-xs border border-turf/35 bg-turf-tint px-4 py-3 text-sm font-bold text-turf">
        {t('coach.today.allClear')}
      </div>
    );
  }

  return (
    <section data-guide="attention" className="field-sheet overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line bg-paper px-4 py-2.5">
        <ShieldAlert className="h-4 w-4 text-track" />
        <span className="text-sm font-bold text-ink">{t('coach.today.attentionHdr', { count: total })}</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li key={row.athlete.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate font-bold text-ink">{row.athlete.name}</div>
              <div className="text-[0.75rem] font-bold text-track">{row.reason}</div>
            </div>
            <button
              type="button"
              onClick={() => onOpen(row.athlete.id)}
              className="h-8 shrink-0 rounded-xs border border-line bg-surface px-3 text-[0.75rem] font-bold text-ink hover:bg-ink hover:text-white"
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
