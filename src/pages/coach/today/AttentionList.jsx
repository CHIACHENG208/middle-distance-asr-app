import { useState } from 'react';
import { useCopy } from '../../../features/site-copy/useCopy';
import HomeCard, { smallBtn } from '../../../features/coach-home/HomeCard';
import NameTile from './NameTile';

/** 部位和分數下面的格子會寫，這裡就不重複 */
const reasonText = (reason, pains) => (pains.some((e) => reason?.endsWith(`：${e.siteLabel}痛 ${e.nrs} 分`)) ? reason.slice(0, reason.lastIndexOf('：')) : reason);

/** 電腦版一行寫完：痛在哪、幾分放前面，再寫建議；括號裡的說明點進去看得到 */
const shortReason = (row) => {
  const pains = [...(row.painEntries || [])].filter((e) => e.nrs >= 1).sort((a, b) => b.nrs - a.nrs).slice(0, 2);
  const say = String(reasonText(row.reason, pains) || '').replace(/（[^）]*）/g, '');
  return [...pains.map((e) => `${e.siteLabel}痛 ${e.nrs} 分`), say].filter(Boolean).join('，');
};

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
export default function AttentionList({ rows, total, reported = 0, missing = 0, compact = false, footer = null, onOpen, onEditPlan }) {
  const t = useCopy();
  if (total > 0 && compact) return <CompactList title={t('coach.today.attentionHdr', { count: total })} rows={rows} footer={footer} onOpen={onOpen} onEditPlan={onEditPlan} />;
  if (total === 0) {
    const text = !missing ? t('coach.today.allClear') : reported ? t('coach.today.partClear', { count: reported, missing }) : t('coach.today.noReports');
    return (
      <div data-guide="attention" className="field-sheet overflow-hidden">
        <p data-tone={missing ? undefined : 'easy'} className={`px-4 py-3 text-sm font-bold ${missing ? 'text-ink' : 'wk-row text-turf'}`}>{text}</p>
      </div>
    );
  }

  return (
    <section data-block="attention" data-guide="attention" className="field-sheet overflow-hidden">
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
      {footer}
    </section>
  );
}

const PREVIEW = 3; // 起始值，和旁邊的區塊差不多高

/** 電腦版：一人一行，名字、原因、兩個按鈕 */
function CompactList({ title, rows, footer, onOpen, onEditPlan }) {
  const [all, setAll] = useState(false);
  return (
    <HomeCard block="attention" guide="attention" title={title}>
      <ul className="flex-1 divide-y divide-line border-t border-line">
        {(all ? rows : rows.slice(0, PREVIEW)).map((row) => (
          <li key={row.athlete.id} data-tone="alert" className="row-btns wk-row flex min-h-[3.9375rem] items-center gap-2 py-2 pl-4 pr-2">
            <button type="button" onClick={() => onOpen(row.athlete.id)} className="min-w-0 flex-1 text-left">
              <span className="block truncate text-base font-bold leading-snug text-ink">{row.athlete.name}<span className="ml-2 text-sm font-normal text-muted">{row.athlete.mainEvent}</span></span>
              <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-alert">{shortReason(row)}</span>
            </button>
            {onEditPlan && <button type="button" aria-label={`改${row.athlete.name}今天的課`} onClick={() => onEditPlan(row.athlete.id)} className={smallBtn}>改課</button>}
            <button type="button" aria-label={`看${row.athlete.name}的課表和身體`} onClick={() => onOpen(row.athlete.id)} className={smallBtn}>看他</button>
          </li>
        ))}
      </ul>
      {rows.length > PREVIEW && <div className="shrink-0 border-t border-line px-4"><button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="h-11 text-sm font-bold text-ink">{all ? '收起來' : `還有 ${rows.length - PREVIEW} 人`}</button></div>}
      {footer}
    </HomeCard>
  );
}

/** 今天還沒有人回報時：先列昨天有痛的人，練前問一下 */
export function FollowUpList({ people, footer = null, onOpen }) {
  const [all, setAll] = useState(false);
  return (
    <HomeCard block="attention" guide="attention" title={`昨天會痛的 ${people.length} 人`}>
      <ul className="flex-1 divide-y divide-line border-t border-line">
        {(all ? people : people.slice(0, PREVIEW)).map(({ athlete, worst }) => (
          <li key={athlete.id} className="row-btns flex min-h-[3.9375rem] items-center gap-2 py-2 pl-4 pr-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold leading-snug text-ink">{athlete.name}<span className="ml-2 text-sm font-normal text-muted">{athlete.mainEvent}</span></p>
              <p className="text-sm font-bold leading-snug text-alert">昨天{worst.siteLabel}痛 {worst.nrs} 分</p>
            </div>
            <button type="button" aria-label={`看${athlete.name}的課表和身體`} onClick={() => onOpen(athlete.id)} className={smallBtn}>看他</button>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-t border-line px-4 py-2 text-sm text-muted">
        <span>今天有人回報後，這裡換成今天的。</span>
        {people.length > PREVIEW && <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="h-11 font-bold text-ink">{all ? '收起來' : `還有 ${people.length - PREVIEW} 人`}</button>}
      </div>
      {footer}
    </HomeCard>
  );
}
