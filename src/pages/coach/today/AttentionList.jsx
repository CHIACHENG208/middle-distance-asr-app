import { useCopy } from '../../../features/site-copy/useCopy';
import NameTile from './NameTile';

/** 部位和分數下面的格子會寫，這裡就不重複 */
const reasonText = (reason, pains) => (pains.some((e) => reason?.endsWith(`：${e.siteLabel}痛 ${e.nrs} 分`)) ? reason.slice(0, reason.lastIndexOf('：')) : reason);

/** 幾分痛，用 10 格畫。旁邊一定寫數字，不用數格子 */
function PainBar({ entry }) {
  return (
    <div className="mt-2.5">
      <div className="flex items-baseline justify-between gap-2 text-sm"><span className="text-ink">{entry.siteLabel}</span><span className="tabular-nums text-muted"><strong className="font-scoreboard text-xl font-bold text-alert">{entry.nrs}</strong> / 10</span></div>
      <div aria-hidden="true" className="mt-1 grid grid-cols-10 gap-0.5">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`h-2 rounded-[2px] ${i < entry.nrs ? 'bg-[rgb(var(--fg-alert))]' : 'bg-subtle'}`} />)}</div>
    </div>
  );
}

// 「需要留意」名單。沒有人需要留意時顯示一句話，不留空白卡片。
// 沒回報的人看不出狀況，所以要全部都回報了，才說「沒有需要特別留意的」
export default function AttentionList({ rows, total, reported = 0, missing = 0, onOpen, onEditPlan }) {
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
      <h2 className="px-4 pb-2 pt-3 text-sm font-bold text-ink">{t('coach.today.attentionHdr', { count: total })}</h2>
      <ul className="divide-y divide-line">
        {rows.map((row, i) => {
          const pains = [...(row.painEntries || [])].filter((e) => e.nrs >= 1).sort((a, b) => b.nrs - a.nrs).slice(0, 2);
          return (
            <li key={row.athlete.id} data-tone="alert" className="wk-row px-4 py-3">
              <div className="flex items-center gap-3">
                <NameTile name={row.athlete.name} status={row.reportStatus} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-bold text-ink">{row.athlete.name} <span className="text-sm font-normal text-muted">{row.athlete.mainEvent}</span></div>
                  <div className="text-sm font-bold text-alert">{reasonText(row.reason, pains)}</div>
                </div>
              </div>
              {pains.map((e) => <PainBar key={`${e.siteCode}-${e.siteLabel}-${e.side}`} entry={e} />)}
              <div className="mt-3 flex gap-2">
                {/* 只有排第一的那位用主色，一次處理一個 */}
                {onEditPlan && <button type="button" onClick={() => onEditPlan(row.athlete.id)} className={`h-11 flex-1 whitespace-nowrap rounded-xs px-2 text-sm font-bold ${i === 0 ? 'bg-track text-white hover:bg-track-dark' : 'tint-btn text-ink'}`}>改今天的課</button>}
                <button type="button" onClick={() => onOpen(row.athlete.id)} className="tint-btn h-11 flex-1 whitespace-nowrap rounded-xs px-2 text-sm font-bold text-ink">看課表和身體</button>
              </div>
            </li>
          );
        })}
      </ul>
      {total > rows.length && (
        <div className="border-t border-line px-4 py-2 text-[0.75rem] text-muted">
          還有 {total - rows.length} 人，請看下方名單
        </div>
      )}
    </section>
  );
}
