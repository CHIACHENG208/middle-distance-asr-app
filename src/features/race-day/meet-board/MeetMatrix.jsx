import { HALF_LABEL, HALVES } from '../meetDayModel';
import { weekdayOf } from '../raceCountdown';
import { HalfCell } from './PeopleTable';

/** 整場比賽一次看完：每人一列、每天一欄，格子上半是上午、下半是下午 */
export default function MeetMatrix({ boards, athletes, canEdit, onCell, onDay }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse">
        <thead>
          <tr className="border-b border-line text-left align-top">
            <th className="sticky left-0 z-10 w-28 bg-surface px-4 py-2.5 text-xs font-bold text-muted">選手</th>
            {boards.map((b) => (
              <th key={b.date} className="border-l border-line p-1.5 font-normal">
                <button type="button" onClick={() => onDay(b.date)} className="w-full rounded-xs px-2 py-1 text-left hover:bg-subtle">
                  <strong className="block text-sm text-ink">{Number(b.date.slice(5, 7))}/{Number(b.date.slice(8))} {weekdayOf(b.date)}</strong>
                  <span className="block text-xs tabular-nums text-muted">{b.trips.length ? b.trips.map((t) => `${t.gather} 集合`).join('、') : b.unscheduled.length ? '時間未定' : '沒有比賽'}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {athletes.map((a) => (
            <tr key={a.id} className="align-top">
              <th className="sticky left-0 z-10 bg-surface px-4 py-2.5 text-left text-sm font-bold text-ink">{a.name}</th>
              {boards.map((b) => {
                const { day } = b.rows.find((r) => r.athlete.id === a.id);
                return (
                  <td key={b.date} className="space-y-1 border-l border-line p-1.5">
                    {HALVES.map((h) => <HalfCell key={h} cell={day[h]} disabled={!canEdit} label={`${a.name} ${b.date} ${HALF_LABEL[h]}：${day[h].text}`} onClick={() => onCell(b.date, a, h, day[h])} />)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
