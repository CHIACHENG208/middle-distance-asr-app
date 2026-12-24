import { FATIGUE_KINDS, HEAVY_LEVEL, LEVEL_TEXT } from '../../engine/core/fatigueModel';

const CELL = ['bg-paper text-muted', 'bg-track-tint/40 text-muted', 'bg-track-tint text-ink', 'bg-track/70 text-white', 'bg-track text-white'];

/** 前後兩天同一種都高：隔天又操同一個地方 */
const backToBack = (days, k) => days.flatMap((d, i) => (i > 0 && d.fatigue[k] >= HEAVY_LEVEL && days[i - 1].fatigue[k] >= HEAVY_LEVEL ? [`${days[i - 1].shortLabel}和${d.shortLabel}`] : []));

/** 這週每天累在哪裡。看的是課表內容，不是選手回報 */
export default function FatigueWeekCard({ analytics }) {
  const days = analytics.dailyBreakdown;
  const notes = FATIGUE_KINDS.slice(0, 3).flatMap((kind, k) => backToBack(days, k).map((when) => `${when}都很操${kind.label}`));
  return (
    <section data-guide="fatigue" className="field-sheet space-y-3 p-4 sm:p-5">
      <h3 className="text-base font-bold text-ink">這週累在哪裡</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[30rem] table-fixed border-separate border-spacing-1 text-center text-sm">
          <thead><tr><th className="w-24" />{days.map((d) => <th key={d.dayKey} className="pb-1 text-xs font-bold text-muted">{d.shortLabel}</th>)}</tr></thead>
          <tbody>
            {FATIGUE_KINDS.map((kind, k) => (
              <tr key={kind.id}>
                <th className="pr-2 text-left text-sm font-bold text-ink">{kind.label}</th>
                {days.map((d) => <td key={d.dayKey} className={`h-10 rounded-xs text-xs font-bold ${CELL[d.fatigue[k]]}`}>{d.isRest ? '' : LEVEL_TEXT[d.fatigue[k]]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-ink">{notes.length ? `${notes.join('；')}。可以把其中一堂換成操別的地方的課。` : '沒有連續兩天操同一個地方。'}</p>
      <p className="text-xs text-muted">依課表內容判斷，等級是起始值。前三種有一種到「高」，就算重的課；跑量看整週累積。</p>
    </section>
  );
}
